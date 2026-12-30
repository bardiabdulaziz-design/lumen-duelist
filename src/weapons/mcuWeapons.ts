import { HAWKEYE_ARROWS, INFINITY_STONES, WORLD_HEIGHT, WORLD_WIDTH } from '../constants';
import type {
  HawkeyeArrowKind,
  InfinityStoneKind,
  PlayerState,
  Projectile,
  WeaponActionContext,
} from '../types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function isFriendlyTarget(
  state: WeaponActionContext['state'],
  ownerId: number,
  target: PlayerState
): boolean {
  if (target.id === ownerId) return true;
  if (state.settings.mode !== '2v2') return false;
  const owner = state.players.find((p) => p.id === ownerId);
  return Boolean(owner && owner.team === target.team);
}

export function handleCapShieldAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.28;
    player.status.shieldActive = true;
    player.custom = { ...(player.custom ?? {}), shieldHoldTimer: 0.34 };
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'cap_shield',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: player.status.shieldOut ? 56 : 74,
      arcSpan: 1.45,
      damage: player.status.shieldOut ? 7 : 12,
      knockback: player.status.shieldOut ? 260 : 420,
      life: 0.16,
      maxLife: 0.16,
      color: '#3b82f6',
      glowColor: '#93c5fd',
      kind: 'shield_bash',
    });
    ctx.emitSound({
      type: player.status.shieldOut ? 'swing' : 'shield_clang',
      volume: 0.72,
      pitch: player.status.shieldOut ? 1.15 : 1.0,
      x: player.x,
    });
    return;
  }

  // Ability: recall if already out, otherwise aimed ricochet throw
  if (player.status.shieldOut) {
    for (const proj of ctx.state.projectiles) {
      if (proj.ownerId === player.id && proj.kind === 'cap_shield_throw') {
        proj.returning = true;
      }
    }
    player.abilityCooldown = 0.25;
    return;
  }

  player.abilityCooldown = 0.45;
  player.status.shieldOut = true;
  ctx.spawnProjectile({
    ownerId: player.id,
    weaponId: 'cap_shield',
    kind: 'cap_shield_throw',
    x: player.x + dirX * 22,
    y: player.y - 6 + dirY * 22,
    vx: dirX * 980,
    vy: dirY * 980,
    radius: 17,
    damage: 14,
    knockback: 450,
    life: 2.3,
    maxLife: 2.3,
    color: '#ef4444',
    glowColor: '#93c5fd',
    angle: player.aimAngle,
    spin: 22,
    bouncesLeft: 3,
    piercing: false,
    returnToOwner: true,
    returning: false,
    gravityScale: 0.04,
  });
  ctx.emitSound({ type: 'throw', volume: 0.85, pitch: 1.08, x: player.x });
}

export function onCapShieldDamaged(
  victim: PlayerState,
  amount: number,
  attacker: PlayerState | null,
  ctx: WeaponActionContext
): number {
  const facingAttack =
    attacker !== null
      ? (attacker.x - victim.x) * victim.facing >= -16
      : true;
  const activeBlock =
    victim.status.shieldActive ||
    (!victim.status.shieldOut && facingAttack);

  if (!activeBlock || victim.status.shieldOut) {
    return amount;
  }
  ctx.emitSound({ type: 'shield_clang', volume: 0.8, pitch: 1.15, x: victim.x });
  ctx.spawnParticles(victim.x + victim.facing * 20, victim.y - 8, 9, 'spark', '#e0f2fe', {
    size: 5,
    additive: true,
  });
  return amount * 0.55; // 45% frontal block damage reduction
}

