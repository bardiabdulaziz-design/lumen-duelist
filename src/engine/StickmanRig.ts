import { PLAYER_MOVE_SPEED } from '../constants';
import { sampleWind } from '../render/windField';
import type { Platform, PlayerState, StickmanRigState, Vec2, WeaponId } from '../types';

const SCARF_NODE_COUNT = 5;
const SCARF_SEG_LEN = 9.5;
const SCARF_MAX_STRETCH = 120;
const SCARF_GRAVITY = 210;
const SCARF_DRAG = 0.88;

const THIGH_LEN = 16;
const SHIN_LEN = 16;
const UPPER_ARM_LEN = 13;
const FORE_ARM_LEN = 13;
const TORSO_LEN = 21;
const NECK_LEN = 10;

interface RigDynamics {
  squashVelX: number;
  squashVelY: number;
  recoil: number;
  swingOffset: number;
  prevAttackCd: number;
  prevAbilityCd: number;
  swingDir: 1 | -1;
}

const rigDynamicsMap = new WeakMap<StickmanRigState, RigDynamics>();

function getDynamics(rig: StickmanRigState): RigDynamics {
  let dyn = rigDynamicsMap.get(rig);
  if (!dyn) {
    dyn = {
      squashVelX: 0,
      squashVelY: 0,
      recoil: 0,
      swingOffset: 0,
      prevAttackCd: 0,
      prevAbilityCd: 0,
      swingDir: 1,
    };
    rigDynamicsMap.set(rig, dyn);
  }
  return dyn;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

function weaponReach(weaponId: WeaponId): number {
  switch (weaponId) {
    case 'vibranium_spear':
    case 'aquaman_trident':
    case 'fantasy_scythe':
      return 46;
    case 'fantasy_battleaxe':
    case 'stormbreaker':
      return 38;
    case 'hawkman_mace':
    case 'mjolnir':
      return 30;
    case 'hawkeye_bow':
      return 26;
    case 'uno_deck':
    case 'cap_shield':
    case 'sling_ring':
    case 'green_lantern_ring':
    case 'watergun_tritank':
    case 'watergun_vortex':
      return 24;
    case 'infinity_gauntlet':
    case 'iron_man_repulsors':
    case 'panther_claws':
    case 'ten_rings':
    default:
      return 18;
  }
}

/**
 * Analytically solves a 2-bone inverse kinematics chain with strict distance
 * and acos domain clamping so NaN or Infinity is mathematically impossible.
 */
export function solveTwoBoneIK(
  root: Vec2,
  target: Vec2,
  l1: number,
  l2: number,
  bendDir: 1 | -1
): { joint: Vec2; end: Vec2 } {
  const rx = finiteOr(root?.x, 0);
  const ry = finiteOr(root?.y, 0);
  const safeL1 = Math.max(0.001, Math.min(1000, Math.abs(finiteOr(l1, 1))));
  const safeL2 = Math.max(0.001, Math.min(1000, Math.abs(finiteOr(l2, 1))));
  const dir: 1 | -1 = bendDir === -1 ? -1 : 1;

  const rawTx = target?.x;
  const rawTy = target?.y;
  const tx = Number.isFinite(rawTx) ? rawTx : rx + safeL1;
  const ty = Number.isFinite(rawTy) ? rawTy : ry;

  const dx = tx - rx;
  const dy = ty - ry;
  const rawDist = Math.hypot(dx, dy);
  const safeRawDist = Number.isFinite(rawDist) ? rawDist : safeL1 + safeL2;

  const maxReach = Math.max(0.002, safeL1 + safeL2 - 0.001);
  const dist = Math.min(Math.max(safeRawDist, 0.001), maxReach);

  const baseAngle = safeRawDist > 1e-6 ? Math.atan2(dy, dx) : 0;
  const rawCos = (safeL1 * safeL1 + dist * dist - safeL2 * safeL2) / (2 * safeL1 * dist);
  const clampedCos = Math.max(-1, Math.min(1, Number.isFinite(rawCos) ? rawCos : 1));
  const alpha = Math.acos(clampedCos);
  const jointAngle = baseAngle + dir * alpha;

  const jx = finiteOr(rx + Math.cos(jointAngle) * safeL1, rx + safeL1);
  const jy = finiteOr(ry + Math.sin(jointAngle) * safeL1, ry);
  const ex = finiteOr(rx + Math.cos(baseAngle) * dist, rx + dist);
  const ey = finiteOr(ry + Math.sin(baseAngle) * dist, ry);

  return {
    joint: { x: jx, y: jy },
    end: { x: ex, y: ey },
  };
}

export function createStickmanRig(x: number, y: number, facing: 1 | -1 = 1): StickmanRigState {
  const sx = finiteOr(x, 0);
  const sy = finiteOr(y, 0);
  const f: 1 | -1 = facing === -1 ? -1 : 1;

  const hip = { x: sx, y: sy + 4 };
  const shoulder = { x: sx, y: sy - 17 };
  const head = { x: sx, y: sy - 27 };
  const neck = { x: sx - f * 2, y: sy - 21 };

  const scarfNodes: Vec2[] = [];
  const scarfPrev: Vec2[] = [];
  for (let i = 0; i < SCARF_NODE_COUNT; i++) {
    const nx = neck.x - f * i * SCARF_SEG_LEN;
    const ny = neck.y + i * 2;
    scarfNodes.push({ x: nx, y: ny });
    scarfPrev.push({ x: nx, y: ny });
  }

  return {
    hip,
    shoulder,
    head,
    kneeL: { x: sx - f * 3, y: sy + 19 },
    kneeR: { x: sx + f * 5, y: sy + 19 },
    footL: { x: sx - f * 9, y: sy + 34 },
    footR: { x: sx + f * 9, y: sy + 34 },
    elbowL: { x: sx - f * 10, y: sy - 8 },
    elbowR: { x: sx + f * 10, y: sy - 8 },
    handL: { x: sx - f * 16, y: sy - 1 },
    handR: { x: sx + f * 20, y: sy - 13 },
    weaponTip: { x: sx + f * 44, y: sy - 13 },
    squashX: 1,
    squashY: 1,
    scarfNodes,
    scarfPrev,
    walkPhase: 0,
    facing: f,
    bodyLean: 0,
  };
}

export function triggerSquash(rig: StickmanRigState, sx: number, sy: number): void {
  rig.squashX = clamp(sx, 0.55, 1.55);
  rig.squashY = clamp(sy, 0.55, 1.55);
  const dyn = getDynamics(rig);
  dyn.squashVelX = 0;
  dyn.squashVelY = 0;
}

function samplePlatformSurfaceY(x: number, expectedFootY: number, platforms: Platform[]): number {
  let bestY = expectedFootY;
  let bestDist = 14;

  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!p.active) continue;

    if (p.kind === 'wheel_segment') {
      const cx = p.x + p.w * 0.5;
      const cy = p.y + p.h * 0.5;
      const cos = Math.cos(-p.angle);
      const sin = Math.sin(-p.angle);
      const lx = (x - cx) * cos - (expectedFootY - cy) * sin;
      if (Math.abs(lx) <= p.w * 0.5 + 4) {
        const topLocalY = -p.h * 0.5;
        const wy = cy + lx * Math.sin(p.angle) + topLocalY * Math.cos(p.angle);
        const dist = Math.abs(wy - expectedFootY);
        if (dist < bestDist) {
          bestDist = dist;
          bestY = wy;
        }
      }
      continue;
    }

    if (x < p.x - 4 || x > p.x + p.w + 4) continue;
    let surfaceY = p.y;
    if (p.kind === 'raft' && p.tiltAngle !== 0) {
      const cx = p.x + p.w * 0.5;
      surfaceY = p.y + Math.sin(p.tiltAngle) * (x - cx);
    }
    const dist = Math.abs(surfaceY - expectedFootY);
    if (dist < bestDist) {
      bestDist = dist;
      bestY = surfaceY;
    }
  }

  return bestY;
}

