import { LANTERN_CONSTRUCTS, WORLD_HEIGHT, WORLD_WIDTH } from '../constants';
import type {
  LanternConstructKind,
  PlayerState,
  Projectile,
  WeaponActionContext,
} from '../types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function handleAquamanTridentAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.28;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'aquaman_trident',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: 102,
      arcSpan: 1.05,
      damage: 13,
      knockback: 420,
      life: 0.17,
      maxLife: 0.17,
      color: '#06b6d4',
      glowColor: '#a5f3fc',
      kind: 'trident_impale',
    });
    ctx.spawnParticles(player.x + dirX * 52, player.y + dirY * 52, 8, 'droplet', '#38f6ff', {
      size: 5,
      additive: true,
    });
    ctx.emitSound({ type: 'water_splash', volume: 0.72, pitch: 1.12, x: player.x });
    return;
  }

  // Ability: aimed Pressurized Hydro Wave pushing enemies strongly toward hazards!
  player.abilityCooldown = 0.62;
  ctx.spawnProjectile({
    ownerId: player.id,
    weaponId: 'aquaman_trident',
    kind: 'hydro_wave',
    x: player.x + dirX * 26,
    y: player.y - 6 + dirY * 26,
    vx: dirX * 820,
    vy: dirY * 820,
    radius: 26,
    damage: 13,
    knockback: 660,
    life: 1.1,
    maxLife: 1.1,
    color: '#0ea5e9',
    glowColor: '#7dd3fc',
    angle: player.aimAngle,
    spin: 0,
    bouncesLeft: 0,
    piercing: true,
    returnToOwner: false,
    returning: false,
    gravityScale: 0.04,
    custom: { heavy: true },
  });
  ctx.spawnParticles(player.x + dirX * 24, player.y + dirY * 24, 14, 'droplet', '#67e8f9', {
    vx: dirX * 260,
    vy: dirY * 260,
    size: 6,
    additive: true,
  });
  ctx.emitSound({ type: 'water_spray', volume: 0.9, pitch: 0.85, x: player.x });
}

export function handleGreenLanternAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.28;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'green_lantern_ring',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: 82,
      arcSpan: 1.7,
      damage: 13,
      knockback: 400,
      life: 0.16,
      maxLife: 0.16,
      color: '#22f08a',
      glowColor: '#b3ffe0',
      kind: 'lantern_slash',
    });
    ctx.emitSound({ type: 'construct', volume: 0.62, pitch: 1.25, x: player.x });
    return;
  }

  // Ability: Construct Cycle ('fist' | 'platform' | 'beam') strictly along aimAngle
  const idx = player.status.constructIndex % LANTERN_CONSTRUCTS.length;
  const construct = LANTERN_CONSTRUCTS[idx];
  const constructKind: LanternConstructKind = construct.kind;
  player.status.constructIndex = (idx + 1) % LANTERN_CONSTRUCTS.length;
  player.abilityCooldown = 0.62;

  const spawnX = player.x + dirX * 28;
  const spawnY = player.y - 6 + dirY * 28;

  if (constructKind === 'fist') {
    ctx.spawnProjectile({
      ownerId: player.id,
      weaponId: 'green_lantern_ring',
      kind: 'lantern_fist',
      x: spawnX,
      y: spawnY,
      vx: dirX * 880,
      vy: dirY * 880,
      radius: 26,
      damage: 16,
      knockback: 690,
      life: 0.88,
      maxLife: 0.88,
      color: construct.color,
      glowColor: construct.glowColor,
      angle: player.aimAngle,
      spin: 0,
      bouncesLeft: 0,
      piercing: false,
      returnToOwner: false,
      returning: false,
      gravityScale: 0,
      custom: { heavy: true },
    });
    ctx.emitSound({ type: 'construct', volume: 0.9, pitch: 0.92, x: player.x });
    ctx.addShake(8, 0.16);
  } else if (constructKind === 'platform') {
    const px = clamp(player.x + dirX * 210, 120, WORLD_WIDTH - 120);
    const py = clamp(player.y + dirY * 210, 110, WORLD_HEIGHT - 130);
    ctx.spawnPlatform({
      id: `lantern_plat_${player.id}_${Math.floor(ctx.state.time * 1000)}`,
      x: px - 72,
      y: py - 10,
      w: 144,
      h: 20,
      kind: 'construct',
      angle: 0,
      vx: 0,
      vy: 0,
      active: true,
      color: '#10b981',
      rimColor: '#99ffd0',
      ownerId: player.id,
      ttl: 7.5,
      maxTtl: 7.5,
    });
    ctx.spawnParticles(px, py, 16, 'shard', '#38f5a8', { size: 6, additive: true });
    ctx.emitSound({ type: 'construct', volume: 0.85, pitch: 1.15, x: px });
  } else {
    // 'beam'
    ctx.spawnProjectile({
      ownerId: player.id,
      weaponId: 'green_lantern_ring',
      kind: 'lantern_beam',
      x: spawnX,
      y: spawnY,
      vx: dirX * 1340,
      vy: dirY * 1340,
      radius: 14,
      damage: 14,
      knockback: 440,
      life: 0.65,
      maxLife: 0.65,
      color: construct.color,
      glowColor: '#d1fae5',
      angle: player.aimAngle,
      spin: 0,
      bouncesLeft: 0,
      piercing: true,
      returnToOwner: false,
      returning: false,
      gravityScale: 0,
    });
    ctx.emitSound({ type: 'laser', volume: 0.84, pitch: 1.1, x: player.x });
  }
}

