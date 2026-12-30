import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MAX_JUMPS,
  DOMAIN_DMG_DEALT_RATE,
  DOMAIN_DMG_TAKEN_RATE,
  DOMAIN_KO_BONUS,
  FIXED_DT,
  GRAVITY_FALL,
  GRAVITY_RISE,
  JUMP_COOLDOWN_SEC,
  PLAYER_JUMP_SPEED,
  PLAYER_MOVE_SPEED,
  TERMINAL_FALL_VELOCITY,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../constants';
import { GameLoop, createDefaultSettings, createInitialGameState } from '../engine/GameLoop';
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

describe('v2 Movement, Triple Jump, Live Settings & Endless Mode', () => {
  it('lets players walk right through each other with zero horizontal pushback/separation', () => {
    const state = makePlayingState('nibel_canopy');
    const [p1, p2] = state.players;
    const plat = state.platforms.find((p) => p.w > 300) ?? state.platforms[0];
    expect(plat).toBeDefined();
    if (!plat) return;

    const standY = plat.y - p1.height * 0.5;
    p1.x = plat.x + plat.w * 0.5 - 40;
    p1.y = standY;
    p1.grounded = true;
    p1.vx = 0;
    p1.vy = 0;

    p2.x = plat.x + plat.w * 0.5;
    p2.y = standY;
    p2.grounded = true;
    p2.vx = 0;
    p2.vy = 0;

    const p2StartX = p2.x;
    p1.input.moveX = 1;
    p2.input.moveX = 0;

    for (let i = 0; i < 20; i++) {
      state.time += FIXED_DT;
      stepPlayerPhysics(p1, state, FIXED_DT, () => {}, () => {});
      stepPlayerPhysics(p2, state, FIXED_DT, () => {}, () => {});
    }

    // p1 walked completely past p2 while stationary p2 stayed at exact start X
    expect(p1.x).toBeGreaterThan(p2StartX + 40);
    expect(p2.x).toBeCloseTo(p2StartX, 6);
    expect(p2.vx).toBe(0);
  });

  it('uses higher jump impulse, slower asymmetric fall, terminal cap <= 650, and NO jump-cut brake', () => {
    expect(PLAYER_JUMP_SPEED).toBe(840);
    expect(GRAVITY_FALL).toBeLessThan(GRAVITY_RISE);
    expect(TERMINAL_FALL_VELOCITY).toBeLessThanOrEqual(650);

    const state = makePlayingState('nibel_canopy');
    state.platforms = [];
    const p = state.players[0];
    p.x = WORLD_WIDTH * 0.5;
    p.y = 400;
    p.vx = 0;
    p.vy = 0;
    p.grounded = true;
    p.status.jumpCooldown = 0;
    p.input.jumpPressed = true;
    p.input.jumpHeld = false; // explicitly released immediately!

    stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    const afterFirstTickVy = p.vy;
    expect(afterFirstTickVy).toBeCloseTo(-PLAYER_JUMP_SPEED + GRAVITY_RISE * FIXED_DT, 1);

    // Advance 6 more ticks with jumpHeld = false; must only decelerate by GRAVITY_RISE, NOT jump-cut brake
    p.input.jumpPressed = false;
    for (let i = 0; i < 6; i++) {
      stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    }
    const expectedVyNoCut = -PLAYER_JUMP_SPEED + GRAVITY_RISE * FIXED_DT * 7;
    expect(p.vy).toBeCloseTo(expectedVyNoCut, 1);

    // Let player fall for many ticks and verify fall speed is capped <= 650
    for (let i = 0; i < 240; i++) {
      p.y = 200; // keep away from void KO
      stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    }
    expect(p.vy).toBeLessThanOrEqual(650);
    expect(p.vy).toBeCloseTo(TERMINAL_FALL_VELOCITY, 1);
  });

  it('supports triple jump (ground + 2 air), enforces 0.28s anti-spam cooldown, blocks 4th jump until landing, and gives Hawkman 4 jumps', () => {
    const state = makePlayingState('nibel_canopy');
    const plat = state.platforms.find((p) => p.w > 300) ?? state.platforms[0];
    const p = state.players[0];
    p.weaponId = 'uno_deck';
    p.x = plat.x + plat.w * 0.5;
    p.y = plat.y - p.height * 0.5;
    p.vx = 0;
    p.vy = 0;
    p.grounded = true;
    p.status.jumpsRemaining = DEFAULT_MAX_JUMPS;
    p.status.jumpCooldown = 0;

    // Jump 1 (ground)
    p.input.jumpPressed = true;
    stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    expect(p.vy).toBeLessThan(-700);
    expect(p.status.jumpsRemaining).toBe(2);
    expect(p.status.jumpCooldown).toBeGreaterThan(0.2);

    // Immediate next-frame spam MUST be blocked by jumpCooldown
    p.vy = 50;
    p.input.jumpPressed = true;
    stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    expect(p.vy).toBeGreaterThan(0);
    expect(p.status.jumpsRemaining).toBe(2);

    // Wait out 0.28s cooldown -> Jump 2 (1st air jump)
    p.input.jumpPressed = false;
    for (let i = 0; i < Math.ceil(JUMP_COOLDOWN_SEC / FIXED_DT) + 1; i++) {
      p.y = 320;
      stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    }
    p.vy = 100;
    p.input.jumpPressed = true;
    stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    expect(p.vy).toBeLessThan(-650);
    expect(p.status.jumpsRemaining).toBe(1);

    // Wait out cooldown -> Jump 3 (2nd air jump)
    p.input.jumpPressed = false;
    for (let i = 0; i < Math.ceil(JUMP_COOLDOWN_SEC / FIXED_DT) + 1; i++) {
      p.y = 320;
      stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    }
    p.vy = 100;
    p.input.jumpPressed = true;
    stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    expect(p.vy).toBeLessThan(-600);
    expect(p.status.jumpsRemaining).toBe(0);

    // Wait out cooldown -> 4th mid-air jump MUST be blocked
    p.input.jumpPressed = false;
    for (let i = 0; i < Math.ceil(JUMP_COOLDOWN_SEC / FIXED_DT) + 1; i++) {
      p.y = 320;
      stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    }
    p.vy = 120;
    p.input.jumpPressed = true;
    stepPlayerPhysics(p, state, FIXED_DT, () => {}, () => {});
    expect(p.vy).toBeGreaterThan(0);
    expect(p.status.jumpsRemaining).toBe(0);

    // Hawkman gets 4 total jumps (1 ground + 3 air)
    const hawk = state.players[1];
    hawk.weaponId = 'hawkman_mace';
    hawk.x = plat.x + plat.w * 0.5;
    hawk.y = plat.y - hawk.height * 0.5;
    hawk.grounded = true;
    hawk.vy = 0;
    hawk.status.jumpsRemaining = 4;
    hawk.status.jumpCooldown = 0;

    let hawkJumpsExecuted = 0;
    for (let j = 0; j < 5; j++) {
      hawk.vy = 100;
      hawk.input.jumpPressed = true;
      stepPlayerPhysics(hawk, state, FIXED_DT, () => {}, () => {});
      if (hawk.vy < -500) hawkJumpsExecuted += 1;
      hawk.input.jumpPressed = false;
      for (let i = 0; i < Math.ceil(JUMP_COOLDOWN_SEC / FIXED_DT) + 1; i++) {
        hawk.y = 320;
        stepPlayerPhysics(hawk, state, FIXED_DT, () => {}, () => {});
      }
    }
    expect(hawkJumpsExecuted).toBe(4);
    expect(hawk.status.jumpsRemaining).toBe(0);
  });

  it('applies live settings (maxHp scaling, moveSpeedScale, jumpHeightScale, fallSpeedScale, knockbackScale)', () => {
    const settings = createDefaultSettings();
    const state = createInitialGameState(settings);
    const loop = new GameLoop(state);
    loop.startMatch(settings);
    loop.state.phase = 'playing';

    // Proportional maxHp scaling
    const p0 = loop.state.players[0];
    const p1 = loop.state.players[1];
    p0.hp = 50; // 50%
    p1.hp = 100; // 100%
    loop.updateSettings({ maxHp: 200 });
    expect(p0.maxHp).toBe(200);
    expect(p0.hp).toBe(100);
    expect(p1.maxHp).toBe(200);
    expect(p1.hp).toBe(200);

    // moveSpeedScale
    loop.state.platforms = [];
    loop.updateSettings({ moveSpeedScale: 1.5 });
    p0.x = 400;
    p0.y = 400;
    p0.vx = 0;
    p0.grounded = true;
    p0.input.moveX = 1;
    for (let i = 0; i < 60; i++) {
      stepPlayerPhysics(p0, loop.state, FIXED_DT, () => {}, () => {});
    }
    expect(p0.vx).toBeCloseTo(PLAYER_MOVE_SPEED * 1.5, 1);

    // jumpHeightScale
    loop.updateSettings({ jumpHeightScale: 1.4, fallSpeedScale: 0.6 });
    p0.x = WORLD_WIDTH * 0.5;
    p0.y = 400;
    p0.input.moveX = 0;
    p0.vx = 0;
    p0.grounded = true;
    p0.vy = 0;
    p0.status.jumpCooldown = 0;
    p0.input.jumpPressed = true;
    stepPlayerPhysics(p0, loop.state, FIXED_DT, () => {}, () => {});
    expect(p0.vy).toBeLessThan(-PLAYER_JUMP_SPEED * 1.3);

    // fallSpeedScale caps terminal velocity proportionally
    p0.input.jumpPressed = false;
    for (let i = 0; i < 260; i++) {
      p0.x = WORLD_WIDTH * 0.5;
      p0.y = 200;
      stepPlayerPhysics(p0, loop.state, FIXED_DT, () => {}, () => {});
    }
    expect(p0.vy).toBeCloseTo(TERMINAL_FALL_VELOCITY * 0.6, 1);

    // knockbackScale
    p0.vx = 0;
    p0.vy = 0;
    p0.status.invulnTimer = 0;
    loop.updateSettings({ knockbackScale: 1.0 });
    applyDamage(loop.state, p0, 10, 200, 0, p1.id, 'kb_base');
    const baseVx = p0.vx;

    p0.vx = 0;
    p0.vy = 0;
    p0.status.invulnTimer = 0;
    loop.updateSettings({ knockbackScale: 2.0 });
    applyDamage(loop.state, p0, 10, 200, 0, p1.id, 'kb_scaled');
    expect(p0.vx).toBeCloseTo(baseVx * 2, 1);
  });

  it('defaults to Endless mode (bestOf: 0) and loops round_over -> countdown -> playing forever without match_over', () => {
    const settings = createDefaultSettings();
    expect(settings.bestOf).toBe(0);

    const state = createInitialGameState(settings);
    const loop = new GameLoop(state);
    loop.startMatch(settings);
    expect(loop.state.phase).toBe('countdown');
    expect(loop.state.roundNumber).toBe(1);

    for (let round = 1; round <= 4; round++) {
      // Advance countdown -> playing
      for (let i = 0; i < 240 && loop.state.phase === 'countdown'; i++) {
        loop.step(FIXED_DT);
      }
      expect(loop.state.phase).toBe('playing');
      expect(loop.state.roundNumber).toBe(round);

      // Leave only player 0 alive to trigger round_over
      for (let k = 1; k < loop.state.players.length; k++) {
        loop.state.players[k].alive = false;
        loop.state.players[k].hp = 0;
      }
      loop.step(FIXED_DT);
      expect(loop.state.phase).toBe('round_over');
      expect(loop.state.players[0].roundsWon).toBe(round);

      // Advance through round_over -> must transition to countdown for next round, never match_over
      for (let i = 0; i < 180 && loop.state.phase === 'round_over'; i++) {
        loop.step(FIXED_DT);
      }
      expect(loop.state.phase).toBe('countdown');
      expect(loop.state.roundNumber).toBe(round + 1);
    }
  });
});
