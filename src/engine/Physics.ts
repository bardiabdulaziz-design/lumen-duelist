import {
  COYOTE_TIME,
  DOMAIN_DMG_DEALT_RATE,
  DOMAIN_DMG_TAKEN_RATE,
  DOMAIN_KO_BONUS,
  DOMAIN_MAX_CHARGE,
  GRAVITY,
  HIT_INVULN_TIME,
  MAX_FRAME_DT,
  PLAYER_MOVE_SPEED,
  PLAYER_JUMP_SPEED,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../constants';
import { triggerSquash } from './StickmanRig';
import type { GameState, Platform, PlayerState, SoundEvent } from '../types';

export interface DamageHooks {
  onDamageModify?: (
    target: PlayerState,
    attacker: PlayerState | null,
    amount: number,
    cause: string
  ) => number;
  onKill?: (victim: PlayerState, killer: PlayerState | null, cause: string) => void;
}

const BURN_TICK_INTERVAL = 0.45;
const BURN_DAMAGE = 4;
const JUMP_BUFFER_WINDOW = 0.13;
const DROP_THROUGH_WINDOW = 0.22;
const TERMINAL_VELOCITY = 1120;

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

export function addDomainCharge(player: PlayerState, amount: number): void {
  if (!Number.isFinite(amount)) return;
  player.domainCharge = Math.max(0, Math.min(DOMAIN_MAX_CHARGE, player.domainCharge + amount));
}

export function applyDamage(
  state: GameState,
  target: PlayerState,
  amount: number,
  knockbackX: number,
  knockbackY: number,
  attackerId: number | null,
  cause = 'hit',
  ignoreInvuln = false,
  hooks?: DamageHooks
): boolean {
  if (!target.alive) return false;
  if (!ignoreInvuln && target.status.invulnTimer > 0) return false;

  const attacker =
    attackerId !== null ? (state.players.find((p) => p.id === attackerId) ?? null) : null;

  const rawDmg = Math.max(0, finiteOr(amount, 0));
  let dmg = rawDmg;
  if (hooks?.onDamageModify) {
    dmg = Math.max(0, finiteOr(hooks.onDamageModify(target, attacker, dmg, cause), dmg));
  }

  // Hook blocked/negated all damage
  if (rawDmg > 0 && dmg <= 0) {
    return false;
  }

  const kbScale =
    target.status.gluedTimer > 0 || target.status.pinnedTimer > 0 ? 0.35 : 1.0;
  const kbX = finiteOr(knockbackX, 0) * kbScale;
  const kbY = finiteOr(knockbackY, 0) * kbScale;

  if (dmg === 0) {
    // Pure knockback impulse (e.g., sonic push)
    target.vx = clamp(target.vx + kbX, -1500, 1500);
    target.vy = clamp(target.vy + kbY, -1400, 1400);
    if (Math.hypot(kbX, kbY) > 40) {
      triggerSquash(target.rig, 1.14, 0.88);
    }
    return true;
  }

  target.hp = Math.max(0, target.hp - dmg);
  target.damageTaken += dmg;
  addDomainCharge(target, dmg * DOMAIN_DMG_TAKEN_RATE);

  if (attacker && attacker.id !== target.id) {
    attacker.damageDealt += dmg;
    target.lastHitBy = attacker.id;
    target.lastHitTime = state.time;
    addDomainCharge(attacker, dmg * DOMAIN_DMG_DEALT_RATE);
  }

  target.vx = clamp(target.vx + kbX, -1550, 1550);
  target.vy = clamp(target.vy + kbY, -1450, 1450);
  target.hitFlashTimer = Math.max(target.hitFlashTimer, dmg >= 14 ? 0.22 : 0.14);

  if (!ignoreInvuln) {
    target.status.invulnTimer = Math.max(target.status.invulnTimer, HIT_INVULN_TIME);
  }

  if (kbY < -80) {
    target.grounded = false;
    target.onPlatformId = null;
  }

  triggerSquash(target.rig, dmg >= 16 ? 1.32 : 1.18, dmg >= 16 ? 0.72 : 0.84);

  // Hitstop & camera shake scaled by impact severity
  if (dmg >= 14) {
    state.hitstopTimer = Math.max(state.hitstopTimer, 0.055);
  } else if (dmg >= 7) {
    state.hitstopTimer = Math.max(state.hitstopTimer, 0.024);
  }

  state.camera.shakeMag = Math.max(state.camera.shakeMag, Math.min(20, 3 + dmg * 0.45));
  state.camera.shakeTimer = Math.max(
    state.camera.shakeTimer,
    Math.min(0.35, 0.11 + dmg * 0.008)
  );

  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    target.deaths += 1;
    target.domainActive = false;

    const killer =
      attacker && attacker.id !== target.id
        ? attacker
        : target.lastHitBy !== null && state.time - target.lastHitTime < 8
          ? (state.players.find((p) => p.id === target.lastHitBy) ?? null)
          : null;

    if (killer && killer.id !== target.id) {
      killer.kills += 1;
      addDomainCharge(killer, DOMAIN_KO_BONUS);
    }

    state.hitstopTimer = Math.max(state.hitstopTimer, 0.11);
    state.slowMoFactor = 0.35;
    state.slowMoTimer = Math.max(state.slowMoTimer, 0.42);
    state.camera.shakeMag = Math.max(state.camera.shakeMag, 16);
    state.camera.shakeTimer = Math.max(state.camera.shakeTimer, 0.36);

    state.spawnParticlesCallback?.(target.x, target.y, 26, 'spark', target.color, {
      alpha: 1,
    });
    state.spawnParticlesCallback?.(target.x, target.y, 14, 'glow', target.rimColor, {
      alpha: 0.9,
    });
    state.spawnParticlesCallback?.(target.x, target.y, 2, 'ring', target.color, {
      size: 28,
    });

    hooks?.onKill?.(target, killer, cause);
  }

  return true;
}