export function handleHawkmanMaceAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.31;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'hawkman_mace',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: 78,
      arcSpan: 2.0,
      damage: 15,
      knockback: 480,
      life: 0.18,
      maxLife: 0.18,
      color: '#f59e0b',
      glowColor: '#fef08a',
      kind: 'mace_smash',
    });
    ctx.emitSound({ type: 'hit_heavy', volume: 0.65, pitch: 1.05, x: player.x });
    return;
  }

  // Ability: aimed Meteor Wing Dive shockwave!
  player.abilityCooldown = 0.72;
  player.vx = dirX * 820;
  player.vy = dirY * 820;
  player.custom = { ...(player.custom ?? {}), meteorDiveTimer: 0.55 };
  ctx.spawnParticles(player.x, player.y, 16, 'ember', '#ffd15c', { size: 6, additive: true });
  ctx.emitSound({ type: 'throw', volume: 0.86, pitch: 0.8, x: player.x });
}

export function handleWatergunTriTankAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player, state } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);
  const monsoon =
    state.activeDomain?.weaponId === 'watergun_tritank' &&
    state.activeDomain.casterId === player.id;

  if (kind === 'attack') {
    player.attackCooldown = monsoon ? 0.065 : 0.09;
    // Noticeable recoil push (aim downward = jet upward!)
    player.vx -= dirX * (monsoon ? 54 : 44);
    player.vy -= dirY * (monsoon ? 62 : 50);
    const jitter = (Math.random() - 0.5) * 0.07;
    const a = player.aimAngle + jitter;
    ctx.spawnProjectile({
      ownerId: player.id,
      weaponId: 'watergun_tritank',
      kind: 'water_orb',
      x: player.rig.handR.x + dirX * 18,
      y: player.rig.handR.y + dirY * 18,
      vx: Math.cos(a) * (monsoon ? 1020 : 900),
      vy: Math.sin(a) * (monsoon ? 1020 : 900),
      radius: monsoon ? 10 : 8,
      damage: monsoon ? 5 : 4,
      knockback: 185,
      life: 0.85,
      maxLife: 0.85,
      color: '#38bdf8',
      glowColor: '#bae6fd',
      angle: a,
      spin: 0,
      bouncesLeft: 1,
      piercing: false,
      returnToOwner: false,
      returning: false,
      gravityScale: 0.28,
    });
    if (Math.random() < 0.45) {
      ctx.emitSound({ type: 'water_spray', volume: 0.45, pitch: 1.0 + Math.random() * 0.25, x: player.x });
    }
    return;
  }

  // Ability: Tri-Tank Super Jet Burst!
  player.abilityCooldown = monsoon ? 0.36 : 0.52;
  player.vx -= dirX * 220;
  player.vy -= dirY * 240;
  for (let i = -2; i <= 2; i++) {
    const a = player.aimAngle + i * 0.075;
    ctx.spawnProjectile({
      ownerId: player.id,
      weaponId: 'watergun_tritank',
      kind: 'water_orb',
      x: player.rig.handR.x + Math.cos(a) * 18,
      y: player.rig.handR.y + Math.sin(a) * 18,
      vx: Math.cos(a) * 1040,
      vy: Math.sin(a) * 1040,
      radius: 11,
      damage: 6,
      knockback: 260,
      life: 0.92,
      maxLife: 0.92,
      color: '#0284c7',
      glowColor: '#7dd3fc',
      angle: a,
      spin: 0,
      bouncesLeft: 1,
      piercing: false,
      returnToOwner: false,
      returning: false,
      gravityScale: 0.2,
    });
  }
  ctx.emitSound({ type: 'water_splash', volume: 0.9, pitch: 0.95, x: player.x });
}

