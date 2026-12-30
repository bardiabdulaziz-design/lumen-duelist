import { describe, expect, it } from 'vitest';
import {
  ALL_WEAPON_IDS,
  DOMAIN_MAX_CHARGE,
  FIXED_DT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../constants';
import { activateDomain, endActiveDomain, updateDomain } from '../domains/domainRegistry';
import { GameLoop, createDefaultSettings, createInitialGameState } from '../engine/GameLoop';
import { updateStickmanRig } from '../engine/StickmanRig';
import type { Projectile, UnoColor, WeaponId } from '../types';
import { applyUnoHitEffect } from '../weapons/unoWeapon';
import {
  WEAPON_LIST,
  WEAPON_MELEE_PROFILES,
  WEAPON_META,
  createWeaponState,
  onPlayerDamagedByWeapon,
  updateWeaponMeleeCollisions,
  updateWeapons,
} from '../weapons/weaponRegistry';

function makeLoop(mapId: 'nibel_canopy' = 'nibel_canopy') {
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

  const loop = new GameLoop(state, {
    onUpdateWeapons: (s, dt) => updateWeapons(s, dt, (pl) => loop.createActionContext(pl, dt)),
    onUpdateDomain: (s, dt) => updateDomain(s, dt, (pl) => loop.createActionContext(pl, dt)),
    onDamageModify: (victim, attacker, amount, _cause, ctx) =>
      onPlayerDamagedByWeapon(victim, amount, attacker, ctx),
    onActivateDomain: (ctx, caster) => activateDomain(ctx, caster),
    onEndDomain: (s) => endActiveDomain(s),
  });
  return loop;
}

describe('All 18 weapons', () => {
  it('contains all 18 weapons in WEAPON_META and WEAPON_LIST', () => {
    expect(ALL_WEAPON_IDS).toHaveLength(18);
    expect(WEAPON_LIST).toHaveLength(18);
    expect(Object.keys(WEAPON_META)).toHaveLength(18);
    for (const id of ALL_WEAPON_IDS) {
      expect(WEAPON_META[id]).toBeDefined();
      expect(WEAPON_META[id].id).toBe(id);
      expect(WEAPON_META[id].domainName.length).toBeGreaterThan(0);
    }
  });

  it('initializes cleanly, executes ability without throwing, and fires ranged projectiles strictly along aimAngle', () => {
    const testAngles = [0, 0.55, -0.85, Math.PI, -2.35];

    // Weapons whose primary ability spawns a direct ranged projectile along (cos, sin)
    const directSingleProjWeapons: WeaponId[] = [
      'uno_deck',
      'cap_shield',
      'stormbreaker',
      'mjolnir',
      'iron_man_repulsors',
      'hawkeye_bow',
      'vibranium_spear',
      'aquaman_trident',
      'green_lantern_ring',
      'watergun_tritank',
      'watergun_vortex',
      'fantasy_scythe',
    ];

    for (const id of ALL_WEAPON_IDS) {
      const loop = makeLoop();
      const player = loop.state.players[0];
      player.x = WORLD_WIDTH * 0.5;
      player.y = WORLD_HEIGHT * 0.4;
      createWeaponState(player, id);
      expect(player.weaponId).toBe(id);

      player.aimAngle = 0.4;
      player.input.aimX = Math.cos(0.4);
      player.input.aimY = Math.sin(0.4);
      player.input.abilityTriggered = true;
      updateStickmanRig(player, loop.state.platforms, FIXED_DT, 0, 1);

      expect(() =>
        updateWeapons(loop.state, FIXED_DT, (pl) => loop.createActionContext(pl, FIXED_DT))
      ).not.toThrow();
    }

    for (const id of directSingleProjWeapons) {
      for (const angle of testAngles) {
        const loop = makeLoop();
        const player = loop.state.players[0];
        player.x = WORLD_WIDTH * 0.5;
        player.y = WORLD_HEIGHT * 0.35;
        player.vx = 0;
        player.vy = 0;
        createWeaponState(player, id);

        // Keep hawkeye_bow on explosive (first arrow), lantern on fist (first construct),
        // and infinity_gauntlet tested separately below.
        player.aimAngle = angle;
        player.facing = Math.cos(angle) >= 0 ? 1 : -1;
        player.input.aimX = Math.cos(angle);
        player.input.aimY = Math.sin(angle);
        player.input.abilityTriggered = true;
        updateStickmanRig(player, loop.state.platforms, FIXED_DT, 0, 1);

        loop.state.projectiles = [];
        updateWeapons(loop.state, 0, (pl) => loop.createActionContext(pl, 0));

        // Some abilities fire a volley or beam segment; verify at least one projectile travels strictly along aimAngle
        expect(loop.state.projectiles.length).toBeGreaterThan(0);
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);

        const alignedCount = loop.state.projectiles.filter((proj) => {
          const spd = Math.hypot(proj.vx, proj.vy);
          if (spd < 1) return false;
          const dot = (proj.vx / spd) * dirX + (proj.vy / spd) * dirY;
          return dot > 0.99;
        }).length;

        expect(alignedCount, `weapon ${id} at angle ${angle} misaligned`).toBeGreaterThan(0);
      }
    }
  });
});