export function handleInfinityGauntletAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player, state } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    const stone = INFINITY_STONES[player.status.stoneIndex % INFINITY_STONES.length];
    player.attackCooldown = 0.34;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'infinity_gauntlet',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: 76,
      arcSpan: 1.55,
      damage: 15,
      knockback: 460,
      life: 0.18,
      maxLife: 0.18,
      color: stone.color,
      glowColor: stone.glowColor,
      kind: 'gauntlet_smash',
    });
    ctx.emitSound({ type: 'hit_heavy', volume: 0.65, pitch: 0.9, x: player.x });
    return;
  }

  // Ability: 6-Stone Cycle strictly along aimAngle
  const stoneIdx = player.status.stoneIndex % INFINITY_STONES.length;
  const stone = INFINITY_STONES[stoneIdx];
  const stoneKind: InfinityStoneKind = stone.kind;
  player.status.stoneIndex = (stoneIdx + 1) % INFINITY_STONES.length;
  player.abilityCooldown = 0.68;

  const spawnX = player.x + dirX * 22;
  const spawnY = player.y - 8 + dirY * 22;

  switch (stoneKind) {
    case 'power': {
      ctx.spawnProjectile({
        ownerId: player.id,
        weaponId: 'infinity_gauntlet',
        kind: 'stone_power_blast',
        x: spawnX,
        y: spawnY,
        vx: dirX * 860,
        vy: dirY * 860,
        radius: 22,
        damage: 17,
        knockback: 660,
        life: 0.95,
        maxLife: 0.95,
        color: stone.color,
        glowColor: stone.glowColor,
        angle: player.aimAngle,
        spin: 8,
        bouncesLeft: 0,
        piercing: true,
        returnToOwner: false,
        returning: false,
        gravityScale: 0,
        stoneKind: 'power',
      });
      ctx.addShake(11, 0.2);
      ctx.emitSound({ type: 'explosion', volume: 0.85, pitch: 0.78, x: player.x });
      break;
    }
    case 'space': {
      // Blink warp along aimAngle + vortex pull
      const oldX = player.x;
      const oldY = player.y;
      ctx.spawnParticles(oldX, oldY, 18, 'glow', stone.color, { size: 7, additive: true });
      ctx.spawnParticles(oldX, oldY, 1, 'ring', stone.glowColor, { size: 74, life: 0.32, maxLife: 0.32, additive: true });

      const warpDist = 230;
      player.x = clamp(player.x + dirX * warpDist, 70, WORLD_WIDTH - 70);
      player.y = clamp(player.y + dirY * warpDist, 70, WORLD_HEIGHT - 120);
      player.vx = dirX * 180;
      player.vy = dirY * 140;

      // Vortex pulls enemies toward arrival/departure center
      for (const enemy of ctx.findEnemies(player.id)) {
        const dx = oldX - enemy.x;
        const dy = oldY - enemy.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 240) {
          const pull = (1 - dist / 240) * 520;
          enemy.vx += (dx / dist) * pull;
          enemy.vy += (dy / dist) * pull - 120;
        }
      }
      ctx.spawnParticles(player.x, player.y, 18, 'spark', stone.glowColor, { size: 6, additive: true });
      ctx.emitSound({ type: 'portal', volume: 0.88, pitch: 1.25, x: player.x });
      break;
    }
    case 'reality': {
      // Converts nearby enemy projectiles into harmless bubbles!
      let converted = 0;
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const p = state.projectiles[i];
        if (!isFriendlyTarget(state, player.id, { id: p.ownerId, team: state.players.find((pl) => pl.id === p.ownerId)?.team ?? -1 } as PlayerState)) {
          if (Math.hypot(p.x - player.x, p.y - player.y) < 250) {
            ctx.spawnParticles(p.x, p.y, 7, 'bubble', '#ff96a8', { size: 8, additive: true });
            state.projectiles.splice(i, 1);
            converted++;
          }
        }
      }
      ctx.spawnProjectile({
        ownerId: player.id,
        weaponId: 'infinity_gauntlet',
        kind: 'stone_reality_wave',
        x: spawnX,
        y: spawnY,
        vx: dirX * 780,
        vy: dirY * 780,
        radius: 18,
        damage: 11 + converted * 2,
        knockback: 320,
        life: 0.85,
        maxLife: 0.85,
        color: stone.color,
        glowColor: stone.glowColor,
        angle: player.aimAngle,
        spin: 6,
        bouncesLeft: 1,
        piercing: false,
        returnToOwner: false,
        returning: false,
        gravityScale: 0,
        stoneKind: 'reality',
      });
      ctx.spawnParticles(player.x, player.y, 1, 'ring', stone.color, { size: 220, life: 0.35, maxLife: 0.35, additive: true });
      ctx.emitSound({ type: 'ring_chime', volume: 0.82, pitch: 0.72, x: player.x });
      break;
    }
    case 'soul': {
      ctx.spawnProjectile({
        ownerId: player.id,
        weaponId: 'infinity_gauntlet',
        kind: 'stone_soul_drain',
        x: spawnX,
        y: spawnY,
        vx: dirX * 880,
        vy: dirY * 880,
        radius: 15,
        damage: 12,
        knockback: 260,
        life: 1.0,
        maxLife: 1.0,
        color: stone.color,
        glowColor: stone.glowColor,
        angle: player.aimAngle,
        spin: 0,
        bouncesLeft: 0,
        piercing: false,
        returnToOwner: false,
        returning: false,
        gravityScale: 0,
        stoneKind: 'soul',
      });
      ctx.emitSound({ type: 'laser', volume: 0.7, pitch: 0.85, x: player.x });
      break;
    }
    case 'time': {
      // Slows nearby enemies + projectiles + shoots emerald wave along aimAngle
      for (const enemy of ctx.findEnemies(player.id)) {
        if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < 300) {
          enemy.status.slowedByTime = true;
          enemy.status.slowFactor = 0.45;
          enemy.custom = { ...(enemy.custom ?? {}), timeSlowTimer: 2.6 };
          ctx.spawnParticles(enemy.x, enemy.y, 10, 'glow', stone.color, { size: 6, additive: true });
        }
      }
      for (const p of state.projectiles) {
        if (p.ownerId !== player.id && Math.hypot(p.x - player.x, p.y - player.y) < 300) {
          p.vx *= 0.42;
          p.vy *= 0.42;
        }
      }
      ctx.spawnProjectile({
        ownerId: player.id,
        weaponId: 'infinity_gauntlet',
        kind: 'stone_time_orb',
        x: spawnX,
        y: spawnY,
        vx: dirX * 720,
        vy: dirY * 720,
        radius: 16,
        damage: 9,
        knockback: 220,
        life: 1.1,
        maxLife: 1.1,
        color: stone.color,
        glowColor: stone.glowColor,
        angle: player.aimAngle,
        spin: -10,
        bouncesLeft: 1,
        piercing: true,
        returnToOwner: false,
        returning: false,
        gravityScale: 0,
        stoneKind: 'time',
      });
      ctx.spawnParticles(player.x, player.y, 1, 'ring', stone.color, { size: 280, life: 0.45, maxLife: 0.45, additive: true });
      ctx.emitSound({ type: 'ring_chime', volume: 0.9, pitch: 1.4, x: player.x });
      break;
    }
    case 'mind': {
      // Piercing yellow beam + brief reverse
      ctx.spawnProjectile({
        ownerId: player.id,
        weaponId: 'infinity_gauntlet',
        kind: 'stone_mind_beam',
        x: spawnX,
        y: spawnY,
        vx: dirX * 1240,
        vy: dirY * 1240,
        radius: 12,
        damage: 13,
        knockback: 310,
        life: 0.72,
        maxLife: 0.72,
        color: stone.color,
        glowColor: stone.glowColor,
        angle: player.aimAngle,
        spin: 0,
        bouncesLeft: 0,
        piercing: true,
        returnToOwner: false,
        returning: false,
        gravityScale: 0,
        stoneKind: 'mind',
      });
      ctx.emitSound({ type: 'laser', volume: 0.86, pitch: 1.32, x: player.x });
      break;
    }
  }
}

