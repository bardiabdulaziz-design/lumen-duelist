import {
  ALL_WEAPON_IDS,
  DEFAULT_MAX_JUMPS,
  DOMAIN_MAX_CHARGE,
  GRAVITY,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../constants';
import {
  activateDomain,
  DOMAIN_BLUEPRINTS,
  endActiveDomain,
  isDomainActive,
} from '../domains/domainRegistry';
import type {
  GameState,
  MeleeArc,
  Platform,
  PlayerState,
  Projectile,
  SoundEventType,
  WeaponActionContext,
  WeaponId,
  WeaponMeta,
} from '../types';
import {
  handleAquamanTridentAction,
  handleFantasyBattleaxeAction,
  handleFantasyScytheAction,
  handleGreenLanternAction,
  handleHawkmanMaceAction,
  handleWatergunTriTankAction,
  handleWatergunVortexAction,
  onProjectileBlockedByPlatform,
  trapEnemyInBubble,
  updateDcAndBonusPassives,
} from './dcAndBonusWeapons';
import {
  handleCapShieldAction,
  handleHawkeyeArrowImpact,
  handleHawkeyeBowAction,
  handleInfinityGauntletAction,
  handleIronManAction,
  handleMjolnirAction,
  handleMjolnirChainJump,
  handlePantherClawsAction,
  handleSlingRingAction,
  handleStormbreakerAction,
  handleTenRingsAction,
  handleVibraniumSpearAction,
  isFriendlyTarget,
  onCapShieldDamaged,
  onPantherDamaged,
  updateMcuPassives,
} from './mcuWeapons';
import {
  applyUnoHitEffect,
  applyUnoMeleeBonus,
  handleUnoAction,
  initUnoWeapon,
  spawnUnoRedSparks,
} from './unoWeapon';

export const WEAPON_META: Record<WeaponId, WeaponMeta> = {
  uno_deck: {
    id: 'uno_deck',
    name: 'UNO Deck',
    shortName: 'UNO',
    category: 'signature',
    color: '#e879f9',
    glowColor: '#7ef9ff',
    description: 'Cycles Glue, Frost, +4 Blast & Reverse cards thrown strictly along aim.',
    abilityName: 'Elemental Card Throw',
    domainName: DOMAIN_BLUEPRINTS.uno_deck.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.uno_deck.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.52,
  },
  cap_shield: {
    id: 'cap_shield',
    name: "Captain's Shield",
    shortName: 'Shield',
    category: 'marvel',
    color: '#3b82f6',
    glowColor: '#93c5fd',
    description: 'Frontal vibranium block (45%) & aimed 3-bounce boomerang throw.',
    abilityName: 'Ricochet Throw',
    domainName: DOMAIN_BLUEPRINTS.cap_shield.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.cap_shield.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.45,
  },
  infinity_gauntlet: {
    id: 'infinity_gauntlet',
    name: 'Infinity Gauntlet',
    shortName: 'Gauntlet',
    category: 'marvel',
    color: '#fbbf24',
    glowColor: '#fde68a',
    description: 'Cycles Power, Space, Reality, Soul, Time & Mind stone abilities.',
    abilityName: '6-Stone Cycle',
    domainName: DOMAIN_BLUEPRINTS.infinity_gauntlet.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.infinity_gauntlet.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.68,
  },
  stormbreaker: {
    id: 'stormbreaker',
    name: 'Stormbreaker',
    shortName: 'Storm',
    category: 'marvel',
    color: '#38bdf8',
    glowColor: '#e0f2fe',
    description: 'Wide sweeping cleave & piercing Bifrost lightning axe throw.',
    abilityName: 'Bifrost Axe Throw',
    domainName: DOMAIN_BLUEPRINTS.stormbreaker.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.stormbreaker.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.65,
  },
  mjolnir: {
    id: 'mjolnir',
    name: 'Mjolnir',
    shortName: 'Mjolnir',
    category: 'marvel',
    color: '#60a5fa',
    glowColor: '#fef08a',
    description: 'Thunder slam & aimed comet lunge firing chain lightning.',
    abilityName: 'Chain Bolt Lunge',
    domainName: DOMAIN_BLUEPRINTS.mjolnir.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.mjolnir.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.58,
  },
  iron_man_repulsors: {
    id: 'iron_man_repulsors',
    name: 'Repulsors',
    shortName: 'Iron Man',
    category: 'marvel',
    color: '#ef4444',
    glowColor: '#38f6ff',
    description: 'Hold jump for boot-thruster flight, repulsor fire & Unibeam laser.',
    abilityName: 'Unibeam Laser',
    domainName: DOMAIN_BLUEPRINTS.iron_man_repulsors.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.iron_man_repulsors.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.72,
  },
  panther_claws: {
    id: 'panther_claws',
    name: 'Panther Claws',
    shortName: 'Claws',
    category: 'marvel',
    color: '#a855f7',
    glowColor: '#f0abfc',
    description: 'Rapid slashes; absorbs 30% damage to detonate kinetic pounces.',
    abilityName: 'Kinetic Pounce',
    domainName: DOMAIN_BLUEPRINTS.panther_claws.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.panther_claws.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.56,
  },
  hawkeye_bow: {
    id: 'hawkeye_bow',
    name: "Hawkeye's Bow",
    shortName: 'Bow',
    category: 'marvel',
    color: '#c084fc',
    glowColor: '#e9d5ff',
    description: 'Cycles Explosive, Grapple, Sonic & Tri-Fan trick arrows.',
    abilityName: 'Trick Arrow Cycle',
    domainName: DOMAIN_BLUEPRINTS.hawkeye_bow.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.hawkeye_bow.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.5,
  },
  ten_rings: {
    id: 'ten_rings',
    name: 'Ten Rings',
    shortName: '10 Rings',
    category: 'marvel',
    color: '#ffd15c',
    glowColor: '#38f6ff',
    description: '10 orbiting spirit rings for whip strikes & 5-ring ricochet barrage.',
    abilityName: '5-Ring Barrage',
    domainName: DOMAIN_BLUEPRINTS.ten_rings.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.ten_rings.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.62,
  },
  sling_ring: {
    id: 'sling_ring',
    name: 'Sling Ring',
    shortName: 'Portal',
    category: 'marvel',
    color: '#ff922b',
    glowColor: '#ffe066',
    description: 'Eldritch whip & twin linked fiery portals redirecting shots.',
    abilityName: 'Twin Portals',
    domainName: DOMAIN_BLUEPRINTS.sling_ring.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.sling_ring.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 1.05,
  },
  vibranium_spear: {
    id: 'vibranium_spear',
    name: 'Vibranium Spear',
    shortName: 'Spear',
    category: 'marvel',
    color: '#38f6ff',
    glowColor: '#a5f3fc',
    description: 'Long-reach thrust & piercing sonic spear lance.',
    abilityName: 'Sonic Lance',
    domainName: DOMAIN_BLUEPRINTS.vibranium_spear.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.vibranium_spear.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.54,
  },
  aquaman_trident: {
    id: 'aquaman_trident',
    name: 'Royal Trident',
    shortName: 'Trident',
    category: 'dc',
    color: '#06b6d4',
    glowColor: '#a5f3fc',
    description: 'Water-ribbon impale & pressurized hydro wave hazard push.',
    abilityName: 'Hydro Wave',
    domainName: DOMAIN_BLUEPRINTS.aquaman_trident.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.aquaman_trident.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.62,
  },
  green_lantern_ring: {
    id: 'green_lantern_ring',
    name: 'Lantern Ring',
    shortName: 'Lantern',
    category: 'dc',
    color: '#22f08a',
    glowColor: '#b3ffe0',
    description: 'Hard-light melee & cycles Fist, Platform & Willpower Beam.',
    abilityName: 'Construct Cycle',
    domainName: DOMAIN_BLUEPRINTS.green_lantern_ring.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.green_lantern_ring.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.62,
  },
  hawkman_mace: {
    id: 'hawkman_mace',
    name: 'Nth Metal Mace',
    shortName: 'Mace',
    category: 'dc',
    color: '#f59e0b',
    glowColor: '#fef08a',
    description: 'Four-jump wing glide & explosive Meteor Wing Dive slam.',
    abilityName: 'Meteor Wing Dive',
    domainName: DOMAIN_BLUEPRINTS.hawkman_mace.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.hawkman_mace.subtitle,
    isFullDomain: true,
    hasRangedAim: true,
    cooldown: 0.72,
  },
  watergun_tritank: {
    id: 'watergun_tritank',
    name: 'Tri-Tank Blaster',
    shortName: 'Tri-Tank',
    category: 'water',
    color: '#38bdf8',
    glowColor: '#bae6fd',
    description: 'Rapid pressurized water stream with jetpack downward recoil.',
    abilityName: 'Super Jet Burst',
    domainName: DOMAIN_BLUEPRINTS.watergun_tritank.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.watergun_tritank.subtitle,
    isFullDomain: false,
    hasRangedAim: true,
    cooldown: 0.52,
  },
  watergun_vortex: {
    id: 'watergun_vortex',
    name: 'Vortex Bubbler',
    shortName: 'Vortex',
    category: 'water',
    color: '#2dd4bf',
    glowColor: '#99f6e4',
    description: 'Pulse orbs & Capture Bubble Bomb trapping rivals aloft.',
    abilityName: 'Capture Bubble',
    domainName: DOMAIN_BLUEPRINTS.watergun_vortex.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.watergun_vortex.subtitle,
    isFullDomain: false,
    hasRangedAim: true,
    cooldown: 0.68,
  },
  fantasy_scythe: {
    id: 'fantasy_scythe',
    name: 'Frost Scythe',
    shortName: 'Scythe',
    category: 'fantasy',
    color: '#7dd3fc',
    glowColor: '#e0f2fe',
    description: 'Sweeping frost cleave & aimed Chain-Hook yank or grapple.',
    abilityName: 'Chain-Hook Yank',
    domainName: DOMAIN_BLUEPRINTS.fantasy_scythe.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.fantasy_scythe.subtitle,
    isFullDomain: false,
    hasRangedAim: true,
    cooldown: 0.62,
  },
  fantasy_battleaxe: {
    id: 'fantasy_battleaxe',
    name: 'Solar Battleaxe',
    shortName: 'Battleaxe',
    category: 'fantasy',
    color: '#ff6b35',
    glowColor: '#ffd15c',
    description: 'Twin-blade solar slam & Whirlwind dash reflecting light shots.',
    abilityName: 'Whirlwind Dash',
    domainName: DOMAIN_BLUEPRINTS.fantasy_battleaxe.name,
    domainSubtitle: DOMAIN_BLUEPRINTS.fantasy_battleaxe.subtitle,
    isFullDomain: false,
    hasRangedAim: true,
    cooldown: 0.78,
  },
};

export const WEAPON_LIST: WeaponMeta[] = ALL_WEAPON_IDS.map((id) => WEAPON_META[id]);

export interface WeaponMeleeProfile {
  damage: number;
  knockback: number;
  hitRadius: number;
  cooldown: number;
  reachBonus: number;
  sound: SoundEventType;
}

export const WEAPON_MELEE_PROFILES: Record<WeaponId, WeaponMeleeProfile> = {
  // Heavy melee (15-18 dmg, 430-500 kb, hitRadius 18, cooldown 0.34s)
  stormbreaker: {
    damage: 18,
    knockback: 500,
    hitRadius: 18,
    cooldown: 0.34,
    reachBonus: 12,
    sound: 'hit_heavy',
  },
  mjolnir: {
    damage: 17,
    knockback: 475,
    hitRadius: 18,
    cooldown: 0.34,
    reachBonus: 8,
    sound: 'thunder',
  },
  fantasy_battleaxe: {
    damage: 17,
    knockback: 480,
    hitRadius: 18,
    cooldown: 0.34,
    reachBonus: 12,
    sound: 'hit_heavy',
  },
  hawkman_mace: {
    damage: 15,
    knockback: 440,
    hitRadius: 18,
    cooldown: 0.34,
    reachBonus: 12,
    sound: 'hit_heavy',
  },

  // Medium melee (11-14 dmg, 340-410 kb, hitRadius 16, cooldown 0.30s)
  vibranium_spear: {
    damage: 13,
    knockback: 390,
    hitRadius: 16,
    cooldown: 0.3,
    reachBonus: 16,
    sound: 'hit_heavy',
  },
  aquaman_trident: {
    damage: 13,
    knockback: 385,
    hitRadius: 16,
    cooldown: 0.3,
    reachBonus: 14,
    sound: 'hit_heavy',
  },
  fantasy_scythe: {
    damage: 14,
    knockback: 400,
    hitRadius: 16,
    cooldown: 0.3,
    reachBonus: 14,
    sound: 'ice_freeze',
  },
  cap_shield: {
    damage: 12,
    knockback: 410,
    hitRadius: 16,
    cooldown: 0.3,
    reachBonus: 6,
    sound: 'shield_clang',
  },
  panther_claws: {
    damage: 12,
    knockback: 345,
    hitRadius: 16,
    cooldown: 0.3,
    reachBonus: 10,
    sound: 'hit_light',
  },
  ten_rings: {
    damage: 11,
    knockback: 350,
    hitRadius: 16,
    cooldown: 0.3,
    reachBonus: 12,
    sound: 'ring_chime',
  },
  infinity_gauntlet: {
    damage: 14,
    knockback: 405,
    hitRadius: 16,
    cooldown: 0.3,
    reachBonus: 6,
    sound: 'hit_heavy',
  },
  green_lantern_ring: {
    damage: 11,
    knockback: 360,
    hitRadius: 16,
    cooldown: 0.3,
    reachBonus: 8,
    sound: 'construct',
  },

  // Ranged / throwable (8-10 dmg, 280-340 kb, hitRadius 15, cooldown 0.32s)
  uno_deck: {
    damage: 9,
    knockback: 300,
    hitRadius: 15,
    cooldown: 0.32,
    reachBonus: 6,
    sound: 'card_flip',
  },
  hawkeye_bow: {
    damage: 10,
    knockback: 320,
    hitRadius: 15,
    cooldown: 0.32,
    reachBonus: 8,
    sound: 'hit_light',
  },
  iron_man_repulsors: {
    damage: 10,
    knockback: 335,
    hitRadius: 15,
    cooldown: 0.32,
    reachBonus: 6,
    sound: 'hit_light',
  },
  sling_ring: {
    damage: 9,
    knockback: 310,
    hitRadius: 15,
    cooldown: 0.32,
    reachBonus: 8,
    sound: 'portal',
  },
  watergun_tritank: {
    damage: 8,
    knockback: 290,
    hitRadius: 15,
    cooldown: 0.32,
    reachBonus: 8,
    sound: 'water_splash',
  },
  watergun_vortex: {
    damage: 8,
    knockback: 295,
    hitRadius: 15,
    cooldown: 0.32,
    reachBonus: 8,
    sound: 'water_splash',
  },
};

export function createWeaponState(player: PlayerState, weaponId: WeaponId): void {
  player.weaponId = weaponId;
  player.attackCooldown = 0;
  player.abilityCooldown = 0;
  player.status.shieldActive = false;
  player.status.shieldOut = false;
  player.status.axeOut = false;
  player.status.kineticCharge = 0;
  player.status.flightFuel = 1;
  player.status.stoneIndex = 0;
  player.status.arrowIndex = 0;
  player.status.constructIndex = 0;
  player.status.vortexRecoil = 0;
  player.status.whirlTimer = 0;
  player.status.lanternPlatformCooldown = 0;
  player.status.grappleTarget = null;
  player.status.grappleTimer = 0;
  player.status.unoMode = 'normal';
  player.status.savedWeaponId = null;
  player.status.jumpsRemaining = weaponId === 'hawkman_mace' ? 4 : DEFAULT_MAX_JUMPS;
  player.status.jumpCooldown = 0;
  player.status.ringAngles =
    weaponId === 'ten_rings'
      ? Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2)
      : [];
  initUnoWeapon(player);
  player.custom = {};
}

