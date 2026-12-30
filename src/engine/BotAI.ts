import { DOMAIN_MAX_CHARGE, JUMP_COOLDOWN_SEC, WORLD_HEIGHT, WORLD_WIDTH } from '../constants';
import type { GameState, Platform, PlayerState, WeaponId } from '../types';

interface BotMemory {
  reactionTimer: number;
  jitterAngle: number;
  strafeDir: 1 | -1;
  strafeTimer: number;
  domainDelayTimer: number;
  jumpCooldown: number;
  abilityCooldown: number;
  targetId: number | null;
}

const botMemoryMap = new WeakMap<PlayerState, BotMemory>();

function getMemory(player: PlayerState): BotMemory {
  let mem = botMemoryMap.get(player);
  if (!mem) {
    mem = {
      reactionTimer: 0,
      jitterAngle: 0,
      strafeDir: player.id % 2 === 0 ? 1 : -1,
      strafeTimer: 0.6 + (player.id % 3) * 0.3,
      domainDelayTimer: 0,
      jumpCooldown: 0,
      abilityCooldown: 0.25,
      targetId: null,
    };
    botMemoryMap.set(player, mem);
  }
  return mem;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function isMeleePreferred(weaponId: WeaponId): boolean {
  return (
    weaponId === 'panther_claws' ||
    weaponId === 'fantasy_scythe' ||
    weaponId === 'fantasy_battleaxe' ||
    weaponId === 'vibranium_spear' ||
    weaponId === 'hawkman_mace' ||
    weaponId === 'mjolnir' ||
    weaponId === 'stormbreaker'
  );
}

function desiredRange(weaponId: WeaponId): { min: number; ideal: number; max: number } {
  if (isMeleePreferred(weaponId)) {
    return { min: 40, ideal: 115, max: 210 };
  }
  if (
    weaponId === 'uno_deck' ||
    weaponId === 'hawkeye_bow' ||
    weaponId === 'iron_man_repulsors' ||
    weaponId === 'watergun_tritank' ||
    weaponId === 'watergun_vortex' ||
    weaponId === 'green_lantern_ring'
  ) {
    return { min: 210, ideal: 380, max: 590 };
  }
  return { min: 130, ideal: 260, max: 440 };
}

function estimateProjectileSpeed(weaponId: WeaponId): number {
  switch (weaponId) {
    case 'hawkeye_bow':
    case 'iron_man_repulsors':
      return 1080;
    case 'uno_deck':
    case 'cap_shield':
    case 'ten_rings':
    case 'vibranium_spear':
      return 860;
    case 'watergun_tritank':
    case 'watergun_vortex':
    case 'aquaman_trident':
      return 740;
    case 'stormbreaker':
    case 'mjolnir':
    case 'green_lantern_ring':
    default:
      return 680;
  }
}

function isEnemy(self: PlayerState, other: PlayerState, state: GameState): boolean {
  if (!other.alive || other.id === self.id) return false;
  if (state.settings.mode === '2v2' && other.team === self.team) return false;
  return true;
}

function findNearestEnemy(self: PlayerState, state: GameState): PlayerState | null {
  let best: PlayerState | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (!isEnemy(self, p, state)) continue;
    const d = Math.hypot(p.x - self.x, p.y - self.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function getPlatformCenter(p: Platform): { x: number; y: number } {
  return { x: p.x + p.w * 0.5, y: p.y + p.h * 0.5 };
}

function findSafePlatform(
  player: PlayerState,
  state: GameState,
  preferCenter: boolean
): Platform | null {
  let best: Platform | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < state.platforms.length; i++) {
    const p = state.platforms[i];
    if (!p.active) continue;
    if (p.kind === 'crumble' && p.cracked && p.crumbleTimer > 0.65) continue;

    const c = getPlatformCenter(p);
    const dx = Math.abs(c.x - player.x);
    const dy = player.y - c.y; // positive if platform is above player

    let score = dx * 0.9 + Math.abs(dy) * 1.1;
    // Prefer higher safe ground when low near hazards
    if (dy > -20 && dy < 320) score *= 0.72;
    if (p.kind === 'raft' || p.kind === 'barge') score *= 0.95;
    if (preferCenter) {
      score += Math.abs(c.x - WORLD_WIDTH * 0.5) * 0.25;
    }
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function hasSolidGroundAhead(
  player: PlayerState,
  dirX: number,
  state: GameState
): boolean {
  const probeX = player.x + dirX * 56;
  const footY = player.y + player.height * 0.5;
  for (let i = 0; i < state.platforms.length; i++) {
    const p = state.platforms[i];
    if (!p.active) continue;
    if (p.kind === 'crumble' && p.cracked && p.crumbleTimer > 0.7) continue;
    if (p.kind === 'wheel_segment') {
      const c = getPlatformCenter(p);
      if (Math.hypot(probeX - c.x, footY - c.y) < p.w * 0.65) return true;
      continue;
    }
    if (probeX >= p.x + 8 && probeX <= p.x + p.w - 8 && p.y >= footY - 12 && p.y <= footY + 120) {
      return true;
    }
  }
  return false;
}

function lowestHazardY(state: GameState): number {
  let y = WORLD_HEIGHT + 40;
  for (let i = 0; i < state.hazards.length; i++) {
    const hz = state.hazards[i];
    if (hz.y < y) y = hz.y;
  }
  return y;
}

export function updateBotInput(player: PlayerState, state: GameState, dt: number): void {
  const inp = player.input;
  // Reset one-shot edge triggers every tick
  inp.jumpPressed = false;
  inp.attackTriggered = false;
  inp.abilityTriggered = false;
  inp.domainTriggered = false;
  inp.dropThrough = false;
  inp.cancelAim = false;
  inp.jumpHeld = false;
  inp.attackHeld = false;

  if (!player.alive) {
    inp.moveX = 0;
    inp.moveY = 0;
    inp.aimActive = false;
    inp.aimMagnitude = 0;
    return;
  }

  const slot = player.slot;
  if (slot !== 'bot_easy' && slot !== 'bot_normal' && slot !== 'bot_hard') return;

  const safeDt = clamp(dt, 0, 0.05);
  const mem = getMemory(player);

  const isEasy = slot === 'bot_easy';
  const isHard = slot === 'bot_hard';

  const reactInterval = isEasy ? 0.42 : isHard ? 0.07 : 0.2;
  const maxJitter = isEasy ? 0.28 : isHard ? 0.03 : 0.11;
  const leadScale = isEasy ? 0.0 : isHard ? 0.92 : 0.35;

  mem.reactionTimer -= safeDt;
  mem.strafeTimer -= safeDt;
  mem.jumpCooldown = Math.max(0, mem.jumpCooldown - safeDt);
  mem.abilityCooldown = Math.max(0, mem.abilityCooldown - safeDt);

  if (mem.strafeTimer <= 0) {
    mem.strafeDir = Math.random() < 0.5 ? -1 : 1;
    mem.strafeTimer = (isHard ? 0.45 : 0.9) + Math.random() * 0.9;
  }

  if (mem.reactionTimer <= 0) {
    mem.reactionTimer = reactInterval * (0.75 + Math.random() * 0.5);
    mem.jitterAngle = (Math.random() * 2 - 1) * maxJitter;
  }

  const target = findNearestEnemy(player, state);
  const hazardTopY = lowestHazardY(state);
  const dangerLow = player.y > hazardTopY - 120 || player.y > WORLD_HEIGHT - 135;
  const dangerSide = player.x < 130 || player.x > WORLD_WIDTH - 130;

  let moveX = 0;
  let wantJump = false;
  let wantHoldJump = false;
  let wantDrop = false;

  // 1) Hazard / out-of-bounds recovery has top priority
  const currentPlat = player.onPlatformId
    ? (state.platforms.find((p) => p.id === player.onPlatformId && p.active) ?? null)
    : null;
  const onCrumbling = currentPlat?.kind === 'crumble' && currentPlat.cracked;

  if (dangerLow || dangerSide || onCrumbling) {
    const safePlat = findSafePlatform(player, state, true);
    if (safePlat) {
      const sc = getPlatformCenter(safePlat);
      const dx = sc.x - player.x;
      if (Math.abs(dx) > 18) moveX = Math.sign(dx);
      if (player.y > safePlat.y - 10 || onCrumbling || dangerLow) {
        if (player.grounded || player.coyoteTimer > 0 || player.vy > -120 || (dangerLow && player.y > hazardTopY - 70)) {
          wantJump = true;
        }
        wantHoldJump = true;
      }
    } else {
      moveX = Math.sign(WORLD_WIDTH * 0.5 - player.x) || 1;
      if (player.grounded || player.coyoteTimer > 0 || player.vy > -120 || (dangerLow && player.y > hazardTopY - 70)) {
        wantJump = true;
      }
      wantHoldJump = true;
    }

    // Iron Man / Hawkman hover & glide recovery
    if (!player.grounded && player.vy > 80) {
      wantHoldJump = true;
      if (player.status.jumpsRemaining > 0 && player.y > hazardTopY - 180) {
        wantJump = true;
      }
    }
  } else if (target) {
    // 2) Combat positioning & weapon spacing
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const dist = Math.hypot(dx, dy);
    const range = desiredRange(player.weaponId);

    const canAirChase =
      player.grounded ||
      player.coyoteTimer > 0 ||
      (player.vy > -120 &&
        player.status.jumpsRemaining > (isEasy || dy < -190 ? 0 : 1));

    if (isHard && dist > range.max * 0.85) {
      // Aggressive approach + chase vertically
      moveX = Math.sign(dx);
      if (dy < -105 && canAirChase) wantJump = true;
    } else if (dist > range.max) {
      moveX = Math.sign(dx);
      if (dy < -130 && canAirChase) wantJump = true;
    } else if (dist < range.min) {
      // Kite back for ranged weapons or micro-strafe for melee
      if (isMeleePreferred(player.weaponId)) {
        moveX = mem.strafeDir * 0.6;
      } else {
        moveX = -Math.sign(dx) * (isEasy ? 0.45 : 0.9);
      }
    } else {
      // Maintain ideal band with lively strafing
      moveX = mem.strafeDir * (isHard ? 0.95 : 0.65);
      if (dy < -135 && canAirChase && Math.random() < (isHard ? 0.08 : 0.025)) {
        wantJump = true;
      }
    }

    // Drop through oneway platforms to pressure enemy below
    if (
      player.grounded &&
      currentPlat?.kind === 'oneway' &&
      dy > 95 &&
      Math.abs(dx) < 220 &&
      (isHard || (!isEasy && Math.random() < 0.025))
    ) {
      wantDrop = true;
    }

    // Edge safety check (don't blindly walk off into hazards)
    if (player.grounded && Math.abs(moveX) > 0.2 && !hasSolidGroundAhead(player, Math.sign(moveX), state)) {
      if (isHard && dy < -30 && player.status.jumpsRemaining > 0) {
        wantJump = true;
      } else if (!isEasy) {
        // Flip back onto platform instead of walking into blight/water
        moveX = -moveX;
        mem.strafeDir = mem.strafeDir === 1 ? -1 : 1;
      }
    }

    // Jump occasionally if target is firing fast or to stay evasive
    if (
      isHard &&
      player.grounded &&
      mem.jumpCooldown <= 0 &&
      Math.random() < 0.02
    ) {
      wantJump = true;
    }
  }

  // Flip horizontal input back if confused by Reverse card? Bots still try to play authentically
  inp.moveX = clamp(moveX, -1, 1);
  inp.moveY = wantDrop ? 1 : wantHoldJump ? -0.8 : 0;
  inp.dropThrough = wantDrop;

  const inHawkDomain =
    state.activeDomain?.weaponId === 'hawkman_mace' &&
    state.activeDomain.casterId === player.id;
  const engineJumpReady = (player.status.jumpCooldown ?? 0) <= 0;
  const hazardUrgent = dangerLow && player.y > hazardTopY - 70 && player.vy > -200;
  const airJumpAllowed =
    player.grounded ||
    player.coyoteTimer > 0 ||
    (player.status.jumpsRemaining > 0 && (player.vy > -120 || hazardUrgent)) ||
    (inHawkDomain && player.vy > -100);

  if (wantJump && mem.jumpCooldown <= 0 && engineJumpReady && airJumpAllowed) {
    inp.jumpPressed = true;
    const baseCd = inHawkDomain ? 0.18 : JUMP_COOLDOWN_SEC;
    mem.jumpCooldown = isHard ? baseCd : isEasy ? baseCd + 0.2 : baseCd + 0.06;
  }
  inp.jumpHeld = wantHoldJump || (!player.grounded && wantJump && player.vy < 0);

  // 3) Strict joystick aim output (aimX/aimY/aimActive/aimMagnitude)
  if (target) {
    const dist = Math.hypot(target.x - player.x, target.y - player.y);
    const projSpeed = estimateProjectileSpeed(player.weaponId);
    const flightTime = clamp(dist / Math.max(200, projSpeed), 0, 0.75) * leadScale;
    const predX = target.x + target.vx * flightTime;
    const predY = target.y + target.vy * flightTime * 0.65;

    const rawAngle = Math.atan2(predY - player.y, predX - player.x);
    const aimAngle = rawAngle + mem.jitterAngle;

    inp.aimX = Math.cos(aimAngle);
    inp.aimY = Math.sin(aimAngle);
    inp.aimActive = true;
    inp.aimMagnitude = clamp(isHard ? 0.96 : isEasy ? 0.78 : 0.88, 0, 1);

    // Attack / ability firing logic
    const canAct =
      player.status.frozenTimer <= 0 &&
      player.status.bubbledTimer <= 0;

    if (canAct && mem.abilityCooldown <= 0 && player.abilityCooldown <= 0) {
      const range = desiredRange(player.weaponId);
      const inCastWindow = isMeleePreferred(player.weaponId)
        ? dist < range.max * 1.35
        : dist < (isHard ? 1050 : 880);

      if (inCastWindow) {
        inp.abilityTriggered = true;
        inp.attackTriggered = true;
        inp.attackHeld = true;
        mem.abilityCooldown = isEasy
          ? 0.65 + Math.random() * 0.5
          : isHard
            ? 0.12 + Math.random() * 0.12
            : 0.28 + Math.random() * 0.24;
      }
    } else if (canAct && player.attackCooldown <= 0 && dist < 135) {
      inp.attackTriggered = true;
      inp.attackHeld = true;
    }

    // 4) Domain Expansion activation logic
    if (player.domainCharge >= DOMAIN_MAX_CHARGE && !state.activeDomain && canAct) {
      mem.domainDelayTimer += safeDt;
      if (isHard) {
        // Immediate Domain activation on hard
        inp.domainTriggered = true;
        mem.domainDelayTimer = 0;
      } else if (!isEasy) {
        if (mem.domainDelayTimer >= 0.9 && dist < 680) {
          inp.domainTriggered = true;
          mem.domainDelayTimer = 0;
        }
      } else {
        // Easy rarely triggers Domain
        if (mem.domainDelayTimer >= 4.2 && Math.random() < 0.08) {
          inp.domainTriggered = true;
          mem.domainDelayTimer = 0;
        }
      }
    } else {
      mem.domainDelayTimer = 0;
    }

    // Continuous spray weapons keep attackHeld active
    if (player.weaponId === 'watergun_tritank' && dist < 560 && canAct) {
      inp.attackHeld = true;
      if (isHard || !isEasy) {
        inp.abilityTriggered = player.abilityCooldown <= 0;
      }
    }

    mem.targetId = target.id;
  } else {
    const idleAngle = player.facing === 1 ? 0 : Math.PI;
    inp.aimX = Math.cos(idleAngle);
    inp.aimY = Math.sin(idleAngle);
    inp.aimActive = false;
    inp.aimMagnitude = 0;
    mem.domainDelayTimer = 0;
  }
}