export function handleStormbreakerAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.34;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'stormbreaker',
      x: player.x,
      y: player.y - 8,
      angle: player.aimAngle,
      radius: 88,
      arcSpan: 2.35,
      damage: 16,
      knockback: 500,
      life: 0.2,
      maxLife: 0.2,
      color: '#38bdf8',
      glowColor: '#e0f2fe',
      kind: 'storm_cleave',
    });
    ctx.emitSound({ type: 'thunder', volume: 0.55, pitch: 1.2, x: player.x });
    return;
  }

  if (player.status.axeOut) {
    for (const proj of ctx.state.projectiles) {
      if (proj.ownerId === player.id && proj.kind === 'stormbreaker_axe') {
        proj.returning = true;
      }
    }
    player.abilityCooldown = 0.25;
    return;
  }

  player.abilityCooldown = 0.65;
  player.status.axeOut = true;
  ctx.spawnProjectile({
    ownerId: player.id,
    weaponId: 'stormbreaker',
    kind: 'stormbreaker_axe',
    x: player.x + dirX * 26,
    y: player.y - 8 + dirY * 26,
    vx: dirX * 920,
    vy: dirY * 920,
    radius: 22,
    damage: 15,
    knockback: 520,
    life: 2.2,
    maxLife: 2.2,
    color: '#38f6ff',
    glowColor: '#ffffff',
    angle: player.aimAngle,
    spin: 18,
    bouncesLeft: 1,
    piercing: true,
    returnToOwner: true,
    returning: false,
    gravityScale: 0.02,
    custom: { strikeTimer: 0.14, heavy: true },
  });
  ctx.emitSound({ type: 'lightning', volume: 0.9, pitch: 0.95, x: player.x });
}