function ensureScarfNodes(rig: StickmanRigState, anchor: Vec2, facing: 1 | -1): void {
  if (!Array.isArray(rig.scarfNodes) || rig.scarfNodes.length !== SCARF_NODE_COUNT) {
    rig.scarfNodes = [];
    rig.scarfPrev = [];
    for (let i = 0; i < SCARF_NODE_COUNT; i++) {
      const nx = anchor.x - facing * i * SCARF_SEG_LEN;
      const ny = anchor.y + i * 1.5;
      rig.scarfNodes.push({ x: nx, y: ny });
      rig.scarfPrev.push({ x: nx, y: ny });
    }
    return;
  }
  if (!Array.isArray(rig.scarfPrev) || rig.scarfPrev.length !== SCARF_NODE_COUNT) {
    rig.scarfPrev = rig.scarfNodes.map((n) => ({
      x: finiteOr(n.x, anchor.x),
      y: finiteOr(n.y, anchor.y),
    }));
  }
}

export function updateStickmanRig(
  player: PlayerState,
  platforms: Platform[],
  dt: number,
  time: number,
  windMultiplier = 1
): void {
  const safeDt = clamp(dt, 0.0001, 0.05);
  const safeTime = finiteOr(time, 0);
  const safeWindMult = clamp(windMultiplier, 0, 8);
  const rig = player.rig;
  const dyn = getDynamics(rig);
  const px = finiteOr(player.x, 800);
  const py = finiteOr(player.y, 450);
  const vx = finiteOr(player.vx, 0);
  const vy = finiteOr(player.vy, 0);
  const facing: 1 | -1 = player.facing === -1 ? -1 : 1;
  rig.facing = facing;

  // Spring-damped squash & stretch returning smoothly to 1.0
  const stiffness = 240;
  const damping = 18;
  dyn.squashVelX += ((1 - rig.squashX) * stiffness - dyn.squashVelX * damping) * safeDt;
  dyn.squashVelY += ((1 - rig.squashY) * stiffness - dyn.squashVelY * damping) * safeDt;
  rig.squashX = clamp(rig.squashX + dyn.squashVelX * safeDt, 0.55, 1.55);
  rig.squashY = clamp(rig.squashY + dyn.squashVelY * safeDt, 0.55, 1.55);

  // Detect fresh attack / ability cooldown spikes to kick recoil & swing impulse
  const atkCd = finiteOr(player.attackCooldown, 0);
  const abiCd = finiteOr(player.abilityCooldown, 0);
  if (atkCd > dyn.prevAttackCd + 0.05) {
    dyn.swingDir = dyn.swingDir === 1 ? -1 : 1;
    dyn.swingOffset = dyn.swingDir * 0.65;
    dyn.recoil = 7;
  }
  if (abiCd > dyn.prevAbilityCd + 0.08) {
    dyn.recoil = 11;
    dyn.swingOffset = -0.35 * facing;
  }
  dyn.prevAttackCd = atkCd;
  dyn.prevAbilityCd = abiCd;

  const impulseDecay = Math.exp(-15 * safeDt);
  dyn.recoil *= impulseDecay;
  dyn.swingOffset *= impulseDecay;

  // Velocity-based body lean
  const aimAngle = finiteOr(player.aimAngle, facing === 1 ? 0 : Math.PI);
  const speedRatio = clamp(vx / Math.max(1, PLAYER_MOVE_SPEED), -1.4, 1.4);
  const targetLean = clamp(
    speedRatio * 0.26 + (player.aiming ? Math.cos(aimAngle) * 0.08 : 0),
    -0.38,
    0.38
  );
  const leanAlpha = 1 - Math.exp(-12 * safeDt);
  rig.bodyLean = finiteOr(rig.bodyLean + (targetLean - rig.bodyLean) * leanAlpha, 0);

  // Gait phase and torso bob
  const speedAbs = Math.abs(vx);
  let breathBob = Math.sin(safeTime * 3.4 + player.id * 1.3) * 1.5;
  if (player.grounded && speedAbs > 20) {
    rig.walkPhase = (rig.walkPhase + speedAbs * 0.038 * safeDt) % (Math.PI * 200);
    breathBob = Math.abs(Math.sin(rig.walkPhase)) * -3.5 * clamp(speedAbs / PLAYER_MOVE_SPEED, 0.25, 1);
  } else if (!player.grounded) {
    rig.walkPhase += safeDt * 2.5;
    breathBob = clamp(vy / 900, -1, 1) * 2.0;
  }

  // Spine joints (hip -> shoulder -> head)
  const sqX = rig.squashX;
  const sqY = rig.squashY;
  const feetBaselineY = py + player.height * 0.5;
  const hipX = px + Math.sin(rig.bodyLean) * -2;
  const hipY = feetBaselineY - 30 * sqY + breathBob;
  const sinL = Math.sin(rig.bodyLean);
  const cosL = Math.cos(rig.bodyLean);

  rig.hip = { x: finiteOr(hipX, px), y: finiteOr(hipY, py + 4) };
  rig.shoulder = {
    x: finiteOr(rig.hip.x + sinL * TORSO_LEN * sqY, px),
    y: finiteOr(rig.hip.y - cosL * TORSO_LEN * sqY, py - 17),
  };
  rig.head = {
    x: finiteOr(rig.shoulder.x + sinL * NECK_LEN * sqY, px),
    y: finiteOr(rig.shoulder.y - cosL * NECK_LEN * sqY, py - 27),
  };

  // Foot targets + 2-bone leg IK
  let targetFootL: Vec2;
  let targetFootR: Vec2;

  if (player.grounded) {
    if (speedAbs > 20) {
      const moveFactor = clamp(speedAbs / PLAYER_MOVE_SPEED, 0, 1.2);
      const stride = (9 + 11 * moveFactor) * sqX;
      const lift = 6 + 6 * moveFactor;
      const phL = rig.walkPhase;
      const phR = rig.walkPhase + Math.PI;
      const lx = px + Math.cos(phL) * stride;
      const rx = px + Math.cos(phR) * stride;
      const liftL = Math.max(0, Math.sin(phL)) * lift;
      const liftR = Math.max(0, Math.sin(phR)) * lift;
      const gY_L = samplePlatformSurfaceY(lx, feetBaselineY, platforms);
      const gY_R = samplePlatformSurfaceY(rx, feetBaselineY, platforms);
      targetFootL = { x: lx, y: gY_L - liftL };
      targetFootR = { x: rx, y: gY_R - liftR };
    } else {
      const stance = 8.5 * sqX;
      const lx = px - facing * stance;
      const rx = px + facing * stance;
      targetFootL = { x: lx, y: samplePlatformSurfaceY(lx, feetBaselineY, platforms) };
      targetFootR = { x: rx, y: samplePlatformSurfaceY(rx, feetBaselineY, platforms) };
    }
  } else {
    // Athletic tucked pose in air
    const airRatio = clamp(vy / 520, -1, 1);
    if (player.status.whirlTimer > 0) {
      const spinX = Math.sin(safeTime * 22) * 10;
      targetFootL = { x: px - spinX - 4, y: rig.hip.y + 25 };
      targetFootR = { x: px + spinX + 4, y: rig.hip.y + 22 };
    } else if (airRatio < 0) {
      // Rising: lead knee tucked forward, trail foot swept back
      targetFootL = { x: px - facing * 10, y: rig.hip.y + 26 };
      targetFootR = { x: px + facing * 9, y: rig.hip.y + 17 };
    } else {
      // Falling: wider braced landing anticipation
      targetFootL = { x: px - facing * 8, y: rig.hip.y + 29 };
      targetFootR = { x: px + facing * 10, y: rig.hip.y + 27 };
    }
  }

  // Knee bends forward in facing direction: +x is right, +y is down => right bend is -1, left bend is +1
  const kneeBend: 1 | -1 = facing === 1 ? -1 : 1;
  const legL = solveTwoBoneIK(rig.hip, targetFootL, THIGH_LEN * sqY, SHIN_LEN * sqY, kneeBend);
  const legR = solveTwoBoneIK(rig.hip, targetFootR, THIGH_LEN * sqY, SHIN_LEN * sqY, kneeBend);
  rig.kneeL = legL.joint;
  rig.footL = legL.end;
  rig.kneeR = legR.joint;
  rig.footR = legR.end;

  // Weapon arm (right/lead arm) tracks exact aimAngle + recoil/swing impulse
  const aimDirAngle =
    player.status.whirlTimer > 0 ? aimAngle + safeTime * 26 : aimAngle + dyn.swingOffset;
  const armCos = Math.cos(aimDirAngle);
  const armSin = Math.sin(aimDirAngle);
  const leadReach = 22.5 - dyn.recoil * 0.6 + (player.aiming ? 2.5 : 0);
  const targetHandR: Vec2 = {
    x: rig.shoulder.x + armCos * leadReach,
    y: rig.shoulder.y + armSin * leadReach,
  };
  // Elbow bends downward relative to aim direction
  const elbowBendR: 1 | -1 = armCos >= 0 ? 1 : -1;
  const armR = solveTwoBoneIK(rig.shoulder, targetHandR, UPPER_ARM_LEN, FORE_ARM_LEN, elbowBendR);
  rig.elbowR = armR.joint;
  rig.handR = armR.end;

  // Off-hand balance arm
  let targetHandL: Vec2;
  if (player.weaponId === 'hawkeye_bow' && player.aiming) {
    // Draw bowstring back opposite aimAngle
    targetHandL = {
      x: rig.shoulder.x - armCos * 12,
      y: rig.shoulder.y - armSin * 12 + 2,
    };
  } else if (player.grounded && speedAbs > 25) {
    const oppSwing = -Math.cos(rig.walkPhase) * 14;
    targetHandL = {
      x: rig.shoulder.x + oppSwing - facing * 5,
      y: rig.shoulder.y + 16,
    };
  } else {
    targetHandL = {
      x: rig.shoulder.x - facing * 14 - armCos * 3,
      y: rig.shoulder.y + 14 - clamp(vy / 800, -1, 1) * 5,
    };
  }
  const elbowBendL: 1 | -1 = targetHandL.x >= rig.shoulder.x ? 1 : -1;
  const armL = solveTwoBoneIK(rig.shoulder, targetHandL, UPPER_ARM_LEN, FORE_ARM_LEN, elbowBendL);
  rig.elbowL = armL.joint;
  rig.handL = armL.end;

  // Weapon tip along exact aim direction
  const reach = weaponReach(player.weaponId);
  rig.weaponTip = {
    x: finiteOr(rig.handR.x + armCos * reach, rig.handR.x + facing * reach),
    y: finiteOr(rig.handR.y + armSin * reach, rig.handR.y),
  };

  // 5-node Verlet spirit scarf pinned at neck
  const scarfAnchor: Vec2 = {
    x: rig.shoulder.x * 0.55 + rig.head.x * 0.45 - facing * 2.5,
    y: rig.shoulder.y * 0.55 + rig.head.y * 0.45,
  };
  ensureScarfNodes(rig, scarfAnchor, facing);

  const nodes = rig.scarfNodes;
  const prev = rig.scarfPrev;
  nodes[0].x = scarfAnchor.x;
  nodes[0].y = scarfAnchor.y;
  prev[0].x = scarfAnchor.x;
  prev[0].y = scarfAnchor.y;

  const dtSq = safeDt * safeDt;
  const dragStep = Math.pow(SCARF_DRAG, safeDt * 60);

  for (let i = 1; i < SCARF_NODE_COUNT; i++) {
    const n = nodes[i];
    const p = prev[i];
    if (
      !Number.isFinite(n.x) ||
      !Number.isFinite(n.y) ||
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.y) ||
      Math.hypot(n.x - scarfAnchor.x, n.y - scarfAnchor.y) > SCARF_MAX_STRETCH
    ) {
      n.x = scarfAnchor.x - facing * i * SCARF_SEG_LEN;
      n.y = scarfAnchor.y + i * 1.5;
      p.x = n.x;
      p.y = n.y;
      continue;
    }

    const velX = clamp((n.x - p.x) * dragStep, -22, 22);
    const velY = clamp((n.y - p.y) * dragStep, -22, 22);
    p.x = n.x;
    p.y = n.y;

    const wind = sampleWind(n.x, n.y, safeTime, safeWindMult);
    const wx = clamp(finiteOr(wind?.x, 0), -12, 12);
    const wy = clamp(finiteOr(wind?.y, 0), -8, 8);

    // Gentle breeze trails behind facing + motion + layered world wind
    const ax = wx * 240 - facing * 155 - clamp(vx, -500, 500) * 0.55;
    const ay = wy * 150 + SCARF_GRAVITY - clamp(vy, -500, 500) * 0.25;

    n.x = finiteOr(n.x + velX + ax * dtSq, scarfAnchor.x - facing * i * SCARF_SEG_LEN);
    n.y = finiteOr(n.y + velY + ay * dtSq, scarfAnchor.y);
  }

  // Distance constraint relaxation (3 iterations)
  for (let iter = 0; iter < 3; iter++) {
    nodes[0].x = scarfAnchor.x;
    nodes[0].y = scarfAnchor.y;
    for (let i = 0; i < SCARF_NODE_COUNT - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (!Number.isFinite(dist) || dist < 0.0001) {
        b.x = a.x - facing * SCARF_SEG_LEN;
        b.y = a.y;
        continue;
      }
      const diff = (dist - SCARF_SEG_LEN) / dist;
      if (i === 0) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.35;
        a.y += dy * diff * 0.35;
        b.x -= dx * diff * 0.65;
        b.y -= dy * diff * 0.65;
      }
    }
  }

  // Final strict finite clamping for every scarf node
  for (let i = 0; i < SCARF_NODE_COUNT; i++) {
    const n = nodes[i];
    const p = prev[i];
    if (
      !Number.isFinite(n.x) ||
      !Number.isFinite(n.y) ||
      Math.hypot(n.x - scarfAnchor.x, n.y - scarfAnchor.y) > SCARF_MAX_STRETCH
    ) {
      n.x = scarfAnchor.x - facing * i * SCARF_SEG_LEN;
      n.y = scarfAnchor.y;
      p.x = n.x;
      p.y = n.y;
    }
  }
}