export function handleWatergunVortexAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);

  if (kind === 'attack') {
    player.attackCooldown = 0.24;
    player.status.vortexRecoil = 0.14;
    ctx.spawnProjectile({
      ownerId: player.id,
      weaponId: 'watergun_vortex',
      kind: 'water_orb',
      x: player.rig.handR.x + dirX * 18,
      y: player.rig.handR.y + dirY * 18,
      vx: dirX * 920,
      vy: dirY * 920,
      radius: 10,
      damage: 7,
      knockback: 250,
      life: 0.9,
      maxLife: 0.9,
      color: '#2dd4bf',
      glowColor: '#99f6e4',
      angle: player.aimAngle,
      spin: 0,
      bouncesLeft: 1,
      piercing: false,
      returnToOwner: false,
      returning: false,
      gravityScale: 0.12,
    });
    ctx.emitSound({ type: 'water_spray', volume: 0.65, pitch: 1.25, x: player.x });
    return;
  }

  // Ability: aimed Capture Bubble Bomb trapping hit enemies (bubbledTimer = 1.8)
  player.abilityCooldown = 0.68;
  player.status.vortexRecoil = 0.24;
  player.vx -= dirX * 120;
  player.vy -= dirY * 120;
  ctx.spawnProjectile({
    ownerId: player.id,
    weaponId: 'watergun_vortex',
    kind: 'capture_bubble_bomb',
    x: player.rig.handR.x + dirX * 20,
    y: player.rig.handR.y + dirY * 20,
    vx: dirX * 720,
    vy: dirY * 720,
    radius: 20,
    damage: 10,
    knockback: 180,
    life: 1.5,
    maxLife: 1.5,
    color: '#67e8f9',
    glowColor: '#e0f2fe',
    angle: player.aimAngle,
    spin: 3,
    bouncesLeft: 2,
    piercing: false,
    returnToOwner: false,
    returning: false,
    gravityScale: -0.04,
  });
  ctx.emitSound({ type: 'water_splash', volume: 0.85, pitch: 1.38, x: player.x });
}

export function trapEnemyInBubble(
  ctx: WeaponActionContext,
  victim: PlayerState,
  duration = 1.8
): void {
  victim.status.bubbledTimer = Math.max(victim.status.bubbledTimer, duration);
  victim.vy = -170;
  ctx.spawnProp({
    kind: 'bubble_orb',
    x: victim.x,
    y: victim.y - 4,
    w: 68,
    h: 68,
    vx: 0,
    vy: -65,
    angle: 0,
    radius: 36,
    active: true,
    timer: duration,
    maxTimer: duration,
    targetId: victim.id,
    color: '#67e8f9',
    glowColor: '#e0f2fe',
  });
  ctx.spawnParticles(victim.x, victim.y, 12, 'bubble', '#99f6e4', { size: 8, additive: true });
  ctx.emitSound({ type: 'water_splash', volume: 0.82, pitch: 1.55, x: victim.x });
}