export function onPlayerDamagedByWeapon(
  victim: PlayerState,
  amount: number,
  attacker: PlayerState | null,
  ctx: WeaponActionContext
): number {
  if (victim.weaponId === 'cap_shield') {
    return onCapShieldDamaged(victim, amount, attacker, ctx);
  }
  if (victim.weaponId === 'panther_claws') {
    return onPantherDamaged(victim, amount, ctx);
  }
  return amount;
}

export function resetWeaponsForRound(state: GameState): void {
  endActiveDomain(state);
  state.projectiles = [];
  state.meleeArcs = [];
  state.platforms = state.platforms.filter((p) => p.kind !== 'construct');
  state.props = state.props.filter(
    (p) => p.kind === 'updraft' || p.kind === 'lantern' || p.kind === 'wheel_hub'
  );
  for (const player of state.players) {
    createWeaponState(player, player.weaponId);
  }
}

function dispatchWeaponAction(
  ctx: WeaponActionContext,
  kind: 'attack' | 'ability'
): void {
  switch (ctx.player.weaponId) {
    case 'uno_deck':
      return handleUnoAction(ctx, kind);
    case 'cap_shield':
      return handleCapShieldAction(ctx, kind);
    case 'infinity_gauntlet':
      return handleInfinityGauntletAction(ctx, kind);
    case 'stormbreaker':
      return handleStormbreakerAction(ctx, kind);
    case 'mjolnir':
      return handleMjolnirAction(ctx, kind);
    case 'iron_man_repulsors':
      return handleIronManAction(ctx, kind);
    case 'panther_claws':
      return handlePantherClawsAction(ctx, kind);
    case 'hawkeye_bow':
      return handleHawkeyeBowAction(ctx, kind);
    case 'ten_rings':
      return handleTenRingsAction(ctx, kind);
    case 'sling_ring':
      return handleSlingRingAction(ctx, kind);
    case 'vibranium_spear':
      return handleVibraniumSpearAction(ctx, kind);
    case 'aquaman_trident':
      return handleAquamanTridentAction(ctx, kind);
    case 'green_lantern_ring':
      return handleGreenLanternAction(ctx, kind);
    case 'hawkman_mace':
      return handleHawkmanMaceAction(ctx, kind);
    case 'watergun_tritank':
      return handleWatergunTriTankAction(ctx, kind);
    case 'watergun_vortex':
      return handleWatergunVortexAction(ctx, kind);
    case 'fantasy_scythe':
      return handleFantasyScytheAction(ctx, kind);
    case 'fantasy_battleaxe':
      return handleFantasyBattleaxeAction(ctx, kind);
  }
}