function resolveWheelSegmentCollision(
  player: PlayerState,
  plat: Platform,
  prevX: number,
  prevY: number,
  hw: number,
  hh: number
): boolean {
  const cx = plat.x + plat.w * 0.5;
  const cy = plat.y + plat.h * 0.5;
  const angle = plat.angle;
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const wCos = Math.cos(angle);
  const wSin = Math.sin(angle);

  // Transform player center and previous center into platform local coordinates
  const dx = player.x - cx;
  const dy = player.y - cy;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  const halfPlatW = plat.w * 0.5;
  const halfPlatH = plat.h * 0.5;

  // Approximate player capsule bottom & body box against oriented wheel segment
  const effH = Math.abs(wCos) * hh + Math.abs(wSin) * hw;
  const effW = Math.abs(wSin) * hh + Math.abs(wCos) * hw;

  const overlapX = halfPlatW + effW * 0.72 - Math.abs(lx);
  const overlapY = halfPlatH + effH - Math.abs(ly);

  if (overlapX <= 0 || overlapY <= 0) return false;

  const pdx = prevX - cx;
  const pdy = prevY - cy;
  const ply = pdx * sin + pdy * cos;

  if (overlapY <= overlapX) {
    const signY = ly < 0 || ply < -halfPlatH * 0.2 ? -1 : 1;
    const pushedLy = signY * (halfPlatH + effH);
    const pushDeltaLocalY = pushedLy - ly;

    // Rotate push back to world coordinates
    const nX = -wSin * signY;
    const nY = wCos * signY;
    player.x += -wSin * pushDeltaLocalY;
    player.y += wCos * pushDeltaLocalY;

    const relVn = (player.vx - plat.vx) * nX + (player.vy - plat.vy) * nY;
    if (relVn < 0) {
      player.vx -= nX * relVn;
      player.vy -= nY * relVn;
    }

    // If normal points mostly upward, player can stand on the rotating segment
    if (nY < -0.35) {
      player.grounded = true;
      player.onPlatformId = plat.id;
      return true;
    }
  } else {
    const signX = lx < 0 ? -1 : 1;
    const pushDeltaLocalX = signX * (halfPlatW + effW * 0.72) - lx;
    const nX = wCos * signX;
    const nY = wSin * signX;
    player.x += wCos * pushDeltaLocalX;
    player.y += wSin * pushDeltaLocalX;

    const relVn = (player.vx - plat.vx) * nX + (player.vy - plat.vy) * nY;
    if (relVn < 0) {
      player.vx -= nX * relVn;
      player.vy -= nY * relVn;
    }

    if (nY < -0.35) {
      player.grounded = true;
      player.onPlatformId = plat.id;
      return true;
    }
  }

  return false;
}

