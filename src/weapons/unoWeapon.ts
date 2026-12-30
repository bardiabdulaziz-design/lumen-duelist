import { UNO_COLOR_MAP } from '../constants';
import type {
  MeleeArc,
  PlayerState,
  Projectile,
  UnoColor,
  WeaponActionContext,
} from '../types';

export const UNO_CYCLE_COLORS = ['green', 'blue', 'red', 'yellow'] as const;
export type UnoCycleColor = (typeof UNO_CYCLE_COLORS)[number];

const RAINBOW_SWATCHES = ['#ff4f5e', '#ffd93d', '#38e878', '#38b6ff', '#d946ef'];

export function getUnoPalette(color: UnoColor, time = 0): { hex: string; glow: string; label: string } {
  if (color === 'rainbow') {
    const idx = Math.floor(time * 6) % RAINBOW_SWATCHES.length;
    const nextIdx = (idx + 2) % RAINBOW_SWATCHES.length;
    return {
      hex: RAINBOW_SWATCHES[idx],
      glow: RAINBOW_SWATCHES[nextIdx],
      label: 'Rainbow Reverse',
    };
  }
  const meta = UNO_COLOR_MAP[color];
  return { hex: meta.hex, glow: meta.glow, label: meta.label };
}

export function initUnoWeapon(player: PlayerState): void {
  player.status.unoDeckIndex = 0;
  player.status.unoColor = player.status.unoMode === 'rainbow' ? 'rainbow' : 'green';
}

export function cycleUnoCard(player: PlayerState): UnoColor {
  if (player.status.unoMode === 'rainbow') {
    player.status.unoColor = 'rainbow';
    return 'rainbow';
  }
  const nextIndex = (player.status.unoDeckIndex + 1) % UNO_CYCLE_COLORS.length;
  player.status.unoDeckIndex = nextIndex;
  const nextColor = UNO_CYCLE_COLORS[nextIndex];
  player.status.unoColor = nextColor;
  return nextColor;
}

export function handleUnoAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const isRainbow = player.status.unoMode === 'rainbow';
  const isBasic = player.status.unoMode === 'basic';
  const heldColor: UnoColor = isRainbow ? 'rainbow' : player.status.unoColor;
  const pal = getUnoPalette(heldColor, ctx.state.time);

  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);
  const spawnX = player.rig.handR.x + dirX * 14;
  const spawnY = player.rig.handR.y + dirY * 14;

  if (kind === 'attack') {
    player.attackCooldown = isRainbow ? 0.2 : isBasic ? 0.28 : 0.24;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'uno_deck',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: isRainbow ? 82 : 68,
      arcSpan: 1.65,
      damage: isRainbow ? 11 : isBasic ? 7 : 9,
      knockback: isRainbow ? 380 : 280,
      life: 0.14,
      maxLife: 0.14,
      color: pal.hex,
      glowColor: pal.glow,
      kind: isRainbow ? 'uno_rainbow_slash' : `uno_slash_${heldColor}`,
    });
    ctx.emitSound({ type: 'card_flip', pitch: isRainbow ? 1.25 : 1.05, volume: 0.55, x: player.x });
    ctx.spawnParticles(spawnX, spawnY, isRainbow ? 9 : 4, 'card', pal.hex, {
      vx: dirX * 180,
      vy: dirY * 180,
      size: 6,
      life: 0.28,
      maxLife: 0.28,
      additive: true,
    });
    return;
  }

  // Ability: Strictly aimed UNO Card Throw along aimAngle!
  player.abilityCooldown = isRainbow ? 0.42 : isBasic ? 0.62 : 0.52;
  const speed = isRainbow ? 1020 : isBasic ? 860 : 940;
  const damage = isRainbow ? 16 : isBasic ? 8 : heldColor === 'red' ? 14 : 10;

  ctx.spawnProjectile({
    ownerId: player.id,
    weaponId: 'uno_deck',
    kind: isRainbow ? 'uno_rainbow_card' : 'uno_card',
    x: spawnX,
    y: spawnY,
    vx: dirX * speed,
    vy: dirY * speed,
    radius: isRainbow ? 17 : 13,
    damage,
    knockback: 0, // Applied precisely per color effect on hit
    life: 1.6,
    maxLife: 1.6,
    color: pal.hex,
    glowColor: pal.glow,
    angle: player.aimAngle,
    spin: isRainbow ? 18 : 13,
    bouncesLeft: isRainbow ? 1 : 0,
    piercing: false,
    returnToOwner: false,
    returning: false,
    gravityScale: isRainbow ? 0.04 : 0.08,
    unoColor: heldColor,
    custom: {
      basic: isBasic,
    },
  });

  ctx.emitSound({
    type: 'card_flip',
    pitch: isRainbow ? 1.38 : 0.92 + player.status.unoDeckIndex * 0.08,
    volume: isRainbow ? 0.95 : 0.78,
    x: player.x,
  });

  ctx.spawnParticles(spawnX, spawnY, isRainbow ? 14 : 6, 'spark', pal.glow, {
    vx: dirX * 220,
    vy: dirY * 220,
    size: isRainbow ? 6 : 4,
    life: 0.25,
    maxLife: 0.25,
    additive: true,
  });

  // Cycle deck after throwing so held card visually always matches next throw
  if (!isRainbow) {
    cycleUnoCard(player);
  }
}