export function handleMjolnirAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.3;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'mjolnir',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: 74,
      arcSpan: 1.9,
      damage: 14,
      knockback: 460,
      life: 0.17,
      maxLife: 0.17,
      color: '#60a5fa',
      glowColor: '#fef08a',
      kind: 'mjolnir_slam',
    });
    ctx.emitSound({ type: 'lightning', volume: 0.55, pitch: 1.25, x: player.x });
    return;
  }

  // Ability: aimed Chain Lightning Bolt + diagonal comet lunge!
  player.abilityCooldown = 0.58;
  player.vx = dirX * 560;
  player.vy = dirY * 480 - 90;
  ctx.spawnProjectile({
    ownerId: player.id,
    weaponId: 'mjolnir',
    kind: 'mjolnir_bolt',
    x: player.x + dirX * 24,
    y: player.y - 8 + dirY * 24,
    vx: dirX * 1160,
    vy: dirY * 1160,
    radius: 12,
    damage: 13,
    knockback: 380,
    life: 0.85,
    maxLife: 0.85,
    color: '#60a5fa',
    glowColor: '#ffffff',
    angle: player.aimAngle,
    spin: 0,
    bouncesLeft: 1,
    piercing: false,
    returnToOwner: false,
    returning: false,
    gravityScale: 0,
  });
  ctx.spawnParticles(player.x, player.y, 12, 'lightning', '#93c5fd', { size: 7, additive: true });
  ctx.emitSound({ type: 'thunder', volume: 0.82, pitch: 1.1, x: player.x });
}

export function handleIronManAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.24;
    player.vx -= dirX * 85;
    player.vy -= dirY * 85;
    ctx.spawnProjectile({
      ownerId: player.id,
      weaponId: 'iron_man_repulsors',
      kind: 'repulsor_blast',
      x: player.rig.handR.x + dirX * 14,
      y: player.rig.handR.y + dirY * 14,
      vx: dirX * 1080,
      vy: dirY * 1080,
      radius: 10,
      damage: 10,
      knockback: 260,
      life: 0.9,
      maxLife: 0.9,
      color: '#38f6ff',
      glowColor: '#e0f2fe',
      angle: player.aimAngle,
      spin: 0,
      bouncesLeft: 0,
      piercing: false,
      returnToOwner: false,
      returning: false,
      gravityScale: 0,
    });
    ctx.emitSound({ type: 'laser', volume: 0.62, pitch: 1.35, x: player.x });
    return;
  }

  // Ability: charged Unibeam Laser strictly along aimAngle with recoil!
  player.abilityCooldown = 0.72;
  player.vx -= dirX * 240;
  player.vy -= dirY * 220;
  ctx.spawnProjectile({
    ownerId: player.id,
    weaponId: 'iron_man_repulsors',
    kind: 'unibeam_laser',
    x: player.x + dirX * 26,
    y: player.y - 10 + dirY * 26,
    vx: dirX * 1380,
    vy: dirY * 1380,
    radius: 18,
    damage: 19,
    knockback: 540,
    life: 0.58,
    maxLife: 0.58,
    color: '#ffd15c',
    glowColor: '#38f6ff',
    angle: player.aimAngle,
    spin: 0,
    bouncesLeft: 0,
    piercing: true,
    returnToOwner: false,
    returning: false,
    gravityScale: 0,
    custom: { heavy: true },
  });
  ctx.addShake(10, 0.2);
  ctx.spawnParticles(player.x + dirX * 24, player.y - 8 + dirY * 24, 16, 'spark', '#7ef9ff', { size: 6, additive: true });
  ctx.emitSound({ type: 'laser', volume: 0.95, pitch: 0.82, x: player.x });
}