function applySoftPlayerSeparation(player: PlayerState, state: GameState, effDt: number): void {
  const minDist = player.radius * 1.9;
  for (let i = 0; i < state.players.length; i++) {
    const other = state.players[i];
    if (other.id === player.id || !other.alive) continue;
    // Skip separation if either is bubbled or grappling rapidly
    if (player.status.bubbledTimer > 0 && other.status.bubbledTimer > 0) continue;

    const dx = player.x - other.x;
    const dy = (player.y - other.y) * 0.52; // Tall capsule bias
    const dist = Math.hypot(dx, dy);
    if (dist < minDist) {
      const nx = dist > 0.001 ? dx / dist : player.id < other.id ? -1 : 1;
      const overlap = minDist - dist;
      const push = overlap * 0.28;
      player.x += nx * push;
      other.x -= nx * push;
      const impulse = overlap * 3.8 * Math.min(1, effDt * 60) * 0.5;
      player.vx = clamp(player.vx + nx * impulse, -1400, 1400);
      other.vx = clamp(other.vx - nx * impulse, -1400, 1400);
    }
  }
}

export function stepPlayerPhysics(
  player: PlayerState,
  state: GameState,
  dt: number,
  emitSound: (e: SoundEvent) => void,
  onHazardDeath: (p: PlayerState, cause: string) => void
): void {
  if (!player.alive) return;
  const safeDt = clamp(dt, 0, MAX_FRAME_DT);
  if (safeDt <= 0) return;

  const st = player.status;

  // Tick cooldowns & timers
  player.attackCooldown = Math.max(0, player.attackCooldown - safeDt);
  player.abilityCooldown = Math.max(0, player.abilityCooldown - safeDt);
  player.hitFlashTimer = Math.max(0, player.hitFlashTimer - safeDt);
  player.coyoteTimer = Math.max(0, player.coyoteTimer - safeDt);
  player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - safeDt);
  player.dropThroughTimer = Math.max(0, player.dropThroughTimer - safeDt);

  st.invulnTimer = Math.max(0, st.invulnTimer - safeDt);
  st.gluedTimer = Math.max(0, st.gluedTimer - safeDt);
  st.frozenTimer = Math.max(0, st.frozenTimer - safeDt);
  st.reversedTimer = Math.max(0, st.reversedTimer - safeDt);
  st.pinnedTimer = Math.max(0, st.pinnedTimer - safeDt);
  st.bubbledTimer = Math.max(0, st.bubbledTimer - safeDt);
  if (st.bubbledTimer <= 0) st.bubbleEntityId = null;

  st.grappleTimer = Math.max(0, st.grappleTimer - safeDt);
  if (st.grappleTimer <= 0) st.grappleTarget = null;

  st.whirlTimer = Math.max(0, st.whirlTimer - safeDt);
  st.lanternPlatformCooldown = Math.max(0, st.lanternPlatformCooldown - safeDt);
  st.vortexRecoil = Math.max(0, st.vortexRecoil - safeDt * 5);

  // Burn DoT every 0.45s
  if (st.burnTimer > 0) {
    st.burnTimer = Math.max(0, st.burnTimer - safeDt);
    st.burnTickTimer -= safeDt;
    if (st.burnTickTimer <= 0) {
      st.burnTickTimer += BURN_TICK_INTERVAL;
      emitSound({ type: 'burn', x: player.x, volume: 0.45 });
      state.spawnParticlesCallback?.(player.x, player.y, 7, 'ember', '#ff7b33');
      const attackerId = st.burnOwnerId >= 0 ? st.burnOwnerId : null;
      applyDamage(state, player, BURN_DAMAGE, 0, -45, attackerId, 'burn', true, {
        onKill: (victim, _killer, cause) => onHazardDeath(victim, cause),
      });
      if (!player.alive) return;
    }
  }

  // Active Domain modifiers
  const dom = state.activeDomain;
  const isCaster = dom !== null && dom.casterId === player.id;
  let speedMult = 1.0;
  let gravMult = 1.0;
  let timeScale = 1.0;
  let infiniteJumps = false;
  let waterImmune = false;
  let swimAgility = false;

  if (dom) {
    if (dom.weaponId === 'infinity_gauntlet' && !isCaster) {
      timeScale *= 0.45;
    } else if (dom.weaponId === 'mjolnir') {
      gravMult *= isCaster ? 0.6 : 2.0;
    } else if (dom.weaponId === 'hawkman_mace') {
      gravMult *= 0.55;
      if (isCaster) infiniteJumps = true;
    } else if (dom.weaponId === 'aquaman_trident') {
      if (isCaster) {
        waterImmune = true;
        swimAgility = true;
      } else {
        const floodY = (state.map.hasWaterLevel ?? WORLD_HEIGHT * 0.66) - 24;
        if (player.y >= floodY) {
          speedMult *= 0.62;
          timeScale *= 0.8;
        }
      }
    } else if (dom.weaponId === 'panther_claws' && isCaster) {
      speedMult *= 1.45;
    } else if (dom.weaponId === 'iron_man_repulsors' && isCaster) {
      st.flightFuel = 1.0;
    }
  }

  // Time Stone / slow field modifier
  if (st.slowedByTime) {
    timeScale *= clamp(st.slowFactor || 0.45, 0.2, 1.0);
    st.slowedByTime = false;
    st.slowFactor = 1;
  }

  const effDt = safeDt * timeScale;

  // Input reading (reverse steering if affected by UNO Yellow / Mind Stone)
  const rawMoveX = clamp(player.input.moveX, -1, 1);
  const moveX = st.reversedTimer > 0 ? -rawMoveX : rawMoveX;
  const moveY = clamp(player.input.moveY, -1, 1);

  if (player.input.aimActive && Math.abs(player.input.aimX) > 0.12) {
    player.facing = player.input.aimX > 0 ? 1 : -1;
  } else if (Math.abs(moveX) > 0.12) {
    player.facing = moveX > 0 ? 1 : -1;
  }

  // Determine current standing platform before motion
  const prevPlat = player.onPlatformId
    ? (state.platforms.find((p) => p.id === player.onPlatformId && p.active) ?? null)
    : null;
  const onIce = player.grounded && prevPlat?.kind === 'ice';
  const waterLineY = state.map.hasWaterLevel ?? WORLD_HEIGHT * 0.68;
  const inFloodedArena =
    dom?.weaponId === 'aquaman_trident' && player.y >= waterLineY - 28;

  // Drop-through oneway trigger
  const wantDrop = player.input.dropThrough || (moveY > 0.68 && player.input.jumpPressed);
  if (wantDrop && player.grounded && prevPlat?.kind === 'oneway') {
    player.dropThroughTimer = DROP_THROUGH_WINDOW;
    player.grounded = false;
    player.onPlatformId = null;
    player.y += 4;
    player.vy = Math.max(player.vy, 90);
    player.jumpBufferTimer = 0;
  } else if (player.input.jumpPressed) {
    player.jumpBufferTimer = JUMP_BUFFER_WINDOW;
  }

  // Horizontal steering & status overrides
  if (st.frozenTimer > 0) {
    // Stunned icy slide with very low friction
    player.vx *= Math.pow(0.965, effDt * 60);
  } else if (st.gluedTimer > 0) {
    // Rooted in emerald glue
    player.vx *= Math.pow(0.08, effDt * 60);
    if (Math.abs(player.vx) < 4) player.vx = 0;
  } else if (st.pinnedTimer > 0) {
    // Grounded Mjolnir pin lock
    player.vx *= Math.pow(0.18, effDt * 60);
  } else if (st.bubbledTimer > 0) {
    // Trapped in buoyant bubble: soft drift control
    const targetVx = moveX * 145;
    player.vx += (targetVx - player.vx) * Math.min(1, effDt * 4);
  } else if (st.grappleTimer > 0 && st.grappleTarget) {
    // Grapple zip impulse
    const gdx = st.grappleTarget.x - player.x;
    const gdy = st.grappleTarget.y - player.y;
    const gDist = Math.hypot(gdx, gdy);
    if (gDist < 34) {
      st.grappleTimer = 0;
      st.grappleTarget = null;
      player.vy = Math.min(player.vy, -240);
      st.jumpsRemaining = Math.max(st.jumpsRemaining, 1);
    } else {
      const zipSpeed = 940;
      player.vx = (gdx / gDist) * zipSpeed;
      player.vy = (gdy / gDist) * zipSpeed;
      player.grounded = false;
      player.onPlatformId = null;
    }
  } else {
    const agilityBonus = swimAgility && inFloodedArena ? 1.25 : 1.0;
    const maxSpeed = PLAYER_MOVE_SPEED * speedMult * agilityBonus;
    const accel = player.grounded ? (onIce ? 780 : 3200) : 2150;
    const decel = player.grounded ? (onIce ? 260 : 2800) : 880;

    if (Math.abs(moveX) > 0.05) {
      const targetVx = moveX * maxSpeed;
      if (Math.abs(player.vx - targetVx) <= accel * effDt) {
        player.vx = targetVx;
      } else {
        player.vx += Math.sign(targetVx - player.vx) * accel * effDt;
      }
    } else {
      if (Math.abs(player.vx) <= decel * effDt) {
        player.vx = 0;
      } else {
        player.vx -= Math.sign(player.vx) * decel * effDt;
      }
    }
  }

  // Jumps (ground/coyote + double jump / Hawkman triple jump / infinite Domain jumps)
  const maxJumps = player.weaponId === 'hawkman_mace' ? 3 : 2;
  const canJumpStatus =
    st.frozenTimer <= 0 &&
    st.gluedTimer <= 0 &&
    st.pinnedTimer <= 0 &&
    st.bubbledTimer <= 0 &&
    st.grappleTimer <= 0;

  if (player.jumpBufferTimer > 0 && canJumpStatus) {
    if (player.grounded || player.coyoteTimer > 0) {
      const jumpBoost = dom?.weaponId === 'hawkman_mace' ? 1.08 : 1.0;
      player.vy = -PLAYER_JUMP_SPEED * jumpBoost;
      player.grounded = false;
      player.onPlatformId = null;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      st.jumpsRemaining = maxJumps - 1;
      triggerSquash(player.rig, 0.78, 1.26);
      emitSound({ type: 'jump', x: player.x, volume: 0.7 });
      state.spawnParticlesCallback?.(
        player.x,
        player.y + player.height * 0.45,
        5,
        'glow',
        player.color
      );
    } else if (infiniteJumps || st.jumpsRemaining > 0) {
      player.vy = -PLAYER_JUMP_SPEED * (player.weaponId === 'hawkman_mace' ? 0.96 : 0.92);
      if (!infiniteJumps) {
        st.jumpsRemaining = Math.max(0, st.jumpsRemaining - 1);
      }
      player.jumpBufferTimer = 0;
      triggerSquash(player.rig, 0.75, 1.28);
      emitSound({ type: 'double_jump', x: player.x, volume: 0.78 });
      state.spawnParticlesCallback?.(
        player.x,
        player.y + player.height * 0.45,
        1,
        'ring',
        player.color,
        { size: 18 }
      );
      state.spawnParticlesCallback?.(
        player.x,
        player.y + player.height * 0.45,
        7,
        'spark',
        player.rimColor
      );
    }
  }

  // Weapon-specific aerial mechanics
  if (player.weaponId === 'iron_man_repulsors') {
    const infiniteFuel = isCaster && dom?.weaponId === 'iron_man_repulsors';
    const wantHover = player.input.jumpHeld || player.input.moveY < -0.45;
    const hovering =
      !player.grounded &&
      wantHover &&
      (st.flightFuel > 0 || infiniteFuel) &&
      canJumpStatus;
    if (hovering) {
      const thrust = GRAVITY * gravMult + 980;
      player.vy = Math.max(-440, player.vy - thrust * effDt);
      if (!infiniteFuel) {
        st.flightFuel = Math.max(0, st.flightFuel - safeDt * 0.55);
      } else {
        st.flightFuel = 1.0;
      }
      if (Math.random() < 0.7) {
        state.spawnParticlesCallback?.(
          player.x - 5,
          player.y + player.height * 0.48,
          1,
          'ember',
          '#38f6ff'
        );
        state.spawnParticlesCallback?.(
          player.x + 5,
          player.y + player.height * 0.48,
          1,
          'ember',
          '#ffd15c'
        );
      }
    } else if (player.grounded) {
      st.flightFuel = Math.min(1, st.flightFuel + safeDt * 0.9);
    } else {
      st.flightFuel = Math.min(1, st.flightFuel + safeDt * 0.08);
    }
  } else if (player.weaponId === 'hawkman_mace') {
    if (!player.grounded && player.input.jumpHeld && player.vy > 0 && canJumpStatus) {
      // Smooth golden-wing glide cap
      player.vy += (135 - player.vy) * Math.min(1, effDt * 10);
    }
  }

  // Vertical forces: bubble float, pinned lock, swim lift, or standard gravity
  if (st.bubbledTimer > 0) {
    const floatTarget = -165 + Math.sin(state.time * 4 + player.id) * 28;
    player.vy += (floatTarget - player.vy) * Math.min(1, effDt * 5);
  } else if (st.grappleTimer > 0 && st.grappleTarget) {
    // Grapple overrides gravity
  } else if (st.pinnedTimer > 0) {
    player.vy = Math.max(player.vy, 420);
  } else if (swimAgility && inFloodedArena) {
    // Aquaman moves gracefully through flooded lower arena
    if (player.input.jumpHeld) {
      player.vy = Math.max(-390, player.vy - 1850 * effDt);
    } else {
      player.vy += GRAVITY * 0.35 * effDt;
      player.vy = Math.min(player.vy, 280);
    }
  } else {
    player.vy += GRAVITY * gravMult * effDt;
    const activeIronHover =
      player.weaponId === 'iron_man_repulsors' &&
      !player.grounded &&
      (player.input.jumpHeld || player.input.moveY < -0.45) &&
      (st.flightFuel > 0 || (isCaster && dom?.weaponId === 'iron_man_repulsors'));
    if (
      !player.input.jumpHeld &&
      !activeIronHover &&
      player.vy < -240 &&
      st.grappleTimer <= 0 &&
      st.bubbledTimer <= 0
    ) {
      player.vy *= Math.pow(0.86, effDt * 60);
    }
    player.vy = Math.min(player.vy, TERMINAL_VELOCITY);
  }

  // Environmental dynamic props (updraft lift, spear_barrier containment)
  for (let i = 0; i < state.props.length; i++) {
    const prop = state.props[i];
    if (!prop.active) continue;

    if (prop.kind === 'updraft') {
      const halfW = (prop.w > 0 ? prop.w : prop.radius * 2 || 90) * 0.5;
      const halfH = (prop.h > 0 ? prop.h : 340) * 0.5;
      const topY = prop.y - halfH;
      const botY = prop.y + halfH;
      if (
        player.x >= prop.x - halfW - player.radius * 0.5 &&
        player.x <= prop.x + halfW + player.radius * 0.5 &&
        player.y >= topY &&
        player.y <= botY
      ) {
        const lift = Number(prop.data?.strength ?? 2150);
        const pulse = 0.85 + 0.25 * Math.sin(state.time * 5 + (prop.phase ?? 0));
        player.vy = Math.max(-560, player.vy - lift * pulse * effDt);
        player.grounded = false;
        player.onPlatformId = null;
      }
    } else if (prop.kind === 'spear_barrier') {
      const isOwner = prop.ownerId === player.id;
      const side = prop.data?.side;
      if (side === 'left' || side === 'right' || prop.h > prop.w * 2) {
        const halfH = prop.h * 0.5;
        if (Math.abs(player.y - prop.y) <= halfH + player.height * 0.4) {
          const halfW = Math.max(10, prop.w * 0.5);
          const wallLeft = prop.x - halfW;
          const wallRight = prop.x + halfW;
          const inwardDir = side === 'left' ? 1 : side === 'right' ? -1 : player.x < WORLD_WIDTH * 0.5 ? 1 : -1;
          const crossed =
            inwardDir === 1
              ? player.x - player.radius < wallRight && player.x > wallLeft - 90
              : player.x + player.radius > wallLeft && player.x < wallRight + 90;
          if (crossed) {
            player.x = inwardDir === 1 ? wallRight + player.radius : wallLeft - player.radius;
            if (isOwner) {
              if (player.vx * inwardDir < 0) player.vx = 0;
            } else {
              const speedOut = Math.abs(player.vx);
              player.vx = inwardDir * Math.max(260, speedOut * 1.15);
              emitSound({ type: 'shield_clang', x: player.x, volume: 0.45 });
            }
          }
        }
      } else {
        const r = prop.radius > 0 ? prop.radius : 140;
        const dx = player.x - prop.x;
        const dy = player.y - prop.y;
        const dist = Math.hypot(dx, dy);
        const maxInside = Math.max(20, r - player.radius);
        if (dist > maxInside && (isOwner || dist < r + 52)) {
          const nx = dist > 0.001 ? dx / dist : 1;
          const ny = dist > 0.001 ? dy / dist : 0;
          player.x = prop.x + nx * maxInside;
          player.y = prop.y + ny * maxInside;
          const outDot = player.vx * nx + player.vy * ny;
          if (outDot > 0) {
            const bounce = isOwner ? 1.05 : 1.65;
            player.vx -= nx * outDot * bounce;
            player.vy -= ny * outDot * bounce;
            if (!isOwner) {
              emitSound({ type: 'shield_clang', x: player.x, volume: 0.45 });
            }
          }
        }
      }
    }
  }

  // Substepped platform collision
  const moveMag = Math.hypot(player.vx * effDt, player.vy * effDt);
  const substeps = Math.max(1, Math.min(4, Math.ceil(moveMag / 10)));
  const subDt = effDt / substeps;

  const wasGrounded = player.grounded;
  const preLandVy = player.vy;
  let landedPlat: Platform | null = null;

  const hw = player.radius;
  const hh = player.height * 0.5;
  const carryPlat = wasGrounded && prevPlat && Math.abs(prevPlat.vx) < 500 ? prevPlat : null;

  player.grounded = false;
  player.onPlatformId = null;

  for (let s = 0; s < substeps; s++) {
    const prevX = player.x;
    const prevY = player.y;

    player.x += player.vx * subDt;
    player.y += player.vy * subDt;

    if (carryPlat && carryPlat.active) {
      player.x += carryPlat.vx * subDt;
      player.y += carryPlat.vy * subDt;
    }

    for (let i = 0; i < state.platforms.length; i++) {
      const plat = state.platforms[i];
      if (!plat.active) continue;

      if (plat.kind === 'wheel_segment') {
        if (resolveWheelSegmentCollision(player, plat, prevX, prevY, hw, hh)) {
          landedPlat = plat;
        }
        continue;
      }

      const pLeft = plat.x;
      const pRight = plat.x + plat.w;
      const pTop = plat.y;
      const pBot = plat.y + plat.h;

      const horizontalOverlap = player.x + hw > pLeft && player.x - hw < pRight;
      if (!horizontalOverlap) continue;

      // One-way / construct-top platforms allow jumping up through and dropping down
      if (plat.kind === 'oneway') {
        if (player.dropThroughTimer > 0) continue;
        const prevBottom = prevY + hh;
        const currBottom = player.y + hh;
        if (player.vy >= -5 && prevBottom <= pTop + 10 && currBottom >= pTop) {
          player.y = pTop - hh;
          player.vy = 0;
          player.grounded = true;
          player.onPlatformId = plat.id;
          landedPlat = plat;
        }
        continue;
      }

      // Solid-family platforms (solid, ice, crumble, barge, raft, construct)
      const verticalOverlap = player.y + hh > pTop && player.y - hh < pBot;
      if (!verticalOverlap) continue;

      const prevBottom = prevY + hh;
      const prevTop = prevY - hh;
      const currBottom = player.y + hh;
      const currTop = player.y - hh;

      const penTop = currBottom - pTop;
      const penBot = pBot - currTop;
      const penLeft = player.x + hw - pLeft;
      const penRight = pRight - (player.x - hw);

      // Bias slightly toward landing cleanly on top of moving barges/rafts
      if (
        (prevBottom <= pTop + 14 && player.vy >= -30) ||
        (penTop <= penBot && penTop <= penLeft && penTop <= penRight)
      ) {
        // Compute slight raft tilt surface height for juicy contact
        let surfaceY = pTop;
        if (plat.kind === 'raft' && plat.tiltAngle !== 0) {
          const rcx = plat.x + plat.w * 0.5;
          surfaceY = pTop + Math.sin(plat.tiltAngle) * clamp(player.x - rcx, -plat.w * 0.45, plat.w * 0.45);
        }
        player.y = surfaceY - hh;
        player.vy = 0;
        player.grounded = true;
        player.onPlatformId = plat.id;
        landedPlat = plat;
      } else if (prevTop >= pBot - 14 && player.vy < 0) {
        player.y = pBot + hh;
        player.vy = 0;
      } else if (penLeft < penRight) {
        player.x = pLeft - hw;
        if (player.vx > 0) player.vx = 0;
      } else {
        player.x = pRight + hw;
        if (player.vx < 0) player.vx = 0;
      }
    }
  }

  // Platform interaction feedback (coyote, landing squash, crumble trigger, raft buoyancy)
  if (player.grounded && landedPlat) {
    player.coyoteTimer = COYOTE_TIME;
    st.jumpsRemaining = maxJumps;

    if (landedPlat.kind === 'crumble' && !landedPlat.cracked && state.phase === 'playing') {
      landedPlat.cracked = true;
    }

    if (landedPlat.kind === 'raft') {
      const rcx = landedPlat.x + landedPlat.w * 0.5;
      const offsetNorm = clamp((player.x - rcx) / Math.max(1, landedPlat.w * 0.5), -1, 1);
      // Standing weight gently depresses & tilts raft
      landedPlat.buoyancyVelY += 260 * safeDt;
      landedPlat.tiltVel += offsetNorm * 4.2 * safeDt;
      if (!wasGrounded && preLandVy > 110) {
        const impact = clamp(preLandVy / 650, 0.2, 1.5);
        landedPlat.buoyancyVelY += 155 * impact;
        landedPlat.tiltVel += offsetNorm * 3.1 * impact;
      }
    }

    if (!wasGrounded && preLandVy > 130) {
      const sqAmt = clamp((preLandVy - 100) / 800, 0.08, 0.28);
      triggerSquash(player.rig, 1 + sqAmt, 1 - sqAmt * 0.9);
      emitSound({ type: 'land', x: player.x, volume: clamp(preLandVy / 900, 0.2, 0.75) });
      state.spawnParticlesCallback?.(
        player.x,
        player.y + hh,
        4,
        'glow',
        landedPlat.rimColor || player.rimColor
      );
    }
  } else if (wasGrounded) {
    player.coyoteTimer = COYOTE_TIME;
  }

  // Soft player-vs-player body separation
  applySoftPlayerSeparation(player, state, effDt);

  // Hazard zones (acid, water, lava)
  for (let i = 0; i < state.hazards.length; i++) {
    const hz = state.hazards[i];
    if (
      player.x + hw * 0.6 < hz.x ||
      player.x - hw * 0.6 > hz.x + hz.w ||
      player.y + hh < hz.y ||
      player.y - hh > hz.y + hz.h
    ) {
      continue;
    }

    if (hz.type === 'water' && waterImmune) {
      // Aquaman swims immune in water hazards during Atlantis Flood!
      player.vy += (-360 - player.vy) * Math.min(1, safeDt * 6);
      st.jumpsRemaining = maxJumps;
      continue;
    }

    if (hz.type === 'water') {
      emitSound({ type: 'water_splash', x: player.x, volume: 0.75 });
      state.spawnParticlesCallback?.(player.x, hz.y, 16, 'droplet', hz.glowColor || '#66e6ff');
    } else if (hz.type === 'acid') {
      emitSound({ type: 'hazard_hit', x: player.x, volume: 0.8 });
      state.spawnParticlesCallback?.(player.x, hz.y, 16, 'bubble', hz.glowColor || '#5cff96');
    } else if (hz.type === 'lava') {
      emitSound({ type: 'burn', x: player.x, volume: 0.85 });
      state.spawnParticlesCallback?.(player.x, hz.y, 18, 'ember', hz.glowColor || '#ff9f43');
    }

    const hazardDmg = hz.damage > 0 ? hz.damage : 999;
    if (hazardDmg >= 100 || player.hp <= hazardDmg) {
      player.hp = 0;
      player.alive = false;
      player.deaths += 1;
      player.domainActive = false;
      const killer =
        player.lastHitBy !== null && state.time - player.lastHitTime < 8
          ? (state.players.find((p) => p.id === player.lastHitBy) ?? null)
          : null;
      if (killer && killer.id !== player.id) {
        killer.kills += 1;
        addDomainCharge(killer, DOMAIN_KO_BONUS);
      }
      state.camera.shakeMag = Math.max(state.camera.shakeMag, 14);
      state.camera.shakeTimer = Math.max(state.camera.shakeTimer, 0.32);
      onHazardDeath(player, hz.type);
      return;
    }

    // Non-lethal bounce hazard (e.g. partial acid/lava splash)
    const bounceY = hz.knockbackY !== 0 ? -Math.abs(hz.knockbackY) : -560;
    const hitApplied = applyDamage(state, player, hazardDmg, 0, bounceY, null, hz.type, false, {
      onKill: (victim, _killer, cause) => onHazardDeath(victim, cause),
    });
    if (hitApplied && hz.type === 'lava') {
      st.burnTimer = Math.max(st.burnTimer, 2.0);
      st.burnOwnerId = -1;
    }
    if (!player.alive) return;
  }

  // Out-of-bounds ring-out
  if (
    player.x < -160 ||
    player.x > WORLD_WIDTH + 160 ||
    player.y > WORLD_HEIGHT + 160 ||
    player.y < -520
  ) {
    player.hp = 0;
    player.alive = false;
    player.deaths += 1;
    player.domainActive = false;
    const killer =
      player.lastHitBy !== null && state.time - player.lastHitTime < 8
        ? (state.players.find((p) => p.id === player.lastHitBy) ?? null)
        : null;
    if (killer && killer.id !== player.id) {
      killer.kills += 1;
      addDomainCharge(killer, DOMAIN_KO_BONUS);
    }
    state.camera.shakeMag = Math.max(state.camera.shakeMag, 15);
    state.camera.shakeTimer = Math.max(state.camera.shakeTimer, 0.34);
    onHazardDeath(player, 'ring_out');
    return;
  }

  // Keep player coordinates strictly finite
  player.x = finiteOr(player.x, WORLD_WIDTH * 0.5);
  player.y = finiteOr(player.y, WORLD_HEIGHT * 0.4);
  player.vx = finiteOr(player.vx, 0);
  player.vy = finiteOr(player.vy, 0);
}
