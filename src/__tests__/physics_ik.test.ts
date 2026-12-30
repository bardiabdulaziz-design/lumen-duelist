import { describe, expect, it } from 'vitest';
import {
  DOMAIN_DMG_DEALT_RATE,
  DOMAIN_DMG_TAKEN_RATE,
  DOMAIN_KO_BONUS,
  FIXED_DT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../constants';
import { createDefaultSettings, createInitialGameState } from '../engine/GameLoop';
import { applyDamage, stepPlayerPhysics } from '../engine/Physics';
import { createStickmanRig, solveTwoBoneIK, updateStickmanRig } from '../engine/StickmanRig';
import { updateMapSimulation } from '../maps/mapSimulation';
import type { MapId, PlayerState, SoundEvent, Vec2 } from '../types';

function assertFiniteVec(v: Vec2): void {
  expect(Number.isFinite(v.x)).toBe(true);
  expect(Number.isFinite(v.y)).toBe(true);
}

function makePlayingState(mapId: MapId) {
  const settings = createDefaultSettings();
  settings.mapId = mapId;
  settings.mode = 'ffa';
  settings.slots[0].control = 'human';
  settings.slots[1].control = 'bot_normal';
  settings.slots[2].control = 'bot_normal';
  settings.slots[3].control = 'bot_normal';
  const state = createInitialGameState(settings);
  state.phase = 'playing';
  for (const p of state.players) {
    p.status.invulnTimer = 0;
  }
  return state;
}

describe('solveTwoBoneIK', () => {
  it('never outputs NaN or Infinity across zero, negative, huge, and boundary targets', () => {
    const cases: Array<{ root: Vec2; target: Vec2; l1: number; l2: number; bend: 1 | -1 }> = [
      { root: { x: 0, y: 0 }, target: { x: 0, y: 0 }, l1: 16, l2: 16, bend: 1 },
      { root: { x: 0, y: 0 }, target: { x: 0, y: 0 }, l1: 13, l2: 13, bend: -1 },
      { root: { x: -50, y: -30 }, target: { x: -50, y: -30 }, l1: 16, l2: 16, bend: 1 },
      { root: { x: 10, y: 20 }, target: { x: -120, y: -240 }, l1: 16, l2: 16, bend: -1 },
      { root: { x: 0, y: 0 }, target: { x: 1e20, y: -1e20 }, l1: 16, l2: 16, bend: 1 },
      { root: { x: 0, y: 0 }, target: { x: -1e20, y: 1e20 }, l1: 13, l2: 13, bend: -1 },
      { root: { x: 100, y: 100 }, target: { x: 132, y: 100 }, l1: 16, l2: 16, bend: 1 },
      { root: { x: 100, y: 100 }, target: { x: 131.999, y: 100 }, l1: 16, l2: 16, bend: -1 },
      { root: { x: 100, y: 100 }, target: { x: 100, y: 100.0001 }, l1: 16, l2: 16, bend: 1 },
      { root: { x: 100, y: 100 }, target: { x: 100, y: 98 }, l1: 18, l2: 12, bend: -1 },
      { root: { x: Number.NaN, y: Number.POSITIVE_INFINITY }, target: { x: Number.NaN, y: -5 }, l1: 0, l2: -10, bend: 1 },
    ];

    for (const c of cases) {
      const res = solveTwoBoneIK(c.root, c.target, c.l1, c.l2, c.bend);
      assertFiniteVec(res.joint);
      assertFiniteVec(res.end);
    }
  });

  it('preserves exact two-bone arm and leg segment lengths', () => {
    const root = { x: 200, y: 300 };
    const targets: Vec2[] = [
      { x: 214, y: 318 },
      { x: 222, y: 294 },
      { x: 182, y: 312 },
      { x: 232, y: 300 }, // exact boundary
      { x: 350, y: 350 }, // beyond reach
    ];

    const lengths: Array<[number, number]> = [
      [16, 16], // leg
      [13, 13], // arm
    ];

    for (const [l1, l2] of lengths) {
      for (const target of targets) {
        const { joint, end } = solveTwoBoneIK(root, target, l1, l2, 1);
        const seg1 = Math.hypot(joint.x - root.x, joint.y - root.y);
        const seg2 = Math.hypot(end.x - joint.x, end.y - joint.y);
        expect(seg1).toBeCloseTo(l1, 2);
        expect(seg2).toBeCloseTo(l2, 2);
      }
    }
  });
});

describe('createStickmanRig & updateStickmanRig', () => {
  it('keeps all joints and 5-node Verlet scarf finite over 120 ticks at stormMultiplier = 4', () => {
    const state = makePlayingState('nibel_canopy');
    const player = state.players[0];
    player.rig = createStickmanRig(player.x, player.y, 1);
    expect(player.rig.scarfNodes).toHaveLength(5);
    expect(player.rig.scarfPrev).toHaveLength(5);

    const stormMultiplier = 4;
    for (let tick = 0; tick < 120; tick++) {
      player.x = 400 + Math.sin(tick * 0.15) * 260;
      player.y = 320 + Math.cos(tick * 0.2) * 80;
      player.vx = Math.cos(tick * 0.15) * 420;
      player.vy = -Math.sin(tick * 0.2) * 300;
      player.aimAngle = tick * 0.1;
      player.grounded = tick % 3 === 0;
      updateStickmanRig(player, state.platforms, FIXED_DT, tick * FIXED_DT, stormMultiplier);

      const rig = player.rig;
      [
        rig.hip,
        rig.shoulder,
        rig.head,
        rig.kneeL,
        rig.kneeR,
        rig.footL,
        rig.footR,
        rig.elbowL,
        rig.elbowR,
        rig.handL,
        rig.handR,
        rig.weaponTip,
      ].forEach(assertFiniteVec);

      expect(rig.scarfNodes).toHaveLength(5);
      expect(rig.scarfPrev).toHaveLength(5);
      rig.scarfNodes.forEach(assertFiniteVec);
      rig.scarfPrev.forEach(assertFiniteVec);
      expect(Number.isFinite(rig.squashX)).toBe(true);
      expect(Number.isFinite(rig.squashY)).toBe(true);
      expect(Number.isFinite(rig.bodyLean)).toBe(true);
    }
  });
});

describe('Map dynamic simulation', () => {
  it('moonlit_lagoon buoyant rafts dip under downward velocity and spring back', () => {
    const state = makePlayingState('moonlit_lagoon');
    const raft = state.platforms.find((p) => p.kind === 'raft');
    expect(raft).toBeDefined();
    if (!raft) return;

    const baseY = raft.buoyancyBaseY;
    raft.buoyancyVelY = 260;

    let maxY = raft.y;
    for (let i = 0; i < 20; i++) {
      state.time += FIXED_DT;
      updateMapSimulation(state, FIXED_DT);
      if (raft.y > maxY) maxY = raft.y;
    }
    expect(maxY).toBeGreaterThan(baseY + 8);

    // Let damped spring settle back near buoyancyBaseY
    for (let i = 0; i < 160; i++) {
      state.time += FIXED_DT;
      updateMapSimulation(state, FIXED_DT);
    }
    expect(Math.abs(raft.y - baseY)).toBeLessThan(18);
  });

  it('frostpeak_crossing crumbling ice shatters after 1.2s and respawns after 5.0s', () => {
    const state = makePlayingState('frostpeak_crossing');
    const crumble = state.platforms.find((p) => p.kind === 'crumble');
    expect(crumble).toBeDefined();
    if (!crumble) return;

    expect(crumble.active).toBe(true);
    crumble.cracked = true;

    // 1.1s: still active
    for (let i = 0; i < 66; i++) {
      state.time += FIXED_DT;
      updateMapSimulation(state, FIXED_DT);
    }
    expect(crumble.active).toBe(true);

    // Reach ~1.25s total: shatters
    for (let i = 0; i < 10; i++) {
      state.time += FIXED_DT;
      updateMapSimulation(state, FIXED_DT);
    }
    expect(crumble.active).toBe(false);
    expect(crumble.respawnTimer).toBeGreaterThan(4.5);

    // Advance 4.6s: still shattered
    for (let i = 0; i < 276; i++) {
      state.time += FIXED_DT;
      updateMapSimulation(state, FIXED_DT);
    }
    expect(crumble.active).toBe(false);

    // Advance past 5.0s total: respawns intact
    for (let i = 0; i < 35; i++) {
      state.time += FIXED_DT;
      updateMapSimulation(state, FIXED_DT);
    }
    expect(crumble.active).toBe(true);
    expect(crumble.cracked).toBe(false);
    expect(crumble.crumbleTimer).toBe(0);
  });

  it('skybridge_caravan barges move smoothly and wrap around left boundary', () => {
    const state = makePlayingState('skybridge_caravan');
    const barge = state.platforms.find((p) => p.kind === 'barge');
    expect(barge).toBeDefined();
    if (!barge) return;

    barge.x = -219;
    state.time += FIXED_DT;
    updateMapSimulation(state, FIXED_DT);
    expect(barge.vx).toBeLessThan(0);
    // Wrapped cleanly to far right side instead of disappearing off-screen
    expect(barge.x).toBeGreaterThan(WORLD_WIDTH * 0.9);
    expect(barge.x).toBeLessThan(WORLD_WIDTH + 100);
  });

  it('astral_sanctuary rotating wheel updates 8 segments around (800, 460) radius 215', () => {
    const state = makePlayingState('astral_sanctuary');
    const segments = state.platforms.filter((p) => p.kind === 'wheel_segment');
    expect(segments).toHaveLength(8);

    const initialPositions = segments.map((s) => ({ x: s.x, y: s.y }));
    state.time = 1.0;
    updateMapSimulation(state, FIXED_DT);

    segments.forEach((seg, idx) => {
      const cx = seg.x + seg.w * 0.5;
      const cy = seg.y + seg.h * 0.5;
      const dist = Math.hypot(cx - 800, cy - 460);
      expect(dist).toBeCloseTo(215, 1);
      expect(Math.hypot(seg.x - initialPositions[idx].x, seg.y - initialPositions[idx].y)).toBeGreaterThan(10);
    });
  });

  it('kuros_caldera center-anchored updraft lifts players upward (y decreases)', () => {
    const state = makePlayingState('kuros_caldera');
    const updraft = state.props.find((p) => p.id === 'caldera_updraft_center');
    expect(updraft).toBeDefined();
    if (!updraft) return;

    const player = state.players[0];
    player.x = updraft.x;
    player.y = updraft.y;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;

    const startY = player.y;
    const sounds: SoundEvent[] = [];
    const deaths: Array<[PlayerState, string]> = [];
    for (let i = 0; i < 18; i++) {
      state.time += FIXED_DT;
      stepPlayerPhysics(player, state, FIXED_DT, (e) => sounds.push(e), (p, c) => deaths.push([p, c]));
    }
    expect(player.y).toBeLessThan(startY);
    expect(player.vy).toBeLessThan(0);
    expect(deaths).toHaveLength(0);
  });
});

describe('Hazards, ring-out & applyDamage', () => {
  it('triggers damage/KO on hazard contact and KO on ring-out', () => {
    const state = makePlayingState('nibel_canopy');
    const hazard = state.hazards[0];
    expect(hazard).toBeDefined();

    const p1 = state.players[0];
    const p2 = state.players[1];
    const killed: Array<{ id: number; cause: string }> = [];

    // Move p1 inside acid/hazard zone
    p1.x = hazard.x + hazard.w * 0.5;
    p1.y = hazard.y + 40;
    p1.vy = 100;
    p1.hp = 10; // ensure lethal even for non-instant splash hazards
    stepPlayerPhysics(p1, state, FIXED_DT, () => {}, (v, c) => killed.push({ id: v.id, cause: c }));
    expect(p1.alive).toBe(false);
    expect(killed.some((k) => k.id === p1.id && k.cause === hazard.type)).toBe(true);

    // Move p2 out of bounds for ring-out
    p2.x = WORLD_WIDTH + 220;
    p2.y = WORLD_HEIGHT * 0.4;
    stepPlayerPhysics(p2, state, FIXED_DT, () => {}, (v, c) => killed.push({ id: v.id, cause: c }));
    expect(p2.alive).toBe(false);
    expect(killed.some((k) => k.id === p2.id && k.cause === 'ring_out')).toBe(true);
  });

  it('awards Domain charge (1.2x dealt, 0.3x taken, +45 KO bonus) and respects invulnTimer', () => {
    const state = makePlayingState('nibel_canopy');
    const attacker = state.players[0];
    const target = state.players[1];
    attacker.domainCharge = 0;
    target.domainCharge = 0;
    target.hp = 100;

    // invulnTimer blocks normal hit
    target.status.invulnTimer = 0.25;
    const blocked = applyDamage(state, target, 20, 100, -50, attacker.id, 'test');
    expect(blocked).toBe(false);
    expect(target.hp).toBe(100);
    expect(attacker.domainCharge).toBe(0);
    expect(target.domainCharge).toBe(0);

    // Clear invuln and apply 20 dmg
    target.status.invulnTimer = 0;
    const applied = applyDamage(state, target, 20, 100, -50, attacker.id, 'test');
    expect(applied).toBe(true);
    expect(target.hp).toBe(80);
    expect(attacker.domainCharge).toBeCloseTo(20 * DOMAIN_DMG_DEALT_RATE, 4);
    expect(target.domainCharge).toBeCloseTo(20 * DOMAIN_DMG_TAKEN_RATE, 4);
    expect(target.status.invulnTimer).toBeGreaterThan(0);

    // Apply lethal hit ignoring invuln to verify +45 KO bonus (capped at 100)
    attacker.domainCharge = 10;
    target.status.invulnTimer = 0;
    const koApplied = applyDamage(state, target, 80, 120, -100, attacker.id, 'ko_test', true);
    expect(koApplied).toBe(true);
    expect(target.alive).toBe(false);
    expect(attacker.kills).toBe(1);
    const expectedCharge = Math.min(100, 10 + 80 * DOMAIN_DMG_DEALT_RATE + DOMAIN_KO_BONUS);
    expect(attacker.domainCharge).toBeCloseTo(expectedCharge, 4);

    // Non-capped KO check with smaller finishing blow
    const victim2 = state.players[2];
    const attacker2 = state.players[3];
    attacker2.domainCharge = 0;
    victim2.hp = 10;
    victim2.status.invulnTimer = 0;
    applyDamage(state, victim2, 10, 0, -50, attacker2.id, 'finisher');
    expect(victim2.alive).toBe(false);
    expect(attacker2.domainCharge).toBeCloseTo(10 * DOMAIN_DMG_DEALT_RATE + DOMAIN_KO_BONUS, 4);
  });
});