export function handlePantherClawsAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player, state } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);
  const ancestral = state.activeDomain?.weaponId === 'panther_claws' && state.activeDomain.casterId === player.id;

  if (kind === 'attack') {
    player.attackCooldown = ancestral ? 0.14 : 0.19;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'panther_claws',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: ancestral ? 82 : 66,
      arcSpan: 1.5,
      damage: ancestral ? 11 : 9,
      knockback: 260,
      life: 0.13,
      maxLife: 0.13,
      color: '#a855f7',
      glowColor: '#f0abfc',
      kind: ancestral ? 'panther_ancestral_slash' : 'panther_slash',
    });
    if (ancestral) {
      // 360° violet kinetic pulse!
      ctx.spawnParticles(player.x, player.y, 1, 'ring', '#c084fc', {
        size: 118,
        life: 0.25,
        maxLife: 0.25,
        additive: true,
      });
      for (const e of ctx.findEnemies(player.id)) {
        if (Math.hypot(e.x - player.x, e.y - player.y) <= 118 + e.radius) {
          const d = Math.max(1, Math.hypot(e.x - player.x, e.y - player.y));
          ctx.dealDamage(e, 5, ((e.x - player.x) / d) * 280, -140, player.id, 'ancestral_pulse');
        }
      }
    }
    ctx.emitSound({ type: 'swing', volume: 0.65, pitch: 1.45, x: player.x });
    return;
  }

  // Ability: aimed Pounce Lunge + detonates stored purple kinetic charge!
  player.abilityCooldown = ancestral ? 0.34 : 0.56;
  player.vx = dirX * 860;
  player.vy = dirY * 700 - 110;
  const charge = player.status.kineticCharge;
  player.status.kineticCharge = 0;

  if (charge > 1) {
    const burstRadius = 90 + charge * 1.4;
    const bonusDmg = Math.round(charge * 0.55);
    ctx.spawnParticles(player.x, player.y, 24, 'spark', '#c084fc', { size: 7, additive: true });
    ctx.spawnParticles(player.x, player.y, 1, 'ring', '#e879f9', {
      size: burstRadius,
      life: 0.34,
      maxLife: 0.34,
      additive: true,
    });
    for (const enemy of ctx.findEnemies(player.id)) {
      const dist = Math.hypot(enemy.x - player.x, enemy.y - player.y);
      if (dist <= burstRadius + enemy.radius) {
        const d = Math.max(1, dist);
        ctx.dealDamage(
          enemy,
          bonusDmg,
          ((enemy.x - player.x) / d) * (380 + charge * 3.5),
          -260 - charge * 1.8,
          player.id,
          'kinetic_burst'
        );
      }
    }
    ctx.addShake(8 + charge * 0.1, 0.22);
    ctx.emitSound({ type: 'explosion', volume: 0.88, pitch: 1.15, x: player.x });
  } else {
    ctx.emitSound({ type: 'jump', volume: 0.75, pitch: 1.35, x: player.x });
  }

  ctx.spawnMeleeArc({
    ownerId: player.id,
    weaponId: 'panther_claws',
    x: player.x + dirX * 20,
    y: player.y + dirY * 14,
    angle: player.aimAngle,
    radius: 78,
    arcSpan: 1.8,
    damage: 11 + Math.round(charge * 0.12),
    knockback: 380,
    life: 0.18,
    maxLife: 0.18,
    color: '#c084fc',
    glowColor: '#ffffff',
    kind: 'panther_pounce',
  });
}

export function onPantherDamaged(
  victim: PlayerState,
  amount: number,
  ctx: WeaponActionContext
): number {
  const absorbed = amount * 0.3;
  victim.status.kineticCharge = Math.min(100, victim.status.kineticCharge + absorbed * 1.5);
  ctx.spawnParticles(victim.x, victim.y, 6, 'spark', '#c084fc', { size: 4, additive: true });
  return amount - absorbed; // absorbs 30% damage into kineticCharge
}