export function handleFantasyScytheAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player, state } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);
  const absZero =
    state.activeDomain?.weaponId === 'fantasy_scythe' &&
    state.activeDomain.casterId === player.id;

  if (kind === 'attack') {
    player.attackCooldown = absZero ? 0.24 : 0.3;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'fantasy_scythe',
      x: player.x,
      y: player.y - 6,
      angle: player.aimAngle,
      radius: absZero ? 110 : 96,
      arcSpan: 2.25,
      damage: absZero ? 16 : 14,
      knockback: 390,
      life: 0.19,
      maxLife: 0.19,
      color: '#38bdf8',
      glowColor: '#e0f2fe',
      kind: 'frost_cleave',
    });
    ctx.emitSound({ type: 'ice_freeze', volume: 0.6, pitch: 1.35, x: player.x });
    return;
  }

  // Ability: aimed Chain-Hook Yank (reels enemy back OR grapples platforms!)
  player.abilityCooldown = 0.62;
  ctx.spawnProjectile({
    ownerId: player.id,
    weaponId: 'fantasy_scythe',
    kind: 'scythe_chain_hook',
    x: player.x + dirX * 22,
    y: player.y - 6 + dirY * 22,
    vx: dirX * 1140,
    vy: dirY * 1140,
    radius: 14,
    damage: 11,
    knockback: 0, // Replaced by yank pull toward caster!
    life: 0.85,
    maxLife: 0.85,
    color: '#7dd3fc',
    glowColor: '#ffffff',
    angle: player.aimAngle,
    spin: 0,
    bouncesLeft: 0,
    piercing: false,
    returnToOwner: true,
    returning: false,
    gravityScale: 0.04,
  });
  ctx.emitSound({ type: 'throw', volume: 0.82, pitch: 1.28, x: player.x });
}

export function handleFantasyBattleaxeAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  const { player, state } = ctx;
  const dirX = Math.cos(player.aimAngle);
  const dirY = Math.sin(player.aimAngle);
  const supernova =
    state.activeDomain?.weaponId === 'fantasy_battleaxe' &&
    state.activeDomain.casterId === player.id;

  if (kind === 'attack') {
    player.attackCooldown = supernova ? 0.3 : 0.38;
    ctx.spawnMeleeArc({
      ownerId: player.id,
      weaponId: 'fantasy_battleaxe',
      x: player.x,
      y: player.y - 8,
      angle: player.aimAngle,
      radius: supernova ? 104 : 88,
      arcSpan: 2.3,
      damage: supernova ? 21 : 18,
      knockback: 540,
      life: 0.22,
      maxLife: 0.22,
      color: '#ff6b35',
      glowColor: '#ffd15c',
      kind: 'solar_cleave',
    });
    ctx.emitSound({ type: 'hit_heavy', volume: 0.82, pitch: 0.85, x: player.x });
    return;
  }

  // Ability: aimed Whirlwind Cyclone Dash reflecting light projectiles!
  player.abilityCooldown = supernova ? 0.56 : 0.78;
  player.status.whirlTimer = 0.55;
  player.vx = dirX * 720;
  player.vy = dirY * 520 - 80;
  ctx.emitSound({ type: 'swing', volume: 0.92, pitch: 0.88, x: player.x });
  ctx.spawnParticles(player.x, player.y, 16, 'ember', '#ff922b', { size: 6, additive: true });
}