export function spawnUnoRedSparks(
  ctx: WeaponActionContext,
  x: number,
  y: number,
  ownerId: number,
  rainbow: boolean,
  isBasic: boolean
): void {
  const sparkSpeed = rainbow ? 520 : 450;
  const sparkDmg = rainbow ? 6 : isBasic ? 3 : 5;
  const baseAngle = Math.PI * 0.25;

  for (let i = 0; i < 4; i++) {
    const a = baseAngle + i * (Math.PI * 0.5);
    const col = rainbow ? RAINBOW_SWATCHES[i % RAINBOW_SWATCHES.length] : '#ff4f5e';
    const glow = rainbow ? RAINBOW_SWATCHES[(i + 2) % RAINBOW_SWATCHES.length] : '#ff9ca6';
    ctx.spawnProjectile({
      ownerId,
      weaponId: 'uno_deck',
      kind: 'uno_spark',
      x: x + Math.cos(a) * 14,
      y: y + Math.sin(a) * 14,
      vx: Math.cos(a) * sparkSpeed,
      vy: Math.sin(a) * sparkSpeed,
      radius: rainbow ? 9 : 7,
      damage: sparkDmg,
      knockback: rainbow ? 340 : 250,
      life: 0.44,
      maxLife: 0.44,
      color: col,
      glowColor: glow,
      angle: a,
      spin: 12,
      bouncesLeft: 1,
      piercing: false,
      returnToOwner: false,
      returning: false,
      gravityScale: 0.22,
      custom: { isUnoSpark: true },
    });
  }
}