export function handleHawkeyeBowAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.24;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'hawkeye_bow',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: 62,
      arcSpan: 1.4,
      damage: 8,
      knockback: 290,
      life: 0.14,
      maxLife: 0.14,
      color: '#c084fc',
      glowColor: '#e9d5ff',
      kind: 'bow_bash',
    });
    ctx.emitSound({ type: 'swing', volume: 0.6, pitch: 1.25, x: player.x });
    return;
  }

  // Ability: Trick Arrow Cycle strictly along aimAngle
  const arrowIdx = player.status.arrowIndex % HAWKEYE_ARROWS.length;
  const arrow = HAWKEYE_ARROWS[arrowIdx];
  const arrowKind: HawkeyeArrowKind = arrow.kind;
  player.status.arrowIndex = (arrowIdx + 1) % HAWKEYE_ARROWS.length;
  player.abilityCooldown = 0.5;

  const spawnX = player.x + dirX * 22;
  const spawnY = player.y - 8 + dirY * 22;

  if (arrowKind === 'fan') {
    for (const offset of [-0.14, 0, 0.14]) {
      const a = player.aimAngle + offset;
      ctx.spawnProjectile({
        ownerId: player.id,
        weaponId: 'hawkeye_bow',
        kind: 'hawkeye_arrow',
        x: spawnX,
        y: spawnY,
        vx: Math.cos(a) * 1140,
        vy: Math.sin(a) * 1140,
        radius: 8,
        damage: 8,
        knockback: 230,
        life: 1.25,
        maxLife: 1.25,
        color: arrow.color,
        glowColor: arrow.glowColor,
        angle: a,
        spin: 0,
        bouncesLeft: 0,
        piercing: false,
        returnToOwner: false,
        returning: false,
        gravityScale: 0.12,
        arrowKind: 'fan',
      });
    }
  } else {
    ctx.spawnProjectile({
      ownerId: player.id,
      weaponId: 'hawkeye_bow',
      kind: 'hawkeye_arrow',
      x: spawnX,
      y: spawnY,
      vx: dirX * (arrowKind === 'grapple' ? 1240 : 1120),
      vy: dirY * (arrowKind === 'grapple' ? 1240 : 1120),
      radius: arrowKind === 'explosive' ? 11 : 9,
      damage: arrowKind === 'explosive' ? 12 : arrowKind === 'sonic' ? 10 : 8,
      knockback: arrowKind === 'sonic' ? 420 : 280,
      life: 1.35,
      maxLife: 1.35,
      color: arrow.color,
      glowColor: arrow.glowColor,
      angle: player.aimAngle,
      spin: 0,
      bouncesLeft: 0,
      piercing: false,
      returnToOwner: false,
      returning: false,
      gravityScale: arrowKind === 'grapple' ? 0.04 : 0.14,
      arrowKind,
    });
  }
  ctx.emitSound({ type: 'bow_release', volume: 0.85, pitch: 1.0 + arrowIdx * 0.08, x: player.x });
}

export function handleTenRingsAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;

  if (kind === 'attack') {
    player.attackCooldown = 0.27;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'ten_rings',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: 108,
      arcSpan: 1.85,
      damage: 13,
      knockback: 380,
      life: 0.18,
      maxLife: 0.18,
      color: '#ffd15c',
      glowColor: '#38f6ff',
      kind: 'ring_whip',
    });
    ctx.emitSound({ type: 'ring_chime', volume: 0.72, pitch: 1.05, x: player.x });
    return;
  }

  // Ability: aimed 5-Ring Ricochet Barrage strictly centered on aimAngle
  player.abilityCooldown = 0.62;
  const spreads = [-0.18, -0.09, 0, 0.09, 0.18];
  for (let i = 0; i < spreads.length; i++) {
    const a = player.aimAngle + spreads[i];
    const spd = 900 + (2 - Math.abs(i - 2)) * 65;
    ctx.spawnProjectile({
      ownerId: player.id,
      weaponId: 'ten_rings',
      kind: 'ten_ring_shot',
      x: player.x + Math.cos(a) * 20,
      y: player.y - 6 + Math.sin(a) * 20,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      radius: 11,
      damage: 7,
      knockback: 240,
      life: 1.35,
      maxLife: 1.35,
      color: i % 2 === 0 ? '#ffd15c' : '#38f6ff',
      glowColor: '#fff3b0',
      angle: a,
      spin: 18,
      bouncesLeft: 2,
      piercing: false,
      returnToOwner: false,
      returning: false,
      gravityScale: 0.02,
    });
  }
  ctx.emitSound({ type: 'ring_chime', volume: 0.9, pitch: 1.28, x: player.x });
}