function normalizeAngleDiff(a: number, b: number): number {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function hitPlatformTest(proj: Projectile, plat: Platform): 'none' | 'vertical' | 'horizontal' {
  if (!plat.active || plat.kind === 'oneway') return 'none';
  if (plat.kind === 'wheel_segment') {
    const dx = proj.x - (plat.x + plat.w * 0.5);
    const dy = proj.y - (plat.y + plat.h * 0.5);
    const c = Math.cos(-plat.angle);
    const s = Math.sin(-plat.angle);
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    if (Math.abs(lx) <= plat.w * 0.5 + proj.radius && Math.abs(ly) <= plat.h * 0.5 + proj.radius) {
      return Math.abs(ly) / (plat.h * 0.5 + 1) >= Math.abs(lx) / (plat.w * 0.5 + 1)
        ? 'vertical'
        : 'horizontal';
    }
    return 'none';
  }

  const nearestX = Math.max(plat.x, Math.min(proj.x, plat.x + plat.w));
  const nearestY = Math.max(plat.y, Math.min(proj.y, plat.y + plat.h));
  const dx = proj.x - nearestX;
  const dy = proj.y - nearestY;
  if (dx * dx + dy * dy <= proj.radius * proj.radius) {
    return Math.abs(dy) >= Math.abs(dx) ? 'vertical' : 'horizontal';
  }
  return 'none';
}

function updateMeleeArcs(
  state: GameState,
  dt: number,
  ctxFactory: (player: PlayerState) => WeaponActionContext
): void {
  for (let i = state.meleeArcs.length - 1; i >= 0; i--) {
    const arc: MeleeArc = state.meleeArcs[i];
    arc.life -= dt;

    const owner = state.players.find((p) => p.id === arc.ownerId);
    if (owner && owner.alive) {
      arc.x = owner.x;
      arc.y = owner.y - 6;
      const ctx = ctxFactory(owner);

      for (const target of state.players) {
        if (!target.alive || arc.hitIds.includes(target.id)) continue;
        if (isFriendlyTarget(state, arc.ownerId, target)) continue;

        const dx = target.x - arc.x;
        const dy = target.y - arc.y;
        const dist = Math.hypot(dx, dy);
        if (dist > arc.radius + target.radius) continue;

        const angleToTarget = Math.atan2(dy, dx);
        const angleMargin = Math.atan2(target.radius + 10, Math.max(18, dist));
        if (Math.abs(normalizeAngleDiff(angleToTarget, arc.angle)) > arc.arcSpan * 0.5 + angleMargin) {
          continue;
        }

        arc.hitIds.push(target.id);
        const kx = Math.cos(arc.angle) * arc.knockback;
        const ky = Math.sin(arc.angle) * arc.knockback * 0.65 - 160;
        const dealt = ctx.dealDamage(target, arc.damage, kx, ky, arc.ownerId, arc.kind);
        if (dealt) {
          ctx.spawnParticles(target.x, target.y, 9, 'spark', arc.glowColor, {
            size: 5,
            additive: true,
          });
          if (arc.weaponId === 'uno_deck') {
            applyUnoMeleeBonus(ctx, arc, target);
          } else if (arc.weaponId === 'mjolnir' && isDomainActive(state, 'mjolnir') && state.activeDomain?.casterId === arc.ownerId) {
            target.status.pinnedTimer = Math.max(target.status.pinnedTimer, 1.5);
          } else if (arc.weaponId === 'fantasy_scythe') {
            target.status.frozenTimer = Math.max(target.status.frozenTimer, 0.25);
          } else if (arc.weaponId === 'fantasy_battleaxe') {
            target.status.burnTimer = Math.max(target.status.burnTimer, 1.4);
            target.status.burnOwnerId = arc.ownerId;
          }
        }
      }
    }

    if (arc.life <= 0) {
      state.meleeArcs.splice(i, 1);
    }
  }
}

function updateProjectiles(
  state: GameState,
  dt: number,
  ctxFactory: (player: PlayerState) => WeaponActionContext
): void {
  const hawkeyeDomainActive = isDomainActive(state, 'hawkeye_bow');
  const hawkeyeCasterId = hawkeyeDomainActive ? state.activeDomain?.casterId : null;

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const proj = state.projectiles[i];
    if (!proj) continue;
    proj.life -= dt;

    const owner = state.players.find((p) => p.id === proj.ownerId) ?? state.players[0];
    if (!owner) {
      state.projectiles.splice(i, 1);
      continue;
    }
    const ctx = ctxFactory(owner);

    // Record crisp motion trail
    proj.trail.push({ x: proj.x, y: proj.y });
    if (proj.trail.length > 10) proj.trail.shift();

    // Portal cooldown tick
    if (proj.custom?.portalCooldown !== undefined) {
      proj.custom.portalCooldown = Math.max(0, Number(proj.custom.portalCooldown) - dt);
    }

    // ONLY Hawkeye's active Domain Expansion adds gentle homing curve!
    if (
      hawkeyeDomainActive &&
      proj.weaponId === 'hawkeye_bow' &&
      proj.ownerId === hawkeyeCasterId &&
      proj.arrowKind !== 'grapple'
    ) {
      const target = ctx.findNearestEnemy(proj.ownerId, proj.x, proj.y, 700);
      if (target) {
        const curSpd = Math.hypot(proj.vx, proj.vy);
        const curAngle = Math.atan2(proj.vy, proj.vx);
        const desired = Math.atan2(target.y - proj.y, target.x - proj.x);
        const diff = normalizeAngleDiff(desired, curAngle);
        const steer = Math.max(-3.6 * dt, Math.min(3.6 * dt, diff));
        const nextAngle = curAngle + steer;
        proj.vx = Math.cos(nextAngle) * curSpd;
        proj.vy = Math.sin(nextAngle) * curSpd;
        proj.angle = nextAngle;
      }
    }

    // Stormbreaker lightning calls along flight path!
    if (proj.kind === 'stormbreaker_axe') {
      let st = Number(proj.custom?.strikeTimer ?? 0.14) - dt;
      if (st <= 0) {
        st = 0.22;
        ctx.spawnParticles(proj.x, proj.y, 5, 'lightning', '#7ef9ff', {
          size: 6,
          life: 0.2,
          maxLife: 0.2,
          additive: true,
        });
      }
      proj.custom = { ...(proj.custom ?? {}), strikeTimer: st };
    }

    // Boomerang return (Cap shield, Stormbreaker, Scythe chain-hook)
    if (proj.returnToOwner && !proj.returning && proj.life <= proj.maxLife * 0.48) {
      proj.returning = true;
      proj.hitIds = [];
    }

    if (proj.returning && owner.alive) {
      const dx = owner.x - proj.x;
      const dy = owner.y - 6 - proj.y;
      const dist = Math.hypot(dx, dy);
      if (dist < owner.radius + proj.radius + 14) {
        if (proj.kind === 'cap_shield_throw') owner.status.shieldOut = false;
        if (proj.kind === 'stormbreaker_axe') owner.status.axeOut = false;
        state.projectiles.splice(i, 1);
        continue;
      }
      const retSpeed = proj.kind === 'scythe_chain_hook' ? 1280 : 1040;
      proj.vx = (dx / Math.max(1, dist)) * retSpeed;
      proj.vy = (dy / Math.max(1, dist)) * retSpeed;
    } else {
      proj.vy += GRAVITY * proj.gravityScale * dt;
    }

    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    if (proj.spin !== 0) {
      proj.angle += proj.spin * dt;
    } else {
      proj.angle = Math.atan2(proj.vy, proj.vx);
    }

    // Linked Portal Teleporting (Sling Ring & Mirror Dimension)
    if (!proj.returning && Number(proj.custom?.portalCooldown ?? 0) <= 0) {
      for (const prop of state.props) {
        if (prop.kind !== 'portal' || !prop.active || !prop.linkId) continue;
        if (Math.hypot(proj.x - prop.x, proj.y - prop.y) <= prop.radius + proj.radius * 0.5) {
          const exit = state.props.find((p) => p.id === prop.linkId && p.active);
          if (exit) {
            const spd = Math.hypot(proj.vx, proj.vy);
            proj.x = exit.x;
            proj.y = exit.y;
            if (prop.data?.domainProp) {
              // Mirror dimension bends enemy projectiles back at rivals!
              const rival = ctx.findNearestEnemy(prop.ownerId ?? proj.ownerId, exit.x, exit.y, 1200);
              if (rival && proj.ownerId !== prop.ownerId) {
                const ang = Math.atan2(rival.y - exit.y, rival.x - exit.x);
                proj.vx = Math.cos(ang) * spd * 1.15;
                proj.vy = Math.sin(ang) * spd * 1.15;
                proj.ownerId = prop.ownerId ?? proj.ownerId;
                proj.hitIds = [];
              }
            }
            proj.trail = [];
            proj.custom = { ...(proj.custom ?? {}), portalCooldown: 0.25 };
            ctx.spawnParticles(exit.x, exit.y, 8, 'spark', '#ffe066', { size: 5, additive: true });
            ctx.emitSound({ type: 'portal', volume: 0.6, pitch: 1.25, x: exit.x });
            break;
          }
        }
      }
    }

    // Out-of-bounds expiration
    let remove =
      proj.life <= 0 ||
      proj.x < -140 ||
      proj.x > WORLD_WIDTH + 140 ||
      proj.y < -260 ||
      proj.y > WORLD_HEIGHT + 160;

    // Platform bounce / impact checks
    if (!remove && !proj.returning) {
      for (const plat of state.platforms) {
        const hit = hitPlatformTest(proj, plat);
        if (hit === 'none') continue;

        if (proj.weaponId === 'hawkeye_bow' && proj.arrowKind !== 'fan') {
          handleHawkeyeArrowImpact(ctx, proj, owner, proj.x, proj.y);
          remove = true;
          break;
        }
        if (proj.kind === 'scythe_chain_hook') {
          onProjectileBlockedByPlatform(ctx, proj, owner);
          proj.returning = true;
          break;
        }
        if (proj.unoColor === 'red' || proj.unoColor === 'rainbow') {
          spawnUnoRedSparks(ctx, proj.x, proj.y, proj.ownerId, proj.unoColor === 'rainbow', Boolean(proj.custom?.basic));
          ctx.spawnParticles(proj.x, proj.y, 12, 'ember', proj.color, { size: 6, additive: true });
          ctx.emitSound({ type: 'explosion', volume: 0.72, x: proj.x });
          remove = true;
          break;
        }

        if (proj.bouncesLeft > 0) {
          proj.bouncesLeft -= 1;
          if (hit === 'vertical') {
            proj.vy = -proj.vy * 0.92;
            proj.y += Math.sign(proj.vy || -1) * 4;
          } else {
            proj.vx = -proj.vx * 0.92;
            proj.x += Math.sign(proj.vx || 1) * 4;
          }
          ctx.spawnParticles(proj.x, proj.y, 5, 'spark', proj.glowColor, { size: 4, additive: true });
          if (proj.kind === 'cap_shield_throw') {
            ctx.emitSound({ type: 'shield_clang', volume: 0.7, pitch: 1.15, x: proj.x });
            if (proj.bouncesLeft <= 0) proj.returning = true;
          } else if (proj.kind === 'ten_ring_shot') {
            ctx.emitSound({ type: 'ring_chime', volume: 0.45, pitch: 1.4, x: proj.x });
          }
          break;
        } else if (proj.returnToOwner) {
          proj.returning = true;
          break;
        } else if (!proj.piercing) {
          ctx.spawnParticles(proj.x, proj.y, 6, 'spark', proj.color, { size: 4, additive: true });
          remove = true;
          break;
        }
      }
    }

    // Player hit detection
    if (!remove) {
      for (const target of state.players) {
        if (!target.alive || proj.hitIds.includes(target.id)) continue;
        if (isFriendlyTarget(state, proj.ownerId, target)) continue;

        const dist = Math.hypot(target.x - proj.x, target.y - 4 - proj.y);
        if (dist > target.radius + proj.radius + 4) continue;

        proj.hitIds.push(target.id);
        const speed = Math.max(1, Math.hypot(proj.vx, proj.vy));
        const dirX = proj.vx / speed;
        const dirY = proj.vy / speed;

        const dealt = ctx.dealDamage(
          target,
          proj.damage,
          dirX * proj.knockback,
          dirY * proj.knockback * 0.72 - (proj.knockback > 0 ? 110 : 0),
          proj.ownerId,
          proj.kind
        );

        if (dealt) {
          if (proj.weaponId === 'uno_deck') {
            applyUnoHitEffect(ctx, proj, target, dirX, dirY);
          } else if (proj.stoneKind === 'soul' && owner.alive) {
            ctx.healPlayer(owner, 9);
            ctx.spawnParticles(owner.x, owner.y, 8, 'glow', '#ff9d2e', { size: 6, additive: true });
          } else if (proj.stoneKind === 'time') {
            target.status.slowedByTime = true;
            target.status.slowFactor = 0.45;
            target.custom = { ...(target.custom ?? {}), timeSlowTimer: 2.4 };
          } else if (proj.stoneKind === 'mind') {
            target.status.reversedTimer = Math.max(target.status.reversedTimer, 1.1);
          } else if (proj.kind === 'mjolnir_bolt') {
            handleMjolnirChainJump(ctx, proj, target);
            if (isDomainActive(state, 'mjolnir') && state.activeDomain?.casterId === proj.ownerId) {
              target.status.pinnedTimer = Math.max(target.status.pinnedTimer, 1.5);
            }
          } else if (proj.kind === 'stormbreaker_axe') {
            ctx.spawnParticles(target.x, target.y, 12, 'lightning', '#7ef9ff', { size: 6, additive: true });
            ctx.emitSound({ type: 'lightning', volume: 0.78, x: target.x });
          } else if (proj.kind === 'hawkeye_arrow' && proj.arrowKind !== 'fan') {
            handleHawkeyeArrowImpact(ctx, proj, owner, target.x, target.y);
          } else if (proj.kind === 'capture_bubble_bomb') {
            trapEnemyInBubble(ctx, target, 1.8);
          } else if (proj.kind === 'scythe_chain_hook' && owner.alive) {
            // Yank enemy back toward caster!
            const pullX = owner.x - target.x;
            const pullY = owner.y - target.y;
            const pd = Math.max(1, Math.hypot(pullX, pullY));
            target.vx = (pullX / pd) * 760;
            target.vy = (pullY / pd) * 420 - 190;
            target.status.frozenTimer = Math.max(target.status.frozenTimer, 0.3);
            proj.returning = true;
            ctx.emitSound({ type: 'hit_heavy', volume: 0.85, pitch: 1.25, x: target.x });
          } else if (proj.kind === 'cap_shield_throw') {
            ctx.emitSound({ type: 'shield_clang', volume: 0.85, pitch: 1.05, x: target.x });
            if (proj.bouncesLeft > 0) {
              proj.bouncesLeft -= 1;
              proj.vx = -proj.vx * 0.9;
              proj.vy = -Math.abs(proj.vy) * 0.5 - 120;
            } else {
              proj.returning = true;
            }
          } else {
            ctx.spawnParticles(target.x, target.y, 7, 'spark', proj.glowColor, {
              size: 5,
              additive: true,
            });
          }
        }

        if (!proj.piercing && !proj.returnToOwner) {
          remove = true;
          break;
        }
      }
    }

    if (remove) {
      if (proj.kind === 'cap_shield_throw') owner.status.shieldOut = false;
      if (proj.kind === 'stormbreaker_axe') owner.status.axeOut = false;
      state.projectiles.splice(i, 1);
    }
  }
}

