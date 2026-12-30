import { HAWKEYE_ARROWS, INFINITY_STONES, LANTERN_CONSTRUCTS } from '../constants';
import type { MeleeArc, PlayerState, Projectile } from '../types';
import {
  renderUnoInHand,
  renderUnoMeleeArc,
  renderUnoProjectile,
} from './unoWeapon';

const CARTOON_OUTLINE = '#0e131a';

function strokeWithOutline(
  ctx: CanvasRenderingContext2D,
  innerColor: string,
  innerWidth: number,
  outlineWidth = 2.2
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = CARTOON_OUTLINE;
  ctx.lineWidth = innerWidth + outlineWidth * 2;
  ctx.stroke();
  ctx.strokeStyle = innerColor;
  ctx.lineWidth = innerWidth;
  ctx.stroke();
  ctx.restore();
}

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
    ctx.arc(0, 0, radius + 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#93c5fd';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.globalAlpha = 0.4;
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
  // Crisp outer cartoon rim & inner center ring separator
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.strokeStyle = CARTOON_OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
  ctx.strokeStyle = CARTOON_OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.stroke();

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
  ctx.strokeStyle = CARTOON_OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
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
      if (emissivePass) {
        ctx.strokeStyle = i % 2 === 0 ? '#fff3b0' : '#38f6ff';
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 3.0;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        strokeWithOutline(ctx, i % 2 === 0 ? '#ffd15c' : '#38f6ff', 2.8, 2.0);
      }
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
        if (emissivePass) {
          ctx.fillStyle = f % 2 === 0 ? '#fef08a' : '#f59e0b';
          ctx.globalAlpha = 0.45;
          ctx.fill();
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = f % 2 === 0 ? '#ffd15c' : '#f59e0b';
          ctx.fill();
          ctx.strokeStyle = CARTOON_OUTLINE;
          ctx.lineWidth = 2.0;
          ctx.lineJoin = 'round';
          ctx.stroke();
        }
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
        ctx.beginPath();
        ctx.roundRect(-7, -8, 18, 16, 4);
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      // Glowing active infinity stone pip
      ctx.beginPath();
      ctx.arc(4, 0, emissivePass ? 7.0 : 5, 0, Math.PI * 2);
      ctx.fillStyle = emissivePass ? stone.glowColor : stone.color;
      if (emissivePass) ctx.globalAlpha = 0.65;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (!emissivePass) {
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 1.8;
        ctx.stroke();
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
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(28, 0);
          strokeWithOutline(ctx, '#854d0e', 5, 2.2);
        }
        // Glowing axe blade + hammer back
        ctx.beginPath();
        ctx.moveTo(16, -6);
        ctx.lineTo(30, -18);
        ctx.quadraticCurveTo(36, 0, 30, 18);
        ctx.lineTo(16, 6);
        ctx.closePath();
        if (emissivePass) {
          ctx.fillStyle = '#7ef9ff';
          ctx.globalAlpha = 0.55;
          ctx.fill();
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = '#bae6fd';
          ctx.fill();
          ctx.strokeStyle = CARTOON_OUTLINE;
          ctx.lineWidth = 2.4;
          ctx.lineJoin = 'round';
          ctx.stroke();
        }

        if (emissivePass) {
          ctx.fillStyle = '#38bdf8';
          ctx.globalAlpha = 0.45;
          ctx.fillRect(14, -12, 8, 10);
          ctx.globalAlpha = 1;
        } else {
          ctx.beginPath();
          ctx.roundRect(14, -12, 8, 10, 1.5);
          ctx.fillStyle = '#64748b';
          ctx.fill();
          ctx.strokeStyle = CARTOON_OUTLINE;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
      }
      break;
    }

    case 'mjolnir': {
      if (!emissivePass) {
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(18, 0);
        strokeWithOutline(ctx, '#78716c', 4.2, 2.1);
      }
      ctx.beginPath();
      ctx.roundRect(14, -12, 16, 24, 3);
      if (emissivePass) {
        ctx.fillStyle = '#93c5fd';
        ctx.globalAlpha = 0.5;
        ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#94a3b8';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(16, -10, 12, 20);
      }
      break;
    }

    case 'iron_man_repulsors': {
      if (!emissivePass) {
        ctx.beginPath();
        ctx.roundRect(-6, -6, 16, 12, 3);
        ctx.fillStyle = '#dc2626';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(9, 0, emissivePass ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = emissivePass ? '#38f6ff' : '#e0f2fe';
      if (emissivePass) ctx.globalAlpha = 0.65;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (!emissivePass) {
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
      break;
    }

    case 'panther_claws': {
      const chargeRatio = Math.min(1, player.status.kineticCharge / 100);
      const glow = chargeRatio > 0.2 ? '#e879f9' : '#a855f7';
      const inner = chargeRatio > 0.4 ? '#f0abfc' : '#e2e8f0';
      for (const oy of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.moveTo(2, oy);
        ctx.lineTo(22 + chargeRatio * 6, oy * 1.15);
        if (emissivePass) {
          ctx.strokeStyle = glow;
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = 2.4 + chargeRatio * 1.8;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else {
          strokeWithOutline(ctx, inner, 2.4, 2.0);
        }
      }
      break;
    }

    case 'hawkeye_bow': {
      const arrow = HAWKEYE_ARROWS[player.status.arrowIndex % HAWKEYE_ARROWS.length];
      ctx.beginPath();
      ctx.arc(0, 0, 22, -Math.PI * 0.42, Math.PI * 0.42);
      if (emissivePass) {
        ctx.strokeStyle = '#c084fc';
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        strokeWithOutline(ctx, '#475569', 4, 2.1);
        ctx.beginPath();
        ctx.moveTo(5.5, -21);
        ctx.lineTo(-4, 0);
        ctx.lineTo(5.5, 21);
        strokeWithOutline(ctx, '#f1f5f9', 1.4, 1.0);
      }
      // Nocked glowing arrow tip showing next trick arrow color
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(26, 0);
      if (emissivePass) {
        ctx.strokeStyle = arrow.glowColor;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        strokeWithOutline(ctx, arrow.color, 2.6, 1.8);
      }
      ctx.beginPath();
      ctx.arc(26, 0, emissivePass ? 4.8 : 3.4, 0, Math.PI * 2);
      ctx.fillStyle = arrow.glowColor;
      if (emissivePass) ctx.globalAlpha = 0.7;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (!emissivePass) {
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }
      break;
    }

    case 'sling_ring': {
      const spin = time * 6;
      ctx.save();
      ctx.translate(14, 0);
      ctx.rotate(spin);
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      if (emissivePass) {
        ctx.strokeStyle = '#ffe066';
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 3.0;
        ctx.stroke();
        ctx.beginPath();
        ctx.rect(-9.5, -9.5, 19, 19);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        strokeWithOutline(ctx, '#ff922b', 2.6, 2.0);
        ctx.beginPath();
        ctx.rect(-9.5, -9.5, 19, 19);
        strokeWithOutline(ctx, '#ffe066', 2.2, 1.8);
      }
      ctx.restore();
      break;
    }

    case 'vibranium_spear': {
      if (!emissivePass) {
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(38, 0);
        strokeWithOutline(ctx, '#475569', 4.2, 2.1);
      }
      ctx.beginPath();
      ctx.moveTo(32, -5.5);
      ctx.lineTo(54, 0);
      ctx.lineTo(32, 5.5);
      ctx.closePath();
      if (emissivePass) {
        ctx.fillStyle = '#38f6ff';
        ctx.globalAlpha = 0.65;
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#a5f3fc';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
      break;
    }

    case 'aquaman_trident': {
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(36, 0);
      // Side prongs
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(28, -11, 38, -10);
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(28, 11, 38, 10);
      if (emissivePass) {
        ctx.strokeStyle = '#67e8f9';
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        strokeWithOutline(ctx, '#fbbf24', 3.6, 2.1);
      }
      // Center tip highlight
      ctx.beginPath();
      ctx.arc(38, 0, emissivePass ? 4.8 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#38f6ff';
      if (emissivePass) ctx.globalAlpha = 0.65;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (!emissivePass) {
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
      break;
    }

    case 'green_lantern_ring': {
      const con = LANTERN_CONSTRUCTS[player.status.constructIndex % LANTERN_CONSTRUCTS.length];
      ctx.beginPath();
      ctx.arc(8, 0, emissivePass ? 7.8 : 5.5, 0, Math.PI * 2);
      ctx.fillStyle = emissivePass ? con.glowColor : con.color;
      if (emissivePass) ctx.globalAlpha = 0.6;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (!emissivePass) {
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(8, 0, 9.5, 0, Math.PI * 2);
        strokeWithOutline(ctx, '#ffffff', 1.6, 1.4);
      }
      break;
    }

    case 'hawkman_mace': {
      if (!emissivePass) {
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(24, 0);
        strokeWithOutline(ctx, '#b45309', 4.2, 2.1);
      }
      ctx.beginPath();
      ctx.arc(28, 0, 10, 0, Math.PI * 2);
      if (emissivePass) {
        ctx.fillStyle = '#fef08a';
        ctx.globalAlpha = 0.55;
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      // Mace spikes
      for (let i = 0; i < 6; i++) {
        const sa = (i / 6) * Math.PI * 2 + time * 1.5;
        ctx.beginPath();
        ctx.moveTo(28 + Math.cos(sa) * 8, Math.sin(sa) * 8);
        ctx.lineTo(28 + Math.cos(sa) * 14, Math.sin(sa) * 14);
        if (emissivePass) {
          ctx.strokeStyle = '#fef08a';
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else {
          strokeWithOutline(ctx, '#fef08a', 2.4, 1.7);
        }
      }
      break;
    }

    case 'watergun_tritank': {
      if (!emissivePass) {
        ctx.beginPath();
        ctx.roundRect(-8, -7, 30, 14, 4);
        ctx.fillStyle = '#0284c7';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.3;
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(22, -3, 8, 6, 1.5);
        ctx.fillStyle = '#e0f2fe';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }
      // Three glowing pressurized water tanks
      for (const tx of [-2, 6, 14]) {
        ctx.beginPath();
        ctx.arc(tx, -10, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = emissivePass ? '#7dd3fc' : '#38bdf8';
        if (emissivePass) ctx.globalAlpha = 0.55;
        ctx.fill();
        ctx.globalAlpha = 1;
        if (!emissivePass) {
          ctx.strokeStyle = CARTOON_OUTLINE;
          ctx.lineWidth = 2.0;
          ctx.stroke();
        }
      }
      break;
    }

    case 'watergun_vortex': {
      const recoil = player.status.vortexRecoil * 26;
      ctx.translate(-recoil, 0);
      if (!emissivePass) {
        ctx.beginPath();
        ctx.roundRect(-8, -8, 28, 16, 6);
        ctx.fillStyle = '#0f766e';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.3;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(24, 0, 8, -Math.PI * 0.65, Math.PI * 0.65);
      if (emissivePass) {
        ctx.strokeStyle = '#99f6e4';
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 3.0;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        strokeWithOutline(ctx, '#2dd4bf', 3.2, 2.0);
      }
      ctx.beginPath();
      ctx.arc(24, 0, emissivePass ? 4.8 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#e0f2fe';
      if (emissivePass) ctx.globalAlpha = 0.65;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (!emissivePass) {
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }
      break;
    }

    case 'fantasy_scythe': {
      if (!emissivePass) {
        ctx.beginPath();
        ctx.moveTo(-26, 0);
        ctx.lineTo(36, 0);
        strokeWithOutline(ctx, '#475569', 4.2, 2.1);
      }
      // Sweeping curved frost crescent blade
      ctx.beginPath();
      ctx.moveTo(32, -2);
      ctx.quadraticCurveTo(44, -22, 18, -32);
      ctx.quadraticCurveTo(30, -16, 26, -2);
      ctx.closePath();
      if (emissivePass) {
        ctx.fillStyle = '#7dd3fc';
        ctx.globalAlpha = 0.55;
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#bae6fd';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
      break;
    }

    case 'fantasy_battleaxe': {
      if (!emissivePass) {
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(32, 0);
        strokeWithOutline(ctx, '#9a3412', 5, 2.2);
      }
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(18, side * 3);
        ctx.quadraticCurveTo(30, side * 24, 14, side * 26);
        ctx.quadraticCurveTo(22, side * 12, 12, side * 4);
        ctx.closePath();
        if (emissivePass) {
          ctx.fillStyle = '#ffd15c';
          ctx.globalAlpha = 0.55;
          ctx.fill();
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = '#ff6b35';
          ctx.fill();
          ctx.strokeStyle = CARTOON_OUTLINE;
          ctx.lineWidth = 2.4;
          ctx.lineJoin = 'round';
          ctx.stroke();
        }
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
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(14, -22);
      ctx.quadraticCurveTo(24, 0, 14, 22);
      ctx.lineTo(-8, 10);
      ctx.closePath();
      if (emissivePass) {
        ctx.fillStyle = '#e0f2fe';
        ctx.globalAlpha = 0.55;
        ctx.fill();
        ctx.strokeStyle = '#38f6ff';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#bae6fd';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.strokeStyle = '#38f6ff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      break;
    }
    case 'ten_ring_shot': {
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
      if (emissivePass) {
        ctx.strokeStyle = proj.glowColor;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        strokeWithOutline(ctx, proj.color, 3.6, 2.1);
      }
      break;
    }
    case 'lantern_fist': {
      ctx.beginPath();
      ctx.roundRect(-24, -22, 48, 44, 12);
      if (emissivePass) {
        ctx.fillStyle = '#99ffd0';
        ctx.globalAlpha = 0.45;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = 'rgba(34, 240, 138, 0.88)';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        // Knuckle lines
        ctx.beginPath();
        for (const ky of [-11, 0, 11]) {
          ctx.moveTo(8, ky);
          ctx.lineTo(22, ky);
        }
        strokeWithOutline(ctx, '#ecfdf5', 1.6, 1.4);
      }
      break;
    }
    case 'hydro_wave': {
      ctx.beginPath();
      ctx.arc(-8, 0, proj.radius, -1.05, 1.05);
      if (emissivePass) {
        ctx.strokeStyle = '#bae6fd';
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        strokeWithOutline(ctx, '#0284c7', 12, 2.2);
      }
      break;
    }
    case 'capture_bubble_bomb': {
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
      if (emissivePass) {
        ctx.strokeStyle = '#99f6e4';
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, proj.radius);
        g.addColorStop(0, 'rgba(255,255,255,0.8)');
        g.addColorStop(0.6, 'rgba(45,212,191,0.38)');
        g.addColorStop(1, 'rgba(103,232,249,0.88)');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(14, 19, 26, 0.78)';
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }
      break;
    }
    case 'unibeam_laser':
    case 'lantern_beam':
    case 'stone_mind_beam':
    case 'sonic_spear_lance': {
      const len = proj.radius * 4.2;
      ctx.beginPath();
      ctx.roundRect(-len * 0.5, -proj.radius * 0.55, len, proj.radius * 1.1, proj.radius * 0.5);
      if (emissivePass) {
        ctx.fillStyle = proj.glowColor;
        ctx.globalAlpha = 0.6;
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = proj.color;
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-len * 0.45, -proj.radius * 0.25, len * 0.9, proj.radius * 0.5, proj.radius * 0.25);
      ctx.fill();
      break;
    }
    case 'hawkeye_arrow': {
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(14, 0);
      if (emissivePass) {
        ctx.strokeStyle = proj.glowColor;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        strokeWithOutline(ctx, proj.color, 3.4, 1.9);
      }
      ctx.beginPath();
      ctx.moveTo(12, -5.5);
      ctx.lineTo(22, 0);
      ctx.lineTo(12, 5.5);
      ctx.closePath();
      ctx.fillStyle = proj.glowColor;
      if (emissivePass) ctx.globalAlpha = 0.7;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (!emissivePass) {
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.0;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
      break;
    }
    case 'scythe_chain_hook': {
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(18, 0);
      ctx.lineTo(-10, 8);
      ctx.lineTo(-2, 0);
      ctx.closePath();
      if (emissivePass) {
        ctx.fillStyle = '#e0f2fe';
        ctx.globalAlpha = 0.65;
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#7dd3fc';
        ctx.fill();
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.3;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
      break;
    }
    default: {
      // Glowing energy orb (repulsor, infinity stones, water orbs, bolts)
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
      ctx.fillStyle = emissivePass ? proj.glowColor : proj.color;
      if (emissivePass) ctx.globalAlpha = 0.65;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (!emissivePass) {
        ctx.strokeStyle = CARTOON_OUTLINE;
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }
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