describe('UNO Deck', () => {
  it('cycles green -> blue -> red -> yellow and applies each color status effect properly', () => {
    const loop = makeLoop();
    const caster = loop.state.players[0];
    const victim = loop.state.players[1];
    createWeaponState(caster, 'uno_deck');
    caster.aimAngle = 0;
    updateStickmanRig(caster, loop.state.platforms, FIXED_DT, 0, 1);

    const expectedOrder: UnoColor[] = ['green', 'blue', 'red', 'yellow'];
    const thrownColors: UnoColor[] = [];

    for (let i = 0; i < 4; i++) {
      caster.abilityCooldown = 0;
      caster.input.abilityTriggered = true;
      loop.state.projectiles = [];
      updateWeapons(loop.state, 0, (pl) => loop.createActionContext(pl, 0));
      const card = loop.state.projectiles[0];
      expect(card).toBeDefined();
      expect(card.unoColor).toBeDefined();
      thrownColors.push(card.unoColor as UnoColor);
    }
    expect(thrownColors).toEqual(expectedOrder);
    // Wraps back to green after yellow
    expect(caster.status.unoColor).toBe('green');

    // Verify each status effect independently via applyUnoHitEffect
    const makeCardProj = (unoColor: UnoColor): Projectile => ({
      id: `test_${unoColor}`,
      ownerId: caster.id,
      weaponId: 'uno_deck',
      kind: unoColor === 'rainbow' ? 'uno_rainbow_card' : 'uno_card',
      x: victim.x,
      y: victim.y,
      vx: 900,
      vy: 0,
      radius: 14,
      damage: 10,
      knockback: 0,
      life: 1.5,
      maxLife: 1.5,
      color: '#fff',
      glowColor: '#fff',
      angle: 0,
      spin: 12,
      bouncesLeft: 0,
      piercing: false,
      hitIds: [],
      returnToOwner: false,
      returning: false,
      gravityScale: 0,
      unoColor,
      trail: [],
    });

    const ctx = loop.createActionContext(caster, FIXED_DT);

    // Green: glue
    victim.status.gluedTimer = 0;
    applyUnoHitEffect(ctx, makeCardProj('green'), victim, 1, 0);
    expect(victim.status.gluedTimer).toBeGreaterThan(1.5);

    // Blue: frost
    victim.status.frozenTimer = 0;
    applyUnoHitEffect(ctx, makeCardProj('blue'), victim, 1, 0);
    expect(victim.status.frozenTimer).toBeGreaterThan(0.5);

    // Red: burn + 4 blast sparks
    victim.status.burnTimer = 0;
    loop.state.projectiles = [];
    applyUnoHitEffect(ctx, makeCardProj('red'), victim, 1, 0);
    expect(victim.status.burnTimer).toBeGreaterThan(1.5);
    const sparks = loop.state.projectiles.filter((p) => p.kind === 'uno_spark');
    expect(sparks).toHaveLength(4);

    // Yellow: velocity flip + reversedTimer
    victim.status.reversedTimer = 0;
    victim.vx = 250;
    applyUnoHitEffect(ctx, makeCardProj('yellow'), victim, 1, 0);
    expect(victim.vx).toBeLessThan(0);
    expect(victim.status.reversedTimer).toBeGreaterThan(1.0);
  });

  it('UNO Domain saves original weapons, converts rivals to basic uno, upgrades caster to rainbow, applies all 4 effects, and restores on end, expiry, and clash', () => {
    const setupUnoScenario = () => {
      const loop = makeLoop();
      const [p0, p1, p2, p3] = loop.state.players;
      createWeaponState(p0, 'uno_deck');
      createWeaponState(p1, 'stormbreaker');
      createWeaponState(p2, 'cap_shield');
      createWeaponState(p3, 'infinity_gauntlet');
      p0.domainCharge = DOMAIN_MAX_CHARGE;
      const ok = activateDomain(loop.createActionContext(p0, FIXED_DT), p0);
      expect(ok).toBe(true);
      expect(loop.state.activeDomain?.name).toBe('WILD DIMENSION: INFINITE DRAW');
      return { loop, p0, p1, p2, p3 };
    };

    // 1. Manual endActiveDomain
    {
      const { loop, p0, p1, p2, p3 } = setupUnoScenario();
      expect(p0.status.savedWeaponId).toBe('uno_deck');
      expect(p0.status.unoMode).toBe('rainbow');
      expect(p0.status.unoColor).toBe('rainbow');

      expect(p1.status.savedWeaponId).toBe('stormbreaker');
      expect(p1.weaponId).toBe('uno_deck');
      expect(p1.status.unoMode).toBe('basic');

      expect(p2.status.savedWeaponId).toBe('cap_shield');
      expect(p2.weaponId).toBe('uno_deck');
      expect(p2.status.unoMode).toBe('basic');

      expect(p3.status.savedWeaponId).toBe('infinity_gauntlet');
      expect(p3.weaponId).toBe('uno_deck');
      expect(p3.status.unoMode).toBe('basic');

      // Rainbow hit applies ALL 4 effects simultaneously!
      p1.status.gluedTimer = 0;
      p1.status.frozenTimer = 0;
      p1.status.burnTimer = 0;
      p1.status.reversedTimer = 0;
      p1.vx = 200;
      const rainbowProj: Projectile = {
        id: 'test_rainbow',
        ownerId: p0.id,
        weaponId: 'uno_deck',
        kind: 'uno_rainbow_card',
        x: p1.x,
        y: p1.y,
        vx: 1000,
        vy: 0,
        radius: 17,
        damage: 16,
        knockback: 0,
        life: 1.5,
        maxLife: 1.5,
        color: '#e879f9',
        glowColor: '#7ef9ff',
        angle: 0,
        spin: 18,
        bouncesLeft: 1,
        piercing: false,
        hitIds: [],
        returnToOwner: false,
        returning: false,
        gravityScale: 0,
        unoColor: 'rainbow',
        trail: [],
      };
      applyUnoHitEffect(loop.createActionContext(p0, FIXED_DT), rainbowProj, p1, 1, 0);
      expect(p1.status.gluedTimer).toBeGreaterThan(0);
      expect(p1.status.frozenTimer).toBeGreaterThan(0);
      expect(p1.status.burnTimer).toBeGreaterThan(0);
      expect(p1.status.reversedTimer).toBeGreaterThan(0);

      endActiveDomain(loop.state);
      expect(loop.state.activeDomain).toBeNull();
      expect(p0.weaponId).toBe('uno_deck');
      expect(p0.status.unoMode).toBe('normal');
      expect(p1.weaponId).toBe('stormbreaker');
      expect(p1.status.unoMode).toBe('normal');
      expect(p2.weaponId).toBe('cap_shield');
      expect(p2.status.unoMode).toBe('normal');
      expect(p3.weaponId).toBe('infinity_gauntlet');
      expect(p3.status.unoMode).toBe('normal');
      expect([p0, p1, p2, p3].every((p) => p.status.savedWeaponId === null)).toBe(true);
    }

    // 2. Natural expiry
    {
      const { loop, p0, p1, p2, p3 } = setupUnoScenario();
      if (loop.state.activeDomain) {
        loop.state.activeDomain.timeRemaining = 0.02;
      }
      updateDomain(loop.state, 0.05, (pl) => loop.createActionContext(pl, 0.05));
      expect(loop.state.activeDomain).toBeNull();
      expect(p0.weaponId).toBe('uno_deck');
      expect(p1.weaponId).toBe('stormbreaker');
      expect(p2.weaponId).toBe('cap_shield');
      expect(p3.weaponId).toBe('infinity_gauntlet');
      expect([p0, p1, p2, p3].every((p) => p.status.unoMode === 'normal')).toBe(true);
    }

    // 3. Domain Clash override (p1 clashes -> restores p1's stormbreaker FIRST and expands stormbreaker domain!)
    {
      const { loop, p0, p1, p2, p3 } = setupUnoScenario();
      p1.domainCharge = DOMAIN_MAX_CHARGE;
      const clashOk = activateDomain(loop.createActionContext(p1, FIXED_DT), p1);
      expect(clashOk).toBe(true);
      expect(loop.state.activeDomain?.weaponId).toBe('stormbreaker');
      expect(loop.state.activeDomain?.clashTimer).toBeGreaterThan(0);
      expect(p0.weaponId).toBe('uno_deck');
      expect(p0.status.unoMode).toBe('normal');
      expect(p1.weaponId).toBe('stormbreaker');
      expect(p1.status.unoMode).toBe('normal');
      expect(p2.weaponId).toBe('cap_shield');
      expect(p2.status.unoMode).toBe('normal');
      expect(p3.weaponId).toBe('infinity_gauntlet');
      expect(p3.status.unoMode).toBe('normal');
    }
  });
});