function updateDynamicWeaponProps(state: GameState, dt: number): void {
  for (let i = state.props.length - 1; i >= 0; i--) {
    const prop = state.props[i];
    if (prop.kind === 'updraft' || prop.kind === 'lantern' || prop.kind === 'wheel_hub') {
      continue;
    }

    // Track captured player for bubble_orb
    if (prop.kind === 'bubble_orb' && typeof prop.targetId === 'number') {
      const target = state.players.find((p) => p.id === prop.targetId);
      if (target && target.alive && target.status.bubbledTimer > 0) {
        prop.x = target.x;
        prop.y = target.y - 6;
      } else {
        prop.timer = 0;
      }
    }

    // Allow Sling Ring caster to blink through their own portal pairs
    if (prop.kind === 'portal' && prop.linkId && !prop.data?.domainProp) {
      const owner = state.players.find((p) => p.id === prop.ownerId);
      if (owner && owner.alive) {
        const portalCd = Number(owner.custom?.portalBlinkCd ?? 0);
        if (portalCd <= 0 && Math.hypot(owner.x - prop.x, owner.y - prop.y) <= prop.radius + 10) {
          const exit = state.props.find((p) => p.id === prop.linkId && p.active);
          if (exit) {
            owner.x = exit.x;
            owner.y = exit.y;
            owner.custom = { ...(owner.custom ?? {}), portalBlinkCd: 0.9 };
            state.pendingSounds.push({ type: 'portal', volume: 0.72, pitch: 1.15, x: exit.x });
          }
        }
      }
    }

    prop.timer -= dt;
    if (prop.timer <= 0) {
      state.props.splice(i, 1);
    }
  }
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-8) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function cross2D(
  ox: number,
  oy: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  return (ax - ox) * (by - oy) - (ay - oy) * (bx - ox);
}