export function applyUnoHitEffect(
  ctx: WeaponActionContext,
  proj: Projectile,
  victim: PlayerState,
  dirX: number,
  dirY: number
): void {
  if (proj.kind === 'uno_spark') {
    victim.status.burnTimer = Math.max(victim.status.burnTimer, 1.0);
    victim.status.burnOwnerId = proj.ownerId;
    ctx.spawnParticles(victim.x, victim.y, 7, 'ember', proj.color, {
      size: 5,
      additive: true,
    });
    return;
  }

  const color: UnoColor = proj.unoColor ?? 'red';
  const isRainbow = color === 'rainbow' || proj.kind === 'uno_rainbow_card';
  const isBasic = Boolean(proj.custom?.basic);
  const scale = isBasic ? 0.72 : 1.0;

  if (isRainbow) {
    // ALL 4 color effects simultaneously!
    victim.status.gluedTimer = Math.max(victim.status.gluedTimer, 2.2);
    victim.status.frozenTimer = Math.max(victim.status.frozenTimer, 0.9);
    victim.status.burnTimer = Math.max(victim.status.burnTimer, 2.5);
    victim.status.burnTickTimer = 0.45;
    victim.status.burnOwnerId = proj.ownerId;

    // Velocity Reverse Flip + extra +4 blast impulse
    victim.vx = -victim.vx * 1.15 - dirX * 320;
    victim.vy = -Math.abs(victim.vy) * 0.6 - 220;
    victim.status.reversedTimer = Math.max(victim.status.reversedTimer, 1.5);

    spawnUnoRedSparks(ctx, victim.x, victim.y, proj.ownerId, true, false);

    ctx.emitSound({ type: 'explosion', volume: 0.95, pitch: 1.12, x: victim.x });
    ctx.emitSound({ type: 'ice_freeze', volume: 0.75, pitch: 1.2, x: victim.x });
    ctx.addShake(15, 0.28);
    ctx.triggerHitstop(0.065);

    for (let i = 0; i < RAINBOW_SWATCHES.length; i++) {
      ctx.spawnParticles(victim.x, victim.y, 7, 'card', RAINBOW_SWATCHES[i], {
        size: 8,
        additive: true,
      });
    }
    ctx.spawnParticles(victim.x, victim.y, 1, 'ring', '#ffffff', {
      size: 92,
      life: 0.36,
      maxLife: 0.36,
      additive: true,
    });
    return;
  }

  switch (color) {
    case 'green': {
      // Glue: roots enemy
      victim.status.gluedTimer = Math.max(victim.status.gluedTimer, 2.2 * scale);
      victim.vx *= 0.25;
      ctx.spawnParticles(victim.x, victim.y + 12, 16, 'droplet', '#38e878', {
        size: 6,
        gravityScale: 0.65,
        additive: true,
      });
      ctx.spawnParticles(victim.x, victim.y, 1, 'ring', '#88ffb2', {
        size: 46,
        life: 0.28,
        maxLife: 0.28,
        additive: true,
      });
      ctx.emitSound({ type: 'water_splash', pitch: 0.7, volume: 0.72, x: victim.x });
      break;
    }
    case 'blue': {
      // Frost: freezes enemy + icy slide
      victim.status.frozenTimer = Math.max(victim.status.frozenTimer, 0.9 * scale);
      victim.vx += dirX * (isBasic ? 180 : 250);
      ctx.spawnParticles(victim.x, victim.y, 16, 'shard', '#38b6ff', {
        size: 7,
        additive: true,
      });
      ctx.spawnParticles(victim.x, victim.y, 1, 'ring', '#9ce0ff', {
        size: 52,
        life: 0.3,
        maxLife: 0.3,
        additive: true,
      });
      ctx.emitSound({ type: 'ice_freeze', volume: 0.85, x: victim.x });
      break;
    }
    case 'red': {
      // +4 Blast: heavy knockback + 4 radial sparks + burn
      victim.vx = dirX * (isBasic ? 420 : 560);
      victim.vy = Math.min(dirY * 400, -240) - 90;
      victim.status.burnTimer = Math.max(victim.status.burnTimer, 2.5 * scale);
      victim.status.burnTickTimer = 0.45;
      victim.status.burnOwnerId = proj.ownerId;
      spawnUnoRedSparks(ctx, victim.x, victim.y, proj.ownerId, false, isBasic);
      ctx.emitSound({ type: 'explosion', volume: 0.88, pitch: 1.05, x: victim.x });
      ctx.addShake(11, 0.2);
      ctx.triggerHitstop(0.045);
      ctx.spawnParticles(victim.x, victim.y, 18, 'ember', '#ff4f5e', {
        size: 6,
        additive: true,
      });
      ctx.spawnParticles(victim.x, victim.y, 1, 'ring', '#ff9ca6', {
        size: 68,
        life: 0.3,
        maxLife: 0.3,
        additive: true,
      });
      break;
    }
    case 'yellow': {
      // Reverse: flips enemy velocity + inverts steering
      victim.vx = -victim.vx * 1.15 - dirX * 260;
      victim.vy = -Math.abs(victim.vy) * 0.6 - 180;
      victim.status.reversedTimer = Math.max(victim.status.reversedTimer, 1.5 * scale);
      ctx.emitSound({ type: 'ring_chime', pitch: 1.35, volume: 0.78, x: victim.x });
      ctx.addShake(7, 0.14);
      ctx.spawnParticles(victim.x, victim.y, 14, 'spark', '#ffd93d', {
        size: 6,
        additive: true,
      });
      ctx.spawnParticles(victim.x, victim.y, 1, 'ring', '#fff099', {
        size: 56,
        life: 0.28,
        maxLife: 0.28,
        additive: true,
      });
      break;
    }
  }
}

export function applyUnoMeleeBonus(
  ctx: WeaponActionContext,
  arc: MeleeArc,
  victim: PlayerState
): void {
  if (arc.kind === 'uno_rainbow_slash') {
    victim.status.gluedTimer = Math.max(victim.status.gluedTimer, 0.45);
    victim.status.burnTimer = Math.max(victim.status.burnTimer, 1.0);
    victim.status.burnOwnerId = arc.ownerId;
    victim.status.reversedTimer = Math.max(victim.status.reversedTimer, 0.45);
    ctx.spawnParticles(victim.x, victim.y, 10, 'card', '#e879f9', { additive: true, size: 6 });
    return;
  }
  if (arc.kind.endsWith('_red')) {
    victim.status.burnTimer = Math.max(victim.status.burnTimer, 0.8);
    victim.status.burnOwnerId = arc.ownerId;
  } else if (arc.kind.endsWith('_blue')) {
    victim.status.frozenTimer = Math.max(victim.status.frozenTimer, 0.22);
  } else if (arc.kind.endsWith('_green')) {
    victim.status.gluedTimer = Math.max(victim.status.gluedTimer, 0.45);
  } else if (arc.kind.endsWith('_yellow')) {
    victim.status.reversedTimer = Math.max(victim.status.reversedTimer, 0.4);
  }
}

