import {
  DOMAIN_CUTIN_TIME,
  INFINITY_STONES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../constants';
import type { DynamicProp, GameState } from '../types';
import { renderUnoCardShape } from '../weapons/unoWeapon';

const RAINBOW_HEX = ['#ff4f5e', '#ffd93d', '#38e878', '#38b6ff', '#d946ef'];

function renderSigilRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  time: number,
  alpha: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate(time * 0.7);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x1 = Math.cos(a) * radius * 0.82;
    const y1 = Math.sin(a) * radius * 0.82;
    const x2 = Math.cos(a + Math.PI * 0.66) * radius * 0.82;
    const y2 = Math.sin(a + Math.PI * 0.66) * radius * 0.82;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

function renderMonolith(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  time: number,
  emissivePass: boolean
): void {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.angle);
  const label = String(prop.data?.label ?? 'WILD');
  const cardColor =
    label === '+4'
      ? 'red'
      : label === 'REV'
        ? 'yellow'
        : label === 'ICE'
          ? 'blue'
          : label === 'GLUE'
            ? 'green'
            : 'rainbow';
  ctx.globalAlpha = emissivePass ? 0.34 : 0.88;
  renderUnoCardShape(ctx, cardColor, prop.w, prop.h, time + (prop.phase ?? 0), emissivePass);
  ctx.restore();
}

function renderDrone(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  emissivePass: boolean
): void {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.angle);
  if (!emissivePass) {
    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-20, -12, 40, 24, 6);
    ctx.fill();
    ctx.stroke();
  }
  // glowing arc reactor eye
  ctx.beginPath();
  ctx.arc(8, 0, emissivePass ? 9 : 6, 0, Math.PI * 2);
  ctx.fillStyle = emissivePass ? '#7ef9ff' : '#38f6ff';
  ctx.fill();
  ctx.restore();
}