describe('Infinity Gauntlet Domain & Captain Shield', () => {
  it('infinity_gauntlet Domain triggers THE SNAP climax (snapTriggered = true)', () => {
    const loop = makeLoop();
    const caster = loop.state.players[0];
    const rival = loop.state.players[1];
    createWeaponState(caster, 'infinity_gauntlet');
    rival.hp = 100;
    rival.status.invulnTimer = 0;

    caster.domainCharge = DOMAIN_MAX_CHARGE;
    expect(activateDomain(loop.createActionContext(caster, FIXED_DT), caster)).toBe(true);
    expect(loop.state.activeDomain?.snapTriggered).toBe(false);

    if (loop.state.activeDomain) {
      loop.state.activeDomain.timeRemaining = 1.25;
    }
    updateDomain(loop.state, 0.1, (pl) => loop.createActionContext(pl, 0.1));
    expect(loop.state.activeDomain?.snapTriggered).toBe(true);
    expect(rival.hp).toBeLessThan(100);
  });

  it('cap_shield reduces frontal damage by ~45%', () => {
    const loop = makeLoop();
    const victim = loop.state.players[0];
    const attacker = loop.state.players[1];
    createWeaponState(victim, 'cap_shield');
    victim.x = 500;
    victim.facing = 1;
    victim.status.shieldOut = false;
    attacker.x = 700; // in front of victim

    const ctx = loop.createActionContext(victim, FIXED_DT);
    const frontal = onPlayerDamagedByWeapon(victim, 20, attacker, ctx);
    expect(frontal).toBeCloseTo(11, 2); // 45% reduction => 55% remaining

    // Behind attacker does not trigger passive frontal reduction
    attacker.x = 300;
    const fromBehind = onPlayerDamagedByWeapon(victim, 20, attacker, ctx);
    expect(fromBehind).toBeCloseTo(20, 2);
  });

  it('iron_man_repulsors flightFuel stays normalized (0..1) and sustains hover over 60 ticks', () => {
    const loop = makeLoop();
    const pilot = loop.state.players[0];
    createWeaponState(pilot, 'iron_man_repulsors');
    expect(pilot.status.flightFuel).toBeLessThanOrEqual(1);
    expect(pilot.status.flightFuel).toBeGreaterThan(0.9);

    pilot.x = 150;
    pilot.y = 420;
    pilot.vx = 0;
    pilot.vy = 0;
    pilot.grounded = false;
    pilot.input.jumpHeld = true;
    loop.state.platforms = [];

    for (let i = 0; i < 60; i++) {
      loop.update(FIXED_DT);
    }

    expect(pilot.status.flightFuel).toBeGreaterThan(0.2);
    expect(pilot.status.flightFuel).toBeLessThanOrEqual(1);
    expect(pilot.vy).toBeLessThan(0);
  });
});