function drawRoundedCard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  r: number
): void {
  const hw = w * 0.5;
  const hh = h * 0.5;
  ctx.beginPath();
  ctx.moveTo(-hw + r, -hh);
  ctx.lineTo(hw - r, -hh);
  ctx.quadraticCurveTo(hw, -hh, hw, -hh + r);
  ctx.lineTo(hw, hh - r);
  ctx.quadraticCurveTo(hw, hh, hw - r, hh);
  ctx.lineTo(-hw + r, hh);
  ctx.quadraticCurveTo(-hw, hh, -hw, hh - r);
  ctx.lineTo(-hw, -hh + r);
  ctx.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  ctx.closePath();
}

export function renderUnoCardShape(
  ctx: CanvasRenderingContext2D,
  color: UnoColor,
  w: number,
  h: number,
  time: number,
  emissivePass: boolean
): void {
  const isRainbow = color === 'rainbow';
  const pal = getUnoPalette(color, time);

  if (emissivePass) {
    drawRoundedCard(ctx, w + 3, h + 3, 4);
    if (isRainbow) {
      const grad = ctx.createLinearGradient(-w * 0.6, -h * 0.6, w * 0.6, h * 0.6);
      grad.addColorStop(0, RAINBOW_SWATCHES[Math.floor(time * 5) % 5]);
      grad.addColorStop(0.5, RAINBOW_SWATCHES[(Math.floor(time * 5) + 2) % 5]);
      grad.addColorStop(1, RAINBOW_SWATCHES[(Math.floor(time * 5) + 4) % 5]);
      ctx.strokeStyle = grad;
    } else {
      ctx.strokeStyle = pal.hex;
    }
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = isRainbow ? 0.55 : 0.45;
    ctx.stroke();
    ctx.globalAlpha = 1;
    return;
  }

  // Outer white-cream card border
  drawRoundedCard(ctx, w, h, 3.2);
  ctx.fillStyle = isRainbow ? '#ffffff' : '#f4f8fb';
  ctx.fill();

  // Inner colored face
  drawRoundedCard(ctx, w - 3, h - 3, 2.2);
  if (isRainbow) {
    const grad = ctx.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.5);
    grad.addColorStop(0, '#ff4f5e');
    grad.addColorStop(0.28, '#ffd93d');
    grad.addColorStop(0.55, '#38e878');
    grad.addColorStop(0.8, '#38b6ff');
    grad.addColorStop(1, '#c026d3');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = pal.hex;
  }
  ctx.fill();

  // Classic slanted center oval
  ctx.save();
  ctx.rotate(-0.42);
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.34, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = isRainbow ? '#0d0b1a' : '#f9fcff';
  ctx.fill();
  ctx.restore();

  // Center symbol based on card color
  ctx.save();
  ctx.fillStyle = isRainbow ? '#ffffff' : pal.hex;
  ctx.strokeStyle = isRainbow ? pal.glow : pal.hex;
  ctx.lineWidth = Math.max(1.2, w * 0.1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (color === 'red') {
    // +4 symbol
    ctx.font = `800 ${Math.round(h * 0.36)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+4', 0, 0.5);
  } else if (color === 'yellow' || isRainbow) {
    // Double reverse arrows
    const s = w * 0.24;
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.35);
    ctx.lineTo(s * 0.75, -s * 0.35);
    ctx.lineTo(s * 0.2, -s * 0.9);
    ctx.moveTo(s, s * 0.35);
    ctx.lineTo(-s * 0.75, s * 0.35);
    ctx.lineTo(-s * 0.2, s * 0.9);
    ctx.stroke();
  } else if (color === 'green') {
    // Glue drop
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.2);
    ctx.quadraticCurveTo(w * 0.24, h * 0.08, 0, h * 0.2);
    ctx.quadraticCurveTo(-w * 0.24, h * 0.08, 0, -h * 0.2);
    ctx.fill();
  } else if (color === 'blue') {
    // Frost diamond crystal
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.22);
    ctx.lineTo(w * 0.2, 0);
    ctx.lineTo(0, h * 0.22);
    ctx.lineTo(-w * 0.2, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function renderUnoInHand(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  time: number,
  emissivePass: boolean
): void {
  const hand = player.rig.handR;
  const isRainbow = player.status.unoMode === 'rainbow';
  const activeColor: UnoColor = isRainbow ? 'rainbow' : player.status.unoColor;

  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(player.aimAngle + 0.3);

  // Back fanned deck cards
  if (!emissivePass) {
    const fanAngles = [-0.42, -0.22, -0.05];
    for (let i = 0; i < fanAngles.length; i++) {
      ctx.save();
      ctx.rotate(fanAngles[i]);
      ctx.translate(-3, -6 - i * 1.5);
      const col: UnoColor = isRainbow ? 'rainbow' : UNO_CYCLE_COLORS[(player.status.unoDeckIndex + i + 1) % 4];
      renderUnoCardShape(ctx, col, 12, 18, time + i * 0.2, false);
      ctx.restore();
    }
  }

  // Highlighted front active card
  const bob = Math.sin(time * 5 + player.id) * 1.4;
  ctx.save();
  ctx.translate(4, -5 + bob);
  ctx.rotate(0.18);
  renderUnoCardShape(ctx, activeColor, isRainbow ? 18 : 15, isRainbow ? 26 : 22, time, emissivePass);
  ctx.restore();

  ctx.restore();
}

export function renderUnoProjectile(
  ctx: CanvasRenderingContext2D,
  proj: Projectile,
  time: number,
  emissivePass: boolean
): void {
  if (proj.kind === 'uno_spark') {
    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(time * 16 + proj.angle);
    ctx.fillStyle = emissivePass ? proj.glowColor : proj.color;
    ctx.beginPath();
    ctx.moveTo(0, -proj.radius * 1.3);
    ctx.lineTo(proj.radius * 0.75, 0);
    ctx.lineTo(0, proj.radius * 1.3);
    ctx.lineTo(-proj.radius * 0.75, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  const color: UnoColor = proj.unoColor ?? (proj.kind === 'uno_rainbow_card' ? 'rainbow' : 'red');
  const isRainbow = color === 'rainbow';

  // Sleek motion ribbon trail
  if (proj.trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < proj.trail.length; i++) {
      const t = i / proj.trail.length;
      ctx.beginPath();
      ctx.moveTo(proj.trail[i - 1].x, proj.trail[i - 1].y);
      ctx.lineTo(proj.trail[i].x, proj.trail[i].y);
      if (isRainbow) {
        ctx.strokeStyle = RAINBOW_SWATCHES[(i + Math.floor(time * 12)) % RAINBOW_SWATCHES.length];
      } else {
        ctx.strokeStyle = emissivePass ? proj.glowColor : proj.color;
      }
      ctx.globalAlpha = t * (emissivePass ? 0.65 : 0.45);
      ctx.lineWidth = (isRainbow ? 14 : 9) * t;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.rotate(proj.angle);
  renderUnoCardShape(
    ctx,
    color,
    isRainbow ? 26 : 20,
    isRainbow ? 38 : 30,
    time,
    emissivePass
  );
  ctx.restore();
}

export function renderUnoMeleeArc(
  ctx: CanvasRenderingContext2D,
  arc: MeleeArc,
  time: number,
  emissivePass: boolean
): void {
  const ratio = Math.max(0, arc.life / arc.maxLife);
  const isRainbow = arc.kind === 'uno_rainbow_slash';
  ctx.save();
  ctx.translate(arc.x, arc.y);
  ctx.beginPath();
  ctx.arc(0, 0, arc.radius * (0.9 + (1 - ratio) * 0.14), arc.angle - arc.arcSpan * 0.5, arc.angle + arc.arcSpan * 0.5);
  if (isRainbow) {
    const grad = ctx.createRadialGradient(0, 0, arc.radius * 0.4, 0, 0, arc.radius * 1.1);
    grad.addColorStop(0, RAINBOW_SWATCHES[Math.floor(time * 10) % 5]);
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(1, RAINBOW_SWATCHES[(Math.floor(time * 10) + 3) % 5]);
    ctx.strokeStyle = grad;
  } else {
    ctx.strokeStyle = emissivePass ? arc.glowColor : arc.color;
  }
  ctx.globalAlpha = ratio * (emissivePass ? 0.92 : 0.85);
  ctx.lineWidth = (isRainbow ? 16 : 11) * ratio;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}