function segmentToSegmentDist(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number
): number {
  const d1 = cross2D(cx, cy, dx, dy, ax, ay);
  const d2 = cross2D(cx, cy, dx, dy, bx, by);
  const d3 = cross2D(ax, ay, bx, by, cx, cy);
  const d4 = cross2D(ax, ay, bx, by, dx, dy);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return 0;
  }
  return Math.min(
    pointToSegmentDist(ax, ay, cx, cy, dx, dy),
    pointToSegmentDist(bx, by, cx, cy, dx, dy),
    pointToSegmentDist(cx, cy, ax, ay, bx, by),
    pointToSegmentDist(dx, dy, ax, ay, bx, by)
  );
}

export function updateWeaponMeleeCollisions(
  state: GameState,
  dt: number,
  ctxFactory: (player: PlayerState) => WeaponActionContext
): void {
  const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 0;

  for (const player of state.players) {
    if (!player.alive) continue;

    if (!player.custom) {
      player.custom = {};
    }
    const custom = player.custom;

    // Decrement per-target melee contact cooldowns even while temporarily unable to strike
    for (const key of Object.keys(custom)) {
      if (key.startsWith('meleeHitCd_')) {
        const next = Number(custom[key]) - safeDt;
        if (!Number.isFinite(next) || next <= 0) {
          delete custom[key];
        } else {
          custom[key] = next;
        }
      }
    }

    const hand = player.rig.handR;
    const tip = player.rig.weaponTip;
    const hasHand = Number.isFinite(hand.x) && Number.isFinite(hand.y);
    const hasTip = Number.isFinite(tip.x) && Number.isFinite(tip.y);
    const handX = hasHand ? hand.x : player.x;
    const handY = hasHand ? hand.y : player.y - 8;
    const tipX = hasTip ? tip.x : handX + Math.cos(player.aimAngle) * 24;
    const tipY = hasTip ? tip.y : handY + Math.sin(player.aimAngle) * 24;

    const rawPrevX = Number(custom.prevTipX);
    const rawPrevY = Number(custom.prevTipY);
    const prevTipX = Number.isFinite(rawPrevX) ? rawPrevX : tipX;
    const prevTipY = Number.isFinite(rawPrevY) ? rawPrevY : tipY;

    const skip =
      player.status.frozenTimer > 0 ||
      player.status.bubbledTimer > 0 ||
      (player.weaponId === 'cap_shield' && player.status.shieldOut) ||
      (player.weaponId === 'stormbreaker' && player.status.axeOut);

    if (!skip) {
      const profile = WEAPON_MELEE_PROFILES[player.weaponId];
      const meta = WEAPON_META[player.weaponId];
      const sx = tipX - handX;
      const sy = tipY - handY;
      const segLen = Math.hypot(sx, sy);
      const ux = segLen > 1e-3 ? sx / segLen : Math.cos(player.aimAngle);
      const uy = segLen > 1e-3 ? sy / segLen : Math.sin(player.aimAngle);
      const reachBonus = Math.max(0, profile.reachBonus);
      const endX = (segLen > 1e-3 ? tipX : handX) + ux * reachBonus;
      const endY = (segLen > 1e-3 ? tipY : handY) + uy * reachBonus;

      const tipVx = safeDt > 1e-4 ? (tipX - prevTipX) / safeDt : 0;
      const tipVy = safeDt > 1e-4 ? (tipY - prevTipY) / safeDt : 0;
      const tipSpeed = Math.hypot(tipVx, tipVy);

      const pantherDomainActive =
        player.weaponId === 'panther_claws' &&
        isDomainActive(state, 'panther_claws') &&
        state.activeDomain?.casterId === player.id;
      const mjolnirDomainActive =
        player.weaponId === 'mjolnir' &&
        isDomainActive(state, 'mjolnir') &&
        state.activeDomain?.casterId === player.id;

      const ctx = ctxFactory(player);

      for (const enemy of state.players) {
        if (!enemy.alive || isFriendlyTarget(state, player.id, enemy)) continue;

        const cdKey = `meleeHitCd_${enemy.id}`;
        if (Number(custom[cdKey] ?? 0) > 0) continue;

        const dist = segmentToSegmentDist(
          handX,
          handY,
          endX,
          endY,
          enemy.x,
          enemy.y - 26,
          enemy.x,
          enemy.y + 22
        );
        if (dist > enemy.radius + profile.hitRadius) continue;

        let dirX: number;
        let dirY: number;
        if (tipSpeed > 90 && Number.isFinite(tipSpeed)) {
          dirX = tipVx / tipSpeed;
          dirY = tipVy / tipSpeed;
        } else {
          const toX = enemy.x - player.x;
          const toY = enemy.y - player.y;
          const toDist = Math.hypot(toX, toY);
          if (toDist > 1e-3) {
            dirX = toX / toDist;
            dirY = toY / toDist;
          } else {
            dirX = player.facing;
            dirY = 0;
          }
        }

        let kx = dirX * profile.knockback;
        let ky = Math.min(-150, dirY * profile.knockback * 0.45 - 175);

        if (pantherDomainActive) {
          const ox = enemy.x - player.x;
          const oy = enemy.y - player.y;
          const od = Math.hypot(ox, oy);
          const outX = od > 1e-3 ? ox / od : player.facing;
          const outY = od > 1e-3 ? oy / od : -0.25;
          kx += outX * 160;
          ky += outY * 160 * 0.45;
        }

        const dealt = ctx.dealDamage(
          enemy,
          profile.damage,
          kx,
          ky,
          player.id,
          `melee_contact_${player.weaponId}`
        );

        if (dealt) {
          custom[cdKey] = profile.cooldown;
          ctx.spawnParticles(enemy.x, enemy.y - 4, 8, 'spark', meta.glowColor, {
            size: 5,
            additive: true,
          });
          ctx.emitSound({
            type: profile.sound,
            volume: profile.damage >= 15 ? 0.84 : 0.65,
            pitch: 0.96 + (player.id % 3) * 0.05,
            x: enemy.x,
          });

          if (player.weaponId === 'uno_deck') {
            const isRainbow =
              player.status.unoMode === 'rainbow' || player.status.unoColor === 'rainbow';
            const heldColor = isRainbow ? 'rainbow' : player.status.unoColor;
            const miniArc: MeleeArc = {
              id: `contact_uno_${player.id}_${enemy.id}`,
              ownerId: player.id,
              weaponId: 'uno_deck',
              x: player.x,
              y: player.y - 6,
              angle: player.aimAngle,
              radius: profile.hitRadius,
              arcSpan: 1,
              damage: profile.damage,
              knockback: profile.knockback,
              life: 0.1,
              maxLife: 0.1,
              color: meta.color,
              glowColor: meta.glowColor,
              hitIds: [enemy.id],
              kind: isRainbow ? 'uno_rainbow_slash' : `uno_slash_${heldColor}`,
            };
            applyUnoMeleeBonus(ctx, miniArc, enemy);
            if (isRainbow) {
              // Ensure all 4 effects apply on rainbow contact (applyUnoMeleeBonus omits frost)
              enemy.status.frozenTimer = Math.max(enemy.status.frozenTimer, 0.25);
            }
          } else if (mjolnirDomainActive) {
            enemy.status.pinnedTimer = Math.max(enemy.status.pinnedTimer, 1.5);
          } else if (player.weaponId === 'fantasy_scythe') {
            enemy.status.frozenTimer = Math.max(enemy.status.frozenTimer, 0.22);
          } else if (player.weaponId === 'fantasy_battleaxe') {
            enemy.status.burnTimer = Math.max(enemy.status.burnTimer, 1.3);
            enemy.status.burnOwnerId = player.id;
          } else if (pantherDomainActive) {
            ctx.spawnParticles(enemy.x, enemy.y, 1, 'ring', '#e879f9', {
              size: 74,
              life: 0.3,
              maxLife: 0.3,
              additive: true,
            });
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * Math.PI * 2;
              ctx.spawnParticles(
                enemy.x,
                enemy.y,
                1,
                'spark',
                k % 2 === 0 ? '#a855f7' : '#f0abfc',
                {
                  vx: Math.cos(a) * 290,
                  vy: Math.sin(a) * 290,
                  size: 5,
                  life: 0.28,
                  maxLife: 0.28,
                  additive: true,
                }
              );
            }
          }
        }
      }
    }

    custom.prevTipX = tipX;
    custom.prevTipY = tipY;
  }
}