function renderDragon(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  time: number,
  emissivePass: boolean
): void {
  const dir = Math.sign(prop.vx || 1);
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.scale(dir, 1);

  // Coiling luminous spirit body segments
  for (let i = 9; i >= 0; i--) {
    const sx = -i * 19;
    const sy = Math.sin(time * 9 + i * 0.65) * 18;
    const r = Math.max(7, 26 - i * 1.9);
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    if (emissivePass) {
      ctx.fillStyle = i % 2 === 0 ? '#ffd15c' : '#38f6ff';
      ctx.globalAlpha = 0.62 * (1 - i * 0.06);
    } else {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 209, 92, 0.85)' : 'rgba(56, 246, 255, 0.82)';
      ctx.globalAlpha = 0.92;
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Dragon head + flowing whiskers
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.ellipse(12, 0, 24, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#38f6ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(22, -6);
  ctx.quadraticCurveTo(44, -22, 56, -8);
  ctx.moveTo(22, 6);
  ctx.quadraticCurveTo(46, 22, 58, 12);
  ctx.stroke();

  if (!emissivePass) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(20, -4, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderPortal(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  time: number,
  emissivePass: boolean
): void {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  const rx = prop.w * 0.45;
  const ry = prop.h * 0.5;

  if (!emissivePass) {
    ctx.fillStyle = 'rgba(25, 12, 4, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fiery swirling Doctor Strange spark ring
  ctx.strokeStyle = emissivePass ? '#ffe066' : '#ff922b';
  ctx.lineWidth = emissivePass ? 7 : 4.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = time * 5.2 + (i / 8) * Math.PI * 2;
    const px = Math.cos(a) * rx;
    const py = Math.sin(a) * ry;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(a + 1.3) * 14, py + Math.sin(a + 1.3) * 14);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  ctx.restore();
}

function renderShark(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  emissivePass: boolean
): void {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.angle);
  if (prop.vx < 0) ctx.scale(1, -1);

  ctx.fillStyle = emissivePass ? '#7dd3fc' : 'rgba(6, 182, 212, 0.85)';
  ctx.beginPath();
  ctx.moveTo(46, 0);
  ctx.quadraticCurveTo(10, -24, -46, 0);
  ctx.quadraticCurveTo(10, 22, 46, 0);
  ctx.fill();

  // Dorsal fin
  ctx.beginPath();
  ctx.moveTo(8, -14);
  ctx.lineTo(-10, -34);
  ctx.lineTo(-16, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function renderConstructHammer(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  emissivePass: boolean
): void {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.fillStyle = emissivePass ? '#99ffd0' : 'rgba(34, 240, 138, 0.78)';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-prop.w * 0.5, -prop.h * 0.5, prop.w, prop.h, 8);
  ctx.fill();
  ctx.stroke();
  // Hammer handle upward
  ctx.fillRect(-10, -prop.h * 0.5 - 70, 20, 70);
  ctx.restore();
}

function renderLightningPillar(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  time: number,
  emissivePass: boolean
): void {
  const alpha = Math.max(0, prop.timer / Math.max(0.01, prop.maxTimer));
  ctx.save();
  ctx.globalAlpha = alpha * (emissivePass ? 0.92 : 0.75);
  if (prop.kind === 'bifrost_beam') {
    const grad = ctx.createLinearGradient(prop.x - prop.w * 0.5, 0, prop.x + prop.w * 0.5, 0);
    RAINBOW_HEX.forEach((hex, idx) => grad.addColorStop(idx / (RAINBOW_HEX.length - 1), hex));
    ctx.fillStyle = grad;
    ctx.fillRect(prop.x - prop.w * 0.5, 0, prop.w, WORLD_HEIGHT);
  } else {
    ctx.fillStyle = emissivePass ? prop.glowColor ?? '#fef08a' : prop.color ?? '#38f6ff';
    ctx.fillRect(prop.x - prop.w * 0.35, 0, prop.w * 0.7, WORLD_HEIGHT);
    // Jagged central bolt
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let y = 0; y <= WORLD_HEIGHT; y += 60) {
      const ox = Math.sin(time * 36 + y * 0.08) * 18;
      if (y === 0) ctx.moveTo(prop.x + ox, y);
      else ctx.lineTo(prop.x + ox, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function renderEagleLock(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  emissivePass: boolean
): void {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.angle);
  ctx.strokeStyle = emissivePass ? '#ffe066' : '#c084fc';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, prop.radius, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (prop.radius - 10), Math.sin(a) * (prop.radius - 10));
    ctx.lineTo(Math.cos(a) * (prop.radius + 9), Math.sin(a) * (prop.radius + 9));
    ctx.stroke();
  }
  ctx.restore();
}

function renderArrowRain(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  emissivePass: boolean
): void {
  const alpha = Math.max(0, prop.timer / Math.max(0.01, prop.maxTimer));
  ctx.save();
  ctx.globalAlpha = alpha * 0.85;
  ctx.fillStyle = emissivePass ? '#ffe066' : '#c084fc';
  ctx.beginPath();
  ctx.ellipse(prop.x, prop.y, prop.w * 0.5, prop.h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderSpearBarrier(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  emissivePass: boolean
): void {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.fillStyle = emissivePass ? '#7ef9ff' : 'rgba(56, 246, 255, 0.34)';
  ctx.fillRect(-10, -prop.h * 0.5, 20, prop.h);
  // Rows of glowing sonic spears
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 3;
  const dir = prop.data?.side === 'right' ? -1 : 1;
  for (let y = -prop.h * 0.45; y <= prop.h * 0.45; y += 56) {
    ctx.beginPath();
    ctx.moveTo(-dir * 12, y);
    ctx.lineTo(dir * 26, y);
    ctx.stroke();
  }
  ctx.restore();
}

function renderBubbleOrb(
  ctx: CanvasRenderingContext2D,
  prop: DynamicProp,
  emissivePass: boolean
): void {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.beginPath();
  ctx.arc(0, 0, prop.radius, 0, Math.PI * 2);
  if (emissivePass) {
    ctx.strokeStyle = '#99f6e4';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  } else {
    const g = ctx.createRadialGradient(-8, -8, 3, 0, 0, prop.radius);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    g.addColorStop(0.7, 'rgba(45, 212, 191, 0.2)');
    g.addColorStop(1, 'rgba(103, 232, 249, 0.85)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function renderDomainBack(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  emissivePass = false
): void {
  const domain = state.activeDomain;
  if (!domain) return;

  const caster = state.players.find((p) => p.id === domain.casterId);
  const cx = caster ? caster.x : WORLD_WIDTH * 0.5;
  const cy = caster ? caster.y : WORLD_HEIGHT * 0.5;

  // Expanding barrier dome ring during domain startup & subtle shimmer
  const domeR = 140 + domain.expandProgress * 1200;
  ctx.save();
  ctx.globalAlpha = emissivePass
    ? 0.45 * (1 - domain.expandProgress * 0.65)
    : 0.22 * (1 - domain.expandProgress * 0.55);
  ctx.strokeStyle =
    domain.weaponId === 'uno_deck'
      ? RAINBOW_HEX[Math.floor(state.time * 6) % RAINBOW_HEX.length]
      : caster?.rimColor ?? '#7ef9ff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Giant ambient sigil mandala behind arena center
  if (emissivePass || domain.expandProgress > 0.2) {
    renderSigilRing(
      ctx,
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.48,
      280 + Math.sin(state.time * 1.6) * 16,
      domain.weaponId === 'uno_deck'
        ? '#e879f9'
        : caster?.color ?? '#38f6ff',
      state.time,
      emissivePass ? 0.22 : 0.14
    );
  }

  // Atlantis surging bioluminescent ocean tide backdrop
  if (domain.weaponId === 'aquaman_trident') {
    const tideY = WORLD_HEIGHT - 190 + Math.sin(state.time * 3.2) * 14;
    ctx.save();
    ctx.fillStyle = emissivePass ? 'rgba(56, 246, 255, 0.22)' : 'rgba(6, 182, 212, 0.34)';
    ctx.beginPath();
    ctx.moveTo(0, WORLD_HEIGHT);
    for (let x = 0; x <= WORLD_WIDTH; x += 64) {
      ctx.lineTo(x, tideY + Math.sin(x * 0.015 + state.time * 4) * 18);
    }
    ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Render back-layer domain props (monoliths, arrow rain portals, lightning pillars)
  for (const prop of state.props) {
    if (prop.kind === 'monolith') {
      renderMonolith(ctx, prop, state.time, emissivePass);
    } else if (prop.kind === 'lightning_pillar' || prop.kind === 'bifrost_beam') {
      renderLightningPillar(ctx, prop, state.time, emissivePass);
    } else if (prop.kind === 'arrow_rain') {
      renderArrowRain(ctx, prop, emissivePass);
    }
  }
}

export function renderDomainFront(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  emissivePass = false
): void {
  // Always render active weapon/domain foreground props (even Sling Ring portals / Vortex bubbles outside domain!)
  for (const prop of state.props) {
    switch (prop.kind) {
      case 'portal':
        renderPortal(ctx, prop, state.time, emissivePass);
        break;
      case 'drone':
        renderDrone(ctx, prop, emissivePass);
        break;
      case 'dragon':
        renderDragon(ctx, prop, state.time, emissivePass);
        break;
      case 'shark':
        renderShark(ctx, prop, emissivePass);
        break;
      case 'construct_hammer':
        renderConstructHammer(ctx, prop, emissivePass);
        break;
      case 'eagle_lock':
        renderEagleLock(ctx, prop, emissivePass);
        break;
      case 'spear_barrier':
        renderSpearBarrier(ctx, prop, emissivePass);
        break;
      case 'bubble_orb':
        renderBubbleOrb(ctx, prop, emissivePass);
        break;
      default:
        break;
    }
  }

  const domain = state.activeDomain;
  if (!domain) return;

  const caster = state.players.find((p) => p.id === domain.casterId);
  if (!caster || !caster.alive) return;

  // Cap Shield Domain: 3 orbiting shields around caster
  if (domain.weaponId === 'cap_shield') {
    for (let i = 0; i < 3; i++) {
      const a = state.time * 3.8 + (i / 3) * Math.PI * 2;
      const sx = caster.x + Math.cos(a) * 76;
      const sy = caster.y - 6 + Math.sin(a) * 76;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fillStyle = emissivePass ? '#93c5fd' : '#1d4ed8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Infinity Gauntlet Domain: 6 orbiting Infinity Stones + golden Snap wave
  if (domain.weaponId === 'infinity_gauntlet') {
    for (let i = 0; i < INFINITY_STONES.length; i++) {
      const st = INFINITY_STONES[i];
      const a = state.time * 2.5 + (i / 6) * Math.PI * 2;
      const sx = caster.x + Math.cos(a) * 72;
      const sy = caster.y - 10 + Math.sin(a) * 44;
      ctx.beginPath();
      ctx.arc(sx, sy, emissivePass ? 11 : 7, 0, Math.PI * 2);
      ctx.fillStyle = emissivePass ? st.glowColor : st.color;
      ctx.fill();
    }
    if (domain.snapTriggered) {
      const snapAge = Math.max(0, 1.2 - domain.timeRemaining);
      const r = snapAge * 1300;
      ctx.save();
      ctx.strokeStyle = '#fff3b0';
      ctx.globalAlpha = Math.max(0, 1 - snapAge * 1.1);
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(caster.x, caster.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function renderDomainCutIn(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  width: number,
  height: number
): void {
  const domain = state.activeDomain;
  if (!domain || domain.cutInTimer <= 0) return;

  const progress = 1 - domain.cutInTimer / DOMAIN_CUTIN_TIME; // 0 -> 1
  const enterEase = Math.min(1, progress * 4.5);
  const exitAlpha = progress > 0.72 ? (1 - progress) / 0.28 : 1;
  const alpha = enterEase * exitAlpha;

  const caster = state.players.find((p) => p.id === domain.casterId);
  const accent =
    domain.weaponId === 'uno_deck'
      ? RAINBOW_HEX[Math.floor(state.time * 10) % RAINBOW_HEX.length]
      : caster?.color ?? '#38f6ff';
  const rim = caster?.rimColor ?? '#e0f2fe';

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Dramatic JJK ink-wash horizontal slash band
  const bandH = Math.min(176, height * 0.27);
  const cy = height * 0.44;
  ctx.save();
  ctx.translate(width * 0.5, cy);
  ctx.rotate(-0.04);

  const grad = ctx.createLinearGradient(-width * 0.6, 0, width * 0.6, 0);
  grad.addColorStop(0, 'rgba(3, 8, 16, 0.0)');
  grad.addColorStop(0.18, 'rgba(3, 8, 16, 0.92)');
  grad.addColorStop(0.82, 'rgba(3, 8, 16, 0.92)');
  grad.addColorStop(1, 'rgba(3, 8, 16, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(-width * 0.65, -bandH * 0.5, width * 1.3, bandH);

  // Radiant neon slash borders
  ctx.fillStyle = accent;
  ctx.fillRect(-width * 0.65, -bandH * 0.5, width * 1.3, 4);
  ctx.fillRect(-width * 0.65, bandH * 0.5 - 4, width * 1.3, 4);

  // Rotating calligraphic sigil behind title
  renderSigilRing(ctx, 0, 0, bandH * 0.78, accent, state.time * 2.5, 0.45);

  const isOverdrive =
    domain.weaponId === 'watergun_tritank' ||
    domain.weaponId === 'watergun_vortex' ||
    domain.weaponId === 'fantasy_scythe' ||
    domain.weaponId === 'fantasy_battleaxe';

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top label
  ctx.font = `700 ${Math.max(13, Math.round(height * 0.022))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = rim;
  ctx.fillText(
    domain.clashTimer > 0
      ? 'DOMAIN CLASH!'
      : isOverdrive
        ? 'SPIRIT OVERDRIVE'
        : 'DOMAIN EXPANSION',
    0,
    -bandH * 0.28
  );

  // Main Cinzel title
  const titleSize = Math.max(24, Math.min(48, Math.round(width * 0.036)));
  ctx.font = `800 ${titleSize}px "Cinzel", Georgia, serif`;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(domain.name, 0, 2);
  ctx.shadowBlur = 0;

  // Subtitle
  ctx.font = `500 ${Math.max(11, Math.round(height * 0.018))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
  ctx.fillText(domain.subtitle, 0, bandH * 0.3);

  ctx.restore();
  ctx.restore();
}
