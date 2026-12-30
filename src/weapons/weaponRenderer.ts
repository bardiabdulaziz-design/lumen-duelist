import { HAWKEYE_ARROWS, INFINITY_STONES, LANTERN_CONSTRUCTS } from '../constants';
import type { MeleeArc, PlayerState, Projectile } from '../types';
import {
  renderUnoInHand,
  renderUnoMeleeArc,
  renderUnoProjectile,
} from './unoWeapon';

function drawTrail(
  ctx: CanvasRenderingContext2D,
  proj: Projectile,
  width: number,
  color: string,
  alphaScale: number
): void {
  if (proj.trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < proj.trail.length; i++) {
    const t = i / proj.trail.length;
    ctx.beginPath();
    ctx.moveTo(proj.trail[i - 1].x, proj.trail[i - 1].y);
    ctx.lineTo(proj.trail[i].x, proj.trail[i].y);
    ctx.strokeStyle = color;
    ctx.globalAlpha = t * alphaScale;
    ctx.lineWidth = width * t;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawCapShieldGraphic(
  ctx: CanvasRenderingContext2D,
  radius: number,
  emissivePass: boolean
): void {
  if (emissivePass) {
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3, 0, Math.PI * 2);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.globalAlpha = 0.7;
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }

  // Concentric vibranium rings
  const rings = [
    { r: radius, c: '#dc2626' },
    { r: radius * 0.78, c: '#f1f5f9' },
    { r: radius * 0.56, c: '#dc2626' },
    { r: radius * 0.36, c: '#1d4ed8' },
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(0, 0, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.c;
    ctx.fill();
  }
  // 5-point star
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI * 0.5;
    const r = i % 2 === 0 ? radius * 0.31 : radius * 0.13;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

export function renderWeapon(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  time: number,
  emissivePass = false
): void {
  const hand = player.rig.handR;
  const aim = player.aimAngle;

  // Special orbiting/back accessories drawn even outside hand rotation
  if (player.weaponId === 'ten_rings') {
    const angles =
      player.status.ringAngles.length === 10
        ? player.status.ringAngles
        : Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2 + time * 2.5);
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const rx = player.x + Math.cos(a) * 34;
      const ry = player.y - 8 + Math.sin(a) * 20;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 5.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = i % 2 === 0 ? (emissivePass ? '#fff3b0' : '#ffd15c') : '#38f6ff';
      ctx.lineWidth = emissivePass ? 3.5 : 2.6;
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  if (player.weaponId === 'hawkman_mace') {
    // Sweeping radiant golden spirit wings fanning out behind shoulders!
    const sh = player.rig.shoulder;
    const flap = Math.sin(time * (player.grounded ? 3.2 : 9.5) + player.id) * 0.22;
    ctx.save();
    ctx.translate(sh.x, sh.y + 4);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(-0.35 + flap);
      for (let f = 0; f < 4; f++) {
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.quadraticCurveTo(22 + f * 7, -18 - f * 5, 42 + f * 8, -4 + f * 6);
        ctx.quadraticCurveTo(24 + f * 4, 2 + f * 4, 2, 4);
        ctx.closePath();
        ctx.fillStyle = emissivePass
          ? f % 2 === 0
            ? '#fef08a'
            : '#f59e0b'
          : f % 2 === 0
            ? 'rgba(255, 209, 92, 0.85)'
            : 'rgba(245, 158, 11, 0.72)';
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  if (player.weaponId === 'uno_deck') {
    renderUnoInHand(ctx, player, time, emissivePass);
    return;
  }

  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(aim);

  switch (player.weaponId) {
    case 'cap_shield': {
      if (!player.status.shieldOut) {
        ctx.translate(6, 0);
        drawCapShieldGraphic(ctx, 16, emissivePass);
      }
      break;
    }

    case 'infinity_gauntlet': {
      const stone = INFINITY_STONES[player.status.stoneIndex % INFINITY_STONES.length];
      if (!emissivePass) {
        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-7, -8, 18, 16, 4);
        ctx.fill();
        ctx.stroke();
      }
      // Glowing active infinity stone pip
      ctx.beginPath();
      ctx.arc(4, 0, emissivePass ? 7.5 : 5, 0, Math.PI * 2);
      ctx.fillStyle = emissivePass ? stone.glowColor : stone.color;
      ctx.fill();
      if (!emissivePass) {
        ctx.beginPath();
        ctx.arc(4, 0, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      break;
    }

    case 'stormbreaker': {
      if (!player.status.axeOut) {
        if (!emissivePass) {
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(28, 0);
          ctx.stroke();
        }
        // Glowing axe blade + hammer back
        ctx.fillStyle = emissivePass ? '#7ef9ff' : '#bae6fd';
        ctx.beginPath();
        ctx.moveTo(16, -6);
        ctx.lineTo(30, -18);
        ctx.quadraticCurveTo(36, 0, 30, 18);
        ctx.lineTo(16, 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = emissivePass ? '#38bdf8' : '#64748b';
        ctx.fillRect(14, -12, 8, 10);
      }
      break;
    }

    case 'mjolnir': {
      if (!emissivePass) {
        ctx.strokeStyle = '#57534e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
      }
      ctx.fillStyle = emissivePass ? '#93c5fd' : '#94a3b8';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(14, -12, 16, 24, 3);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'iron_man_repulsors': {
      if (!emissivePass) {
        ctx.fillStyle = '#b91c1c';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-6, -6, 16, 12, 3);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(9, 0, emissivePass ? 7 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = emissivePass ? '#38f6ff' : '#e0f2fe';
      ctx.fill();
      break;
    }

    case 'panther_claws': {
      const chargeRatio = Math.min(1, player.status.kineticCharge / 100);
      const glow = chargeRatio > 0.2 ? '#e879f9' : '#a855f7';
      ctx.strokeStyle = emissivePass ? glow : chargeRatio > 0.4 ? '#f0abfc' : '#cbd5e1';
      ctx.lineWidth = emissivePass ? 2.5 + chargeRatio * 2 : 2.2;
      ctx.lineCap = 'round';
      for (const oy of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.moveTo(2, oy);
        ctx.lineTo(22 + chargeRatio * 6, oy * 1.15);
        ctx.stroke();
      }
      break;
    }

    case 'hawkeye_bow': {
      const arrow = HAWKEYE_ARROWS[player.status.arrowIndex % HAWKEYE_ARROWS.length];
      ctx.strokeStyle = emissivePass ? '#c084fc' : '#1e293b';
      ctx.lineWidth = emissivePass ? 3 : 4;
      ctx.beginPath();
      ctx.arc(0, 0, 22, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
      if (!emissivePass) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.7)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(5.5, -21);
        ctx.lineTo(-4, 0);
        ctx.lineTo(5.5, 21);
        ctx.stroke();
      }
      // Nocked glowing arrow tip showing next trick arrow color
      ctx.strokeStyle = emissivePass ? arrow.glowColor : arrow.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(26, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(26, 0, emissivePass ? 5 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = arrow.glowColor;
      ctx.fill();
      break;
    }

    case 'sling_ring': {
      const spin = time * 6;
      ctx.save();
      ctx.translate(14, 0);
      ctx.rotate(spin);
      ctx.strokeStyle = emissivePass ? '#ffe066' : '#ff922b';
      ctx.lineWidth = emissivePass ? 3.2 : 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(-9.5, -9.5, 19, 19);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'vibranium_spear': {
      if (!emissivePass) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(38, 0);
        ctx.stroke();
      }
      ctx.fillStyle = emissivePass ? '#38f6ff' : '#a5f3fc';
      ctx.beginPath();
      ctx.moveTo(32, -5.5);
      ctx.lineTo(54, 0);
      ctx.lineTo(32, 5.5);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'aquaman_trident': {
      ctx.strokeStyle = emissivePass ? '#67e8f9' : '#fbbf24';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(36, 0);
      // Side prongs
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(28, -11, 38, -10);
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(28, 11, 38, 10);
      ctx.stroke();
      // Center tip highlight
      ctx.beginPath();
      ctx.arc(38, 0, emissivePass ? 5 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = '#38f6ff';
      ctx.fill();
      break;
    }

    case 'green_lantern_ring': {
      const con = LANTERN_CONSTRUCTS[player.status.constructIndex % LANTERN_CONSTRUCTS.length];
      ctx.beginPath();
      ctx.arc(8, 0, emissivePass ? 8.5 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = emissivePass ? con.glowColor : con.color;
      ctx.fill();
      if (!emissivePass) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(8, 0, 9.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'hawkman_mace': {
      if (!emissivePass) {
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(24, 0);
        ctx.stroke();
      }
      ctx.fillStyle = emissivePass ? '#fef08a' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(28, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      // Mace spikes
      for (let i = 0; i < 6; i++) {
        const sa = (i / 6) * Math.PI * 2 + time * 1.5;
        ctx.beginPath();
        ctx.moveTo(28 + Math.cos(sa) * 8, Math.sin(sa) * 8);
        ctx.lineTo(28 + Math.cos(sa) * 14, Math.sin(sa) * 14);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      break;
    }

    case 'watergun_tritank': {
      if (!emissivePass) {
        ctx.fillStyle = '#0369a1';
        ctx.beginPath();
        ctx.roundRect(-8, -7, 30, 14, 4);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(22, -3, 8, 6);
      }
      // Three glowing pressurized water tanks
      ctx.fillStyle = emissivePass ? '#7dd3fc' : '#38bdf8';
      for (const tx of [-2, 6, 14]) {
        ctx.beginPath();
        ctx.arc(tx, -10, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'watergun_vortex': {
      const recoil = player.status.vortexRecoil * 26;
      ctx.translate(-recoil, 0);
      if (!emissivePass) {
        ctx.fillStyle = '#0f766e';
        ctx.beginPath();
        ctx.roundRect(-8, -8, 28, 16, 6);
        ctx.fill();
      }
      ctx.strokeStyle = emissivePass ? '#99f6e4' : '#2dd4bf';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(24, 0, 8, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(24, 0, emissivePass ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      break;
    }

    case 'fantasy_scythe': {
      if (!emissivePass) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(36, 0);
        ctx.stroke();
      }
      // Sweeping curved frost crescent blade
      ctx.fillStyle = emissivePass ? '#7dd3fc' : '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(32, -2);
      ctx.quadraticCurveTo(44, -22, 18, -32);
      ctx.quadraticCurveTo(30, -16, 26, -2);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'fantasy_battleaxe': {
      if (!emissivePass) {
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(32, 0);
        ctx.stroke();
      }
      ctx.fillStyle = emissivePass ? '#ffd15c' : '#ff6b35';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(18, side * 3);
        ctx.quadraticCurveTo(30, side * 24, 14, side * 26);
        ctx.quadraticCurveTo(22, side * 12, 12, side * 4);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

export function renderProjectile(
  ctx: CanvasRenderingContext2D,
  proj: Projectile,
  time: number,
  emissivePass = false
): void {
  if (proj.weaponId === 'uno_deck') {
    renderUnoProjectile(ctx, proj, time, emissivePass);
    return;
  }

  // Sleek bioluminescent trail
  drawTrail(
    ctx,
    proj,
    Math.max(4, proj.radius * 0.9),
    emissivePass ? proj.glowColor : proj.color,
    emissivePass ? 0.62 : 0.36
  );

  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.rotate(proj.angle);

  switch (proj.kind) {
    case 'cap_shield_throw': {
      drawCapShieldGraphic(ctx, proj.radius, emissivePass);
      break;
    }
    case 'stormbreaker_axe': {
      ctx.fillStyle = emissivePass ? '#e0f2fe' : '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(14, -22);
      ctx.quadraticCurveTo(24, 0, 14, 22);
      ctx.lineTo(-8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38f6ff';
      ctx.lineWidth = 3;
      ctx.stroke();
      break;
    }
    case 'ten_ring_shot': {
      ctx.strokeStyle = emissivePass ? proj.glowColor : proj.color;
      ctx.lineWidth = emissivePass ? 5 : 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'lantern_fist': {
      ctx.fillStyle = emissivePass ? '#99ffd0' : 'rgba(34, 240, 138, 0.78)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-24, -22, 48, 44, 12);
      ctx.fill();
      ctx.stroke();
      // Knuckle lines
      ctx.beginPath();
      for (const ky of [-11, 0, 11]) {
        ctx.moveTo(8, ky);
        ctx.lineTo(22, ky);
      }
      ctx.stroke();
      break;
    }
    case 'hydro_wave': {
      ctx.strokeStyle = emissivePass ? '#bae6fd' : '#0284c7';
      ctx.lineWidth = emissivePass ? 10 : 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-8, 0, proj.radius, -1.05, 1.05);
      ctx.stroke();
      break;
    }
    case 'capture_bubble_bomb': {
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
      if (emissivePass) {
        ctx.strokeStyle = '#99f6e4';
        ctx.lineWidth = 3.5;
        ctx.stroke();
      } else {
        const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, proj.radius);
        g.addColorStop(0, 'rgba(255,255,255,0.75)');
        g.addColorStop(0.6, 'rgba(45,212,191,0.32)');
        g.addColorStop(1, 'rgba(103,232,249,0.85)');
        ctx.fillStyle = g;
        ctx.fill();
      }
      break;
    }
    case 'unibeam_laser':
    case 'lantern_beam':
    case 'stone_mind_beam':
    case 'sonic_spear_lance': {
      const len = proj.radius * 4.2;
      ctx.fillStyle = emissivePass ? proj.glowColor : proj.color;
      ctx.beginPath();
      ctx.roundRect(-len * 0.5, -proj.radius * 0.55, len, proj.radius * 1.1, proj.radius * 0.5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-len * 0.45, -proj.radius * 0.25, len * 0.9, proj.radius * 0.5, proj.radius * 0.25);
      ctx.fill();
      break;
    }
    case 'hawkeye_arrow': {
      ctx.strokeStyle = emissivePass ? proj.glowColor : proj.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      ctx.fillStyle = proj.glowColor;
      ctx.beginPath();
      ctx.moveTo(12, -5.5);
      ctx.lineTo(22, 0);
      ctx.lineTo(12, 5.5);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'scythe_chain_hook': {
      ctx.fillStyle = emissivePass ? '#e0f2fe' : '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(18, 0);
      ctx.lineTo(-10, 8);
      ctx.lineTo(-2, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default: {
      // Glowing energy orb (repulsor, infinity stones, water orbs, bolts)
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
      ctx.fillStyle = emissivePass ? proj.glowColor : proj.color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function renderMeleeArc(
  ctx: CanvasRenderingContext2D,
  arc: MeleeArc,
  time: number,
  emissivePass = false
): void {
  if (arc.weaponId === 'uno_deck') {
    renderUnoMeleeArc(ctx, arc, time, emissivePass);
    return;
  }

  const ratio = Math.max(0, arc.life / arc.maxLife);
  ctx.save();
  ctx.translate(arc.x, arc.y);
  ctx.beginPath();
  ctx.arc(
    0,
    0,
    arc.radius * (0.9 + (1 - ratio) * 0.14),
    arc.angle - arc.arcSpan * 0.5,
    arc.angle + arc.arcSpan * 0.5
  );
  ctx.strokeStyle = emissivePass ? arc.glowColor : arc.color;
  ctx.globalAlpha = ratio * (emissivePass ? 0.92 : 0.8);
  ctx.lineWidth = (emissivePass ? 15 : 10) * ratio;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Sharp inner white crescent edge for crisp Ori slash readability
  if (!emissivePass && ratio > 0.3) {
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      arc.radius * (0.94 + (1 - ratio) * 0.12),
      arc.angle - arc.arcSpan * 0.44,
      arc.angle + arc.arcSpan * 0.44
    );
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = ratio * 0.85;
    ctx.lineWidth = 3.2 * ratio;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