describe('Universal melee contact damage', () => {
  const isolatePair = (loop: ReturnType<typeof makeLoop>) => {
    const p2 = loop.state.players[2];
    const p3 = loop.state.players[3];
    p2.x = 120;
    p2.y = 400;
    p3.x = 1480;
    p3.y = 400;
    updateStickmanRig(p2, loop.state.platforms, FIXED_DT, 0, 1);
    updateStickmanRig(p3, loop.state.platforms, FIXED_DT, 0, 1);
  };

  it('deals melee contact damage with all 18 weapons (including ranged ones) and respects per-target cooldowns', () => {
    for (const id of ALL_WEAPON_IDS) {
      const loop = makeLoop();
      isolatePair(loop);
      const attacker = loop.state.players[0];
      const victim = loop.state.players[1];
      attacker.x = 600;
      attacker.y = 400;
      attacker.facing = 1;
      attacker.aimAngle = 0;
      createWeaponState(attacker, id);
      attacker.status.shieldOut = false;
      attacker.status.axeOut = false;
      attacker.status.frozenTimer = 0;
      attacker.status.bubbledTimer = 0;

      // Update rig so [handR, weaponTip] points strictly rightward from attacker
      updateStickmanRig(attacker, loop.state.platforms, FIXED_DT, 0, 1);

      // Place victim overlapping the weapon's [handR, weaponTip] segment
      victim.x = attacker.rig.weaponTip.x;
      victim.y = attacker.rig.weaponTip.y;
      victim.hp = 100;
      victim.status.invulnTimer = 0;
      victim.custom = {};

      const profile = WEAPON_MELEE_PROFILES[id];
      expect(profile).toBeDefined();

      updateWeaponMeleeCollisions(loop.state, FIXED_DT, (pl) =>
        loop.createActionContext(pl, FIXED_DT)
      );
      expect(victim.hp, `weapon ${id} did not deal melee contact damage`).toBeLessThan(100);
      expect(Number(attacker.custom?.[`meleeHitCd_${victim.id}`])).toBeCloseTo(
        profile.cooldown,
        3
      );

      // Immediate second contact tick MUST be blocked by per-target melee cooldown
      const hpAfterFirstHit = victim.hp;
      victim.status.invulnTimer = 0;
      updateWeaponMeleeCollisions(loop.state, FIXED_DT, (pl) =>
        loop.createActionContext(pl, FIXED_DT)
      );
      expect(victim.hp, `weapon ${id} ignored per-target melee cooldown`).toBe(hpAfterFirstHit);

      // After cooldown expires, melee contact damages again
      updateWeaponMeleeCollisions(loop.state, profile.cooldown + 0.02, (pl) =>
        loop.createActionContext(pl, FIXED_DT)
      );
      victim.status.invulnTimer = 0;
      updateWeaponMeleeCollisions(loop.state, FIXED_DT, (pl) =>
        loop.createActionContext(pl, FIXED_DT)
      );
      expect(victim.hp, `weapon ${id} did not hit again after cooldown expired`).toBeLessThan(
        hpAfterFirstHit
      );
    }
  });

  it('skips hand-held melee contact when cap_shield or stormbreaker is thrown away, and applies all 4 effects on rainbow UNO contact', () => {
    // Thrown cap_shield
    {
      const loop = makeLoop();
      isolatePair(loop);
      const attacker = loop.state.players[0];
      const victim = loop.state.players[1];
      createWeaponState(attacker, 'cap_shield');
      attacker.x = 600;
      attacker.y = 400;
      attacker.aimAngle = 0;
      attacker.status.shieldOut = true;
      updateStickmanRig(attacker, loop.state.platforms, FIXED_DT, 0, 1);
      victim.x = attacker.rig.weaponTip.x;
      victim.y = attacker.rig.weaponTip.y;
      victim.hp = 100;
      victim.status.invulnTimer = 0;
      updateWeaponMeleeCollisions(loop.state, FIXED_DT, (pl) =>
        loop.createActionContext(pl, FIXED_DT)
      );
      expect(victim.hp).toBe(100);
    }

    // Thrown stormbreaker
    {
      const loop = makeLoop();
      isolatePair(loop);
      const attacker = loop.state.players[0];
      const victim = loop.state.players[1];
      createWeaponState(attacker, 'stormbreaker');
      attacker.x = 600;
      attacker.y = 400;
      attacker.aimAngle = 0;
      attacker.status.axeOut = true;
      updateStickmanRig(attacker, loop.state.platforms, FIXED_DT, 0, 1);
      victim.x = attacker.rig.weaponTip.x;
      victim.y = attacker.rig.weaponTip.y;
      victim.hp = 100;
      victim.status.invulnTimer = 0;
      updateWeaponMeleeCollisions(loop.state, FIXED_DT, (pl) =>
        loop.createActionContext(pl, FIXED_DT)
      );
      expect(victim.hp).toBe(100);
    }

    // Rainbow UNO contact applies all 4 effects (glue, frost, burn, reverse)
    {
      const loop = makeLoop();
      isolatePair(loop);
      const attacker = loop.state.players[0];
      const victim = loop.state.players[1];
      createWeaponState(attacker, 'uno_deck');
      attacker.status.unoMode = 'rainbow';
      attacker.status.unoColor = 'rainbow';
      attacker.x = 600;
      attacker.y = 400;
      attacker.aimAngle = 0;
      updateStickmanRig(attacker, loop.state.platforms, FIXED_DT, 0, 1);
      victim.x = attacker.rig.weaponTip.x;
      victim.y = attacker.rig.weaponTip.y;
      victim.hp = 100;
      victim.status.invulnTimer = 0;
      victim.status.gluedTimer = 0;
      victim.status.frozenTimer = 0;
      victim.status.burnTimer = 0;
      victim.status.reversedTimer = 0;

      updateWeaponMeleeCollisions(loop.state, FIXED_DT, (pl) =>
        loop.createActionContext(pl, FIXED_DT)
      );
      expect(victim.hp).toBeLessThan(100);
      expect(victim.status.gluedTimer).toBeGreaterThan(0);
      expect(victim.status.frozenTimer).toBeGreaterThan(0);
      expect(victim.status.burnTimer).toBeGreaterThan(0);
      expect(victim.status.reversedTimer).toBeGreaterThan(0);
    }
  });
});