export function handleSlingRingAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player, state } = ctx;
  const mirrorActive = state.activeDomain?.weaponId === 'sling_ring' && state.activeDomain.casterId === player.id;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.28;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'sling_ring',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: 90,
      arcSpan: 2.0,
      damage: 12,
      knockback: 350,
      life: 0.17,
      maxLife: 0.17,
      color: '#ff922b',
      glowColor: '#ffe066',
      kind: 'eldritch_whip',
    });
    ctx.emitSound({ type: 'portal', volume: 0.55, pitch: 1.4, x: player.x });
    return;
  }

  // Ability: spawn Twin Linked Portals along aimAngle (removes player's previous pair)
  player.abilityCooldown = mirrorActive ? 0.55 : 1.05;
  state.props = state.props.filter(
    (p) => !(p.kind === 'portal' && p.ownerId === player.id && !p.data?.domainProp)
  );

  const ax = clamp(player.x + dirX * 92, 95, WORLD_WIDTH - 95);
  const ay = clamp(player.y - 12 + dirY * 92, 95, WORLD_HEIGHT - 120);
  const bx = clamp(player.x + dirX * 420, 95, WORLD_WIDTH - 95);
  const by = clamp(player.y - 12 + dirY * 420, 95, WORLD_HEIGHT - 120);

  const idA = `p_portal_${player.id}_a_${Math.floor(state.time * 1000)}`;
  const idB = `p_portal_${player.id}_b_${Math.floor(state.time * 1000)}`;

  ctx.spawnProp({
    id: idA,
    kind: 'portal',
    x: ax,
    y: ay,
    w: 44,
    h: 72,
    vx: 0,
    vy: 0,
    angle: player.aimAngle,
    radius: 34,
    active: true,
    timer: 8.5,
    maxTimer: 8.5,
    ownerId: player.id,
    linkId: idB,
    color: '#ff922b',
    glowColor: '#ffd43b',
  });

  ctx.spawnProp({
    id: idB,
    kind: 'portal',
    x: bx,
    y: by,
    w: 44,
    h: 72,
    vx: 0,
    vy: 0,
    angle: player.aimAngle + Math.PI,
    radius: 34,
    active: true,
    timer: 8.5,
    maxTimer: 8.5,
    ownerId: player.id,
    linkId: idA,
    color: '#ff6b35',
    glowColor: '#ffe066',
  });

  ctx.spawnParticles(ax, ay, 14, 'spark', '#ffb703', { size: 5, additive: true });
  ctx.spawnParticles(bx, by, 14, 'spark', '#ffb703', { size: 5, additive: true });
  ctx.emitSound({ type: 'portal', volume: 0.9, pitch: 1.0, x: player.x });
}

export function handleVibraniumSpearAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.27;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'vibranium_spear',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: 114,
      arcSpan: 0.78,
      damage: 14,
      knockback: 420,
      life: 0.16,
      maxLife: 0.16,
      color: '#38f6ff',
      glowColor: '#e0f2fe',
      kind: 'spear_thrust',
    });
    ctx.emitSound({ type: 'swing', volume: 0.72, pitch: 1.18, x: player.x });
    return;
  }

  // Ability: aimed piercing Sonic Spear Lance strictly along aimAngle
  player.abilityCooldown = 0.54;
  ctx.spawnProjectile({
    ownerId: player.id,
    weaponId: 'vibranium_spear',
    kind: 'sonic_spear_lance',
    x: player.x + dirX * 28,
    y: player.y - 6 + dirY * 28,
    vx: dirX * 1160,
    vy: dirY * 1160,
    radius: 12,
    damage: 15,
    knockback: 460,
    life: 0.95,
    maxLife: 0.95,
    color: '#38bdf8',
    glowColor: '#a5f3fc',
    angle: player.aimAngle,
    spin: 0,
    bouncesLeft: 0,
    piercing: true,
    returnToOwner: false,
    returning: false,
    gravityScale: 0.03,
  });
  ctx.emitSound({ type: 'laser', volume: 0.78, pitch: 1.45, x: player.x });
}

export function updateMcuPassives(
  player: PlayerState,
  ctx: WeaponActionContext,
  dt: number
): void {
  // Decay Cap shieldActive stance
  if (player.weaponId === 'cap_shield' && player.custom?.shieldHoldTimer !== undefined) {
    const t = Number(player.custom.shieldHoldTimer) - dt;
    player.custom.shieldHoldTimer = Math.max(0, t);
    player.status.shieldActive = t > 0;
  }

  // Iron Man boot-thruster visual flames (Physics.ts owns flightFuel 0..1 & upward thrust)
  if (player.weaponId === 'iron_man_repulsors') {
    const infiniteFuel =
      ctx.state.activeDomain?.weaponId === 'iron_man_repulsors' &&
      ctx.state.activeDomain.casterId === player.id;
    const wantFly = !player.grounded && (player.input.moveY < -0.45 || player.input.jumpHeld);
    if (wantFly && (player.status.flightFuel > 0 || infiniteFuel) && Math.random() < 0.45) {
      ctx.spawnParticles(player.x + 6, player.y + 30, 1, 'ember', '#ffd15c', {
        vx: (Math.random() - 0.5) * 36,
        vy: 170 + Math.random() * 70,
        size: 3.8,
        life: 0.16,
        maxLife: 0.16,
        additive: true,
      });
    }
  }

  // Ten Rings orbiting angles
  if (player.weaponId === 'ten_rings') {
    if (player.status.ringAngles.length !== 10) {
      player.status.ringAngles = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);
    }
    for (let i = 0; i < 10; i++) {
      player.status.ringAngles[i] += dt * (2.6 + (i % 2) * 0.65);
    }
  }
}