export function updateDcAndBonusPassives(
  player: PlayerState,
  ctx: WeaponActionContext,
  dt: number
): void {
  // Hawkman: triple-jump boost + golden wing glide + Meteor Wing Dive landing shockwave
  if (player.weaponId === 'hawkman_mace') {
    const infiniteFlaps =
      ctx.state.activeDomain?.weaponId === 'hawkman_mace' &&
      ctx.state.activeDomain.casterId === player.id;
    if (player.grounded) {
      player.status.jumpsRemaining = 3;
    } else if (infiniteFlaps) {
      player.status.jumpsRemaining = 3;
    }
    if (!player.grounded && player.input.jumpHeld && player.vy > 210) {
      player.vy = Math.min(player.vy, 210);
    }

    const diveTimer = Number(player.custom?.meteorDiveTimer ?? 0);
    if (diveTimer > 0) {
      player.custom = { ...(player.custom ?? {}), meteorDiveTimer: diveTimer - dt };
      if (Math.random() < 0.7) {
        ctx.spawnParticles(player.x, player.y, 1, 'ember', '#ffd15c', { size: 5, additive: true });
      }
      // Hit nearby enemy mid-dive OR land on ground -> golden shockwave slam!
      let triggerSlam = player.grounded;
      if (!triggerSlam) {
        for (const e of ctx.findEnemies(player.id)) {
          if (Math.hypot(e.x - player.x, e.y - player.y) < player.radius + e.radius + 18) {
            triggerSlam = true;
            break;
          }
        }
      }
      if (triggerSlam) {
        player.custom = { ...(player.custom ?? {}), meteorDiveTimer: 0 };
        ctx.spawnParticles(player.x, player.y + 10, 26, 'ember', '#ffd15c', { size: 7, additive: true });
        ctx.spawnParticles(player.x, player.y + 8, 1, 'ring', '#fff3b0', {
          size: 138,
          life: 0.34,
          maxLife: 0.34,
          additive: true,
        });
        ctx.addShake(13, 0.25);
        ctx.emitSound({ type: 'explosion', volume: 0.9, pitch: 0.85, x: player.x });
        for (const e of ctx.findEnemies(player.id)) {
          const dist = Math.hypot(e.x - player.x, e.y - player.y);
          if (dist <= 138 + e.radius) {
            const d = Math.max(1, dist);
            ctx.dealDamage(e, 16, ((e.x - player.x) / d) * 520, -340, player.id, 'meteor_dive');
          }
        }
      }
    }
  }

  // Watergun Vortex recoil decay
  if (player.status.vortexRecoil > 0) {
    player.status.vortexRecoil = Math.max(0, player.status.vortexRecoil - dt);
  }

  // Fantasy Battleaxe Whirlwind Cyclone spin & projectile reflection
  if (player.status.whirlTimer > 0) {
    const prevTick = Math.floor(player.status.whirlTimer * 10);
    player.status.whirlTimer = Math.max(0, player.status.whirlTimer - dt);
    const nextTick = Math.floor(player.status.whirlTimer * 10);

    if (nextTick !== prevTick) {
      ctx.spawnMeleeArc({
        ownerId: player.id,
        weaponId: 'fantasy_battleaxe',
        x: player.x,
        y: player.y - 4,
        angle: ctx.state.time * 22,
        radius: 82,
        arcSpan: Math.PI * 1.4,
        damage: 7,
        knockback: 310,
        life: 0.11,
        maxLife: 0.11,
        color: '#ff922b',
        glowColor: '#ffd15c',
        kind: 'whirl_spin',
      });
    }

    // Reflect light enemy projectiles!
    for (const proj of ctx.state.projectiles) {
      if (proj.ownerId === player.id) continue;
      if (proj.custom?.heavy) continue;
      const dist = Math.hypot(proj.x - player.x, proj.y - player.y);
      if (dist <= 86 + proj.radius) {
        proj.ownerId = player.id;
        proj.vx = -proj.vx * 1.4;
        proj.vy = -proj.vy * 1.4;
        proj.angle = Math.atan2(proj.vy, proj.vx);
        proj.hitIds = [];
        proj.color = '#ffd15c';
        proj.glowColor = '#ffffff';
        ctx.spawnParticles(proj.x, proj.y, 10, 'spark', '#ffd15c', { size: 5, additive: true });
        ctx.emitSound({ type: 'shield_clang', volume: 0.8, pitch: 1.35, x: proj.x });
      }
    }
  }
}

export function onProjectileBlockedByPlatform(
  ctx: WeaponActionContext,
  proj: Projectile,
  owner: PlayerState | undefined
): void {
  if (proj.kind === 'scythe_chain_hook' && owner && owner.alive) {
    owner.status.grappleTarget = { x: proj.x, y: proj.y };
    owner.status.grappleTimer = 0.28;
    ctx.spawnParticles(proj.x, proj.y, 10, 'shard', '#7dd3fc', { size: 5, additive: true });
    ctx.emitSound({ type: 'shield_clang', volume: 0.72, pitch: 1.4, x: proj.x });
  }
}