export function updateWeapons(
  state: GameState,
  dt: number,
  ctxFactory: (player: PlayerState) => WeaponActionContext
): void {
  // Decay player custom timers & trigger attacks/abilities/domains
  for (const player of state.players) {
    if (!player.alive) continue;

    player.attackCooldown = Math.max(0, player.attackCooldown - dt);
    player.abilityCooldown = Math.max(0, player.abilityCooldown - dt);

    if (player.custom?.portalBlinkCd !== undefined) {
      player.custom.portalBlinkCd = Math.max(0, Number(player.custom.portalBlinkCd) - dt);
    }

    if (player.custom?.timeSlowTimer !== undefined) {
      const next = Number(player.custom.timeSlowTimer) - dt;
      player.custom.timeSlowTimer = Math.max(0, next);
      if (next <= 0 && !isDomainActive(state, 'infinity_gauntlet')) {
        player.status.slowedByTime = false;
        player.status.slowFactor = 1;
      }
    }

    const ctx = ctxFactory(player);

    // Passive weapon updates
    updateMcuPassives(player, ctx, dt);
    updateDcAndBonusPassives(player, ctx, dt);

    // Domain expansion trigger check (idempotent guard inside activateDomain!)
    if (
      player.input.domainTriggered &&
      player.domainCharge >= DOMAIN_MAX_CHARGE &&
      !player.domainActive
    ) {
      activateDomain(ctx, player);
    }

    // Ignore offensive triggers while frozen or captured in bubble
    if (player.status.frozenTimer > 0 || player.status.bubbledTimer > 0) {
      continue;
    }

    // Tri-Tank watergun allows smooth continuous hold-to-spray!
    const wantsAttack =
      player.input.attackTriggered ||
      (player.weaponId === 'watergun_tritank' && player.input.attackHeld);

    if (wantsAttack && player.attackCooldown <= 0) {
      dispatchWeaponAction(ctx, 'attack');
    }

    if (player.input.abilityTriggered && player.abilityCooldown <= 0) {
      dispatchWeaponAction(ctx, 'ability');
    }
  }

  updateMeleeArcs(state, dt, ctxFactory);
  updateProjectiles(state, dt, ctxFactory);
  updateWeaponMeleeCollisions(state, dt, ctxFactory);
  updateDynamicWeaponProps(state, dt);
}