export function handleHawkeyeArrowImpact(
  ctx: WeaponActionContext,
  proj: Projectile,
  owner: PlayerState | undefined,
  hitX: number,
  hitY: number
): void {
  const arrowKind = proj.arrowKind;
  if (arrowKind === 'explosive') {
    ctx.spawnParticles(hitX, hitY, 22, 'ember', '#ff6b35', { size: 7, additive: true });
    ctx.spawnParticles(hitX, hitY, 1, 'ring', '#ffba92', { size: 105, life: 0.34, maxLife: 0.34, additive: true });
    ctx.addShake(11, 0.2);
    ctx.emitSound({ type: 'explosion', volume: 0.9, pitch: 1.0, x: hitX });
    for (const enemy of ctx.findEnemies(proj.ownerId)) {
      const dist = Math.hypot(enemy.x - hitX, enemy.y - hitY);
      if (dist <= 105 + enemy.radius) {
        const d = Math.max(1, dist);
        ctx.dealDamage(enemy, 14, ((enemy.x - hitX) / d) * 480, -300, proj.ownerId, 'explosive_arrow');
      }
    }
  } else if (arrowKind === 'grapple' && owner && owner.alive) {
    owner.status.grappleTarget = { x: hitX, y: hitY };
    owner.status.grappleTimer = 0.28;
    ctx.spawnParticles(hitX, hitY, 10, 'spark', '#4de8ff', { size: 5, additive: true });
    ctx.emitSound({ type: 'ring_chime', volume: 0.72, pitch: 1.5, x: hitX });
  } else if (arrowKind === 'sonic') {
    // Clears enemy projectiles within 175px and pushes foes
    for (let i = ctx.state.projectiles.length - 1; i >= 0; i--) {
      const other = ctx.state.projectiles[i];
      if (other.id !== proj.id && other.ownerId !== proj.ownerId) {
        if (Math.hypot(other.x - hitX, other.y - hitY) <= 175) {
          ctx.spawnParticles(other.x, other.y, 4, 'spark', '#e9d5ff', { size: 4, additive: true });
          ctx.state.projectiles.splice(i, 1);
        }
      }
    }
    for (const enemy of ctx.findEnemies(proj.ownerId)) {
      const dist = Math.hypot(enemy.x - hitX, enemy.y - hitY);
      if (dist <= 175 + enemy.radius) {
        const d = Math.max(1, dist);
        ctx.dealDamage(enemy, 6, ((enemy.x - hitX) / d) * 460, -240, proj.ownerId, 'sonic_arrow');
      }
    }
    ctx.spawnParticles(hitX, hitY, 1, 'ring', '#c084fc', { size: 175, life: 0.35, maxLife: 0.35, additive: true });
    ctx.emitSound({ type: 'ring_chime', volume: 0.85, pitch: 1.65, x: hitX });
  }
}

export function handleMjolnirChainJump(
  ctx: WeaponActionContext,
  proj: Projectile,
  firstVictim: PlayerState
): void {
  let second: PlayerState | null = null;
  let bestDist = 290;
  for (const enemy of ctx.findEnemies(proj.ownerId)) {
    if (enemy.id === firstVictim.id) continue;
    const d = Math.hypot(enemy.x - firstVictim.x, enemy.y - firstVictim.y);
    if (d < bestDist) {
      bestDist = d;
      second = enemy;
    }
  }
  if (!second) return;

  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const lx = firstVictim.x + (second.x - firstVictim.x) * t;
    const ly = firstVictim.y + (second.y - firstVictim.y) * t + (Math.random() - 0.5) * 16;
    ctx.spawnParticles(lx, ly, 2, 'lightning', '#fef08a', { size: 6, life: 0.22, maxLife: 0.22, additive: true });
  }
  const dx = second.x - firstVictim.x;
  const dy = second.y - firstVictim.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  ctx.dealDamage(second, 8, (dx / d) * 280, -180, proj.ownerId, 'chain_lightning');
  ctx.emitSound({ type: 'lightning', volume: 0.78, pitch: 1.35, x: second.x });
}
