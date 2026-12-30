import {
  DOMAIN_CLASH_TIME,
  DOMAIN_CUTIN_TIME,
  DOMAIN_DURATION,
  DOMAIN_MAX_CHARGE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../constants';
import type {
  ActiveDomainState,
  GameState,
  PlayerState,
  WeaponActionContext,
  WeaponId,
} from '../types';
import { UNO_CYCLE_COLORS } from '../weapons/unoWeapon';

export interface DomainBlueprint {
  name: string;
  subtitle: string;
  paletteKey: string;
  duration: number;
  isFullDomain: boolean;
}

export const DOMAIN_BLUEPRINTS: Record<WeaponId, DomainBlueprint> = {
  uno_deck: {
    name: 'WILD DIMENSION: INFINITE DRAW',
    subtitle: 'All challengers bound to the deck — Rainbow Reverse unleashed',
    paletteKey: 'uno_rainbow',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  cap_shield: {
    name: 'AEGIS OF VIBRANIUM',
    subtitle: 'Three orbiting shields deflect every blow at 1.6x velocity',
    paletteKey: 'aegis_vibranium',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  infinity_gauntlet: {
    name: 'THE COSMIC SNAP',
    subtitle: 'Time slows beneath six stones — Brace for inevitable judgment',
    paletteKey: 'cosmic_snap',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  stormbreaker: {
    name: 'BIFROST TEMPEST',
    subtitle: 'Gale-force rainbow pillars cleave the shattered sky',
    paletteKey: 'bifrost_storm',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  mjolnir: {
    name: 'WORTHY JUDGMENT',
    subtitle: 'Crushing gravity binds the unworthy beneath thunder',
    paletteKey: 'worthy_judgment',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  iron_man_repulsors: {
    name: 'HOUSE PARTY PROTOCOL',
    subtitle: 'Iron Legion drones converge with limitless flight fuel',
    paletteKey: 'house_party',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  panther_claws: {
    name: 'ANCESTRAL PLANE',
    subtitle: 'Panther speed surges with 360° vibranium kinetic pulses',
    paletteKey: 'ancestral_plane',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  hawkeye_bow: {
    name: 'KILLZONE OVERWATCH',
    subtitle: 'Eagle-Eye lock tracks every rival under raining arrows',
    paletteKey: 'killzone',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  ten_rings: {
    name: 'TA LO DRAGON SANCTUM',
    subtitle: 'The ancient spirit dragon coils through a storm of rings',
    paletteKey: 'ta_lo_dragon',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  sling_ring: {
    name: 'MIRROR DIMENSION',
    subtitle: 'Folded fiery portals bend incoming fire back at rivals',
    paletteKey: 'mirror_dimension',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  vibranium_spear: {
    name: 'DORA MILAJE PHALANX',
    subtitle: 'Sonic spear walls seal the flanks and rebound foes inward',
    paletteKey: 'phalanx',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  aquaman_trident: {
    name: 'ATLANTIS ABYSSAL TIDE',
    subtitle: 'Spectral sharks leap across the surging royal flood',
    paletteKey: 'atlantis_flood',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  green_lantern_ring: {
    name: 'OA EMERALD CITADEL',
    subtitle: 'Willpower platforms safeguard the skies while hammers fall',
    paletteKey: 'oa_emerald',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  hawkman_mace: {
    name: 'THANAGAR GOLDEN SKY',
    subtitle: 'Low-gravity wings clash beneath golden judgment pillars',
    paletteKey: 'thanagar_gold',
    duration: DOMAIN_DURATION,
    isFullDomain: true,
  },
  watergun_tritank: {
    name: 'HYDRO MONSOON',
    subtitle: 'Spirit Overdrive — High-pressure torrent & surging winds',
    paletteKey: 'hydro_monsoon',
    duration: 7.5,
    isFullDomain: false,
  },
  watergun_vortex: {
    name: 'ABYSSAL BUBBLE FIELD',
    subtitle: 'Spirit Overdrive — Buoyant capture orbs fill the arena',
    paletteKey: 'bubble_field',
    duration: 7.5,
    isFullDomain: false,
  },
  fantasy_scythe: {
    name: 'ABSOLUTE ZERO',
    subtitle: 'Spirit Overdrive — Relentless blizzard shards flash-freeze foes',
    paletteKey: 'absolute_zero',
    duration: 7.5,
    isFullDomain: false,
  },
  fantasy_battleaxe: {
    name: 'SOLAR SUPERNOVA',
    subtitle: 'Spirit Overdrive — Blazing corona flares consume the field',
    paletteKey: 'solar_supernova',
    duration: 7.5,
    isFullDomain: false,
  },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function isDomainActive(state: GameState, weaponId?: WeaponId): boolean {
  if (!state.activeDomain) return false;
  if (weaponId === undefined) return true;
  return state.activeDomain.weaponId === weaponId;
}

export function endActiveDomain(state: GameState): void {
  const prev = state.activeDomain;
  if (!prev) {
    // Still defensively ensure no orphaned UNO savedWeaponId remains
    for (const p of state.players) {
      if (p.status.savedWeaponId !== null) {
        p.weaponId = p.status.savedWeaponId;
        p.status.savedWeaponId = null;
        p.status.unoMode = 'normal';
        if (p.status.unoColor === 'rainbow') {
          p.status.unoColor = UNO_CYCLE_COLORS[p.status.unoDeckIndex % 4];
        }
      }
      p.domainActive = false;
    }
    return;
  }

  // Restore ALL players' original weapons & UNO state cleanly!
  for (const p of state.players) {
    if (p.status.savedWeaponId !== null) {
      p.weaponId = p.status.savedWeaponId;
      p.status.savedWeaponId = null;
    }
    if (p.status.unoMode !== 'normal') {
      p.status.unoMode = 'normal';
    }
    if (p.status.unoColor === 'rainbow') {
      p.status.unoColor = UNO_CYCLE_COLORS[p.status.unoDeckIndex % 4];
    }
    p.domainActive = false;
    if (p.status.slowedByTime && prev.weaponId === 'infinity_gauntlet') {
      p.status.slowedByTime = false;
      p.status.slowFactor = 1;
    }
  }

  state.windMultiplier = 1.0;

  // Remove domain-created props & domain construct platforms
  state.props = state.props.filter((prop) => !prop.data?.domainProp);
  state.platforms = state.platforms.filter((plat) => !plat.id.startsWith('dom_plat_'));

  state.activeDomain = null;
  state.pendingSounds.push({ type: 'domain_end', volume: 0.72 });
}

function spawnDomainInitialEntities(
  ctx: WeaponActionContext,
  domain: ActiveDomainState,
  caster: PlayerState
): void {
  const { state } = ctx;

  switch (domain.weaponId) {
    case 'uno_deck': {
      // Save EVERY player's original weaponId!
      // Convert EVERY other alive player to 'uno_deck' with unoMode = 'basic'
      // Set caster's unoMode = 'rainbow' & unoColor = 'rainbow'
      for (const p of state.players) {
        p.status.savedWeaponId = p.weaponId;
        if (p.id === caster.id) {
          p.weaponId = 'uno_deck';
          p.status.unoMode = 'rainbow';
          p.status.unoColor = 'rainbow';
        } else if (p.alive) {
          p.weaponId = 'uno_deck';
          p.status.unoMode = 'basic';
          p.status.unoDeckIndex = 0;
          p.status.unoColor = 'green';
        }
      }
      // Spawn 6 floating holographic glowing UNO monolith props across the arena
      const spots = [
        { x: 240, y: 240, col: '#ff4f5e', label: '+4' },
        { x: 520, y: 170, col: '#ffd93d', label: 'REV' },
        { x: 800, y: 210, col: '#e879f9', label: 'WILD' },
        { x: 1080, y: 175, col: '#38b6ff', label: 'ICE' },
        { x: 1360, y: 245, col: '#38e878', label: 'GLUE' },
        { x: 800, y: 690, col: '#7ef9ff', label: 'UNO' },
      ];
      spots.forEach((s, idx) => {
        ctx.spawnProp({
          id: `dom_monolith_${idx}`,
          kind: 'monolith',
          x: s.x,
          y: s.y,
          w: 58,
          h: 92,
          vx: 0,
          vy: 0,
          angle: (idx % 2 === 0 ? -1 : 1) * 0.14,
          radius: 40,
          active: true,
          timer: domain.duration,
          maxTimer: domain.duration,
          ownerId: caster.id,
          color: s.col,
          glowColor: '#ffffff',
          phase: idx * 1.1,
          data: { domainProp: true, label: s.label, baseY: s.y },
        });
      });
      break;
    }

    case 'stormbreaker': {
      state.windMultiplier = 4.0;
      break;
    }

    case 'iron_man_repulsors': {
      caster.status.flightFuel = 1;
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2;
        ctx.spawnProp({
          id: `dom_drone_${i}`,
          kind: 'drone',
          x: clamp(caster.x + Math.cos(angle) * 180, 110, WORLD_WIDTH - 110),
          y: clamp(caster.y - 120 + Math.sin(angle) * 90, 90, 520),
          w: 44,
          h: 28,
          vx: 0,
          vy: 0,
          angle: 0,
          radius: 22,
          active: true,
          timer: domain.duration,
          maxTimer: domain.duration,
          ownerId: caster.id,
          color: '#ef4444',
          glowColor: '#38f6ff',
          phase: i * 1.57,
          data: { domainProp: true, fireCooldown: 0.45 + i * 0.28 },
        });
      }
      break;
    }

    case 'hawkeye_bow': {
      for (const enemy of ctx.findEnemies(caster.id)) {
        ctx.spawnProp({
          id: `dom_lock_${enemy.id}`,
          kind: 'eagle_lock',
          x: enemy.x,
          y: enemy.y,
          w: 66,
          h: 66,
          vx: 0,
          vy: 0,
          angle: 0,
          radius: 34,
          active: true,
          timer: domain.duration,
          maxTimer: domain.duration,
          ownerId: caster.id,
          targetId: enemy.id,
          color: '#c084fc',
          glowColor: '#ffe066',
          data: { domainProp: true },
        });
      }
      break;
    }

    case 'ten_rings': {
      ctx.spawnProp({
        id: 'dom_talo_dragon',
        kind: 'dragon',
        x: 260,
        y: 360,
        w: 180,
        h: 70,
        vx: 360,
        vy: 0,
        angle: 0,
        radius: 42,
        active: true,
        timer: domain.duration,
        maxTimer: domain.duration,
        ownerId: caster.id,
        color: '#ffd15c',
        glowColor: '#38f6ff',
        phase: 0,
        data: { domainProp: true, hitCooldown: 0 },
      });
      break;
    }

    case 'sling_ring': {
      // 4 linked fiery portals (2 pairs) around the arena!
      const pCoords = [
        { id: 'dom_p1', link: 'dom_p2', x: 240, y: 290 },
        { id: 'dom_p2', link: 'dom_p1', x: 1360, y: 290 },
        { id: 'dom_p3', link: 'dom_p4', x: 420, y: 610 },
        { id: 'dom_p4', link: 'dom_p3', x: 1180, y: 610 },
      ];
      for (const pc of pCoords) {
        ctx.spawnProp({
          id: pc.id,
          kind: 'portal',
          x: pc.x,
          y: pc.y,
          w: 52,
          h: 88,
          vx: 0,
          vy: 0,
          angle: 0,
          radius: 42,
          active: true,
          timer: domain.duration,
          maxTimer: domain.duration,
          ownerId: caster.id,
          linkId: pc.link,
          color: '#ff922b',
          glowColor: '#ffe066',
          data: { domainProp: true },
        });
      }
      break;
    }

    case 'vibranium_spear': {
      // Left & right glowing sonic spear walls protecting caster while rebounding foes inward!
      ctx.spawnProp({
        id: 'dom_phalanx_left',
        kind: 'spear_barrier',
        x: 130,
        y: WORLD_HEIGHT * 0.5,
        w: 28,
        h: WORLD_HEIGHT - 160,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: 36,
        active: true,
        timer: domain.duration,
        maxTimer: domain.duration,
        ownerId: caster.id,
        color: '#38f6ff',
        glowColor: '#e0f2fe',
        data: { domainProp: true, side: 'left' },
      });
      ctx.spawnProp({
        id: 'dom_phalanx_right',
        kind: 'spear_barrier',
        x: WORLD_WIDTH - 130,
        y: WORLD_HEIGHT * 0.5,
        w: 28,
        h: WORLD_HEIGHT - 160,
        vx: 0,
        vy: 0,
        angle: Math.PI,
        radius: 36,
        active: true,
        timer: domain.duration,
        maxTimer: domain.duration,
        ownerId: caster.id,
        color: '#38f6ff',
        glowColor: '#e0f2fe',
        data: { domainProp: true, side: 'right' },
      });
      break;
    }

    case 'aquaman_trident': {
      for (let i = 0; i < 2; i++) {
        ctx.spawnProp({
          id: `dom_shark_${i}`,
          kind: 'shark',
          x: i === 0 ? 180 : WORLD_WIDTH - 180,
          y: WORLD_HEIGHT - 150,
          w: 96,
          h: 44,
          vx: i === 0 ? 410 : -410,
          vy: -240,
          angle: 0,
          radius: 38,
          active: true,
          timer: domain.duration,
          maxTimer: domain.duration,
          ownerId: caster.id,
          color: '#06b6d4',
          glowColor: '#a5f3fc',
          phase: i * Math.PI,
          data: { domainProp: true, hitCooldown: 0 },
        });
      }
      break;
    }

    case 'watergun_tritank': {
      state.windMultiplier = 2.8;
      break;
    }

    default:
      break;
  }
}

export function activateDomain(
  ctx: WeaponActionContext,
  caster: PlayerState
): boolean {
  if (!caster.alive) return false;
  if (caster.domainCharge < DOMAIN_MAX_CHARGE) return false;

  const { state } = ctx;
  const isClash = state.activeDomain !== null;

  // Cleanly end & restore any previously active domain first! (Crucial for UNO conversions!)
  if (isClash) {
    endActiveDomain(state);
    state.prevDomainFlash = 1.0;
    ctx.emitSound({ type: 'domain_clash', volume: 1.0, x: caster.x });
    ctx.addShake(22, 0.45);
    ctx.triggerHitstop(0.08);
    ctx.triggerSlowMo(0.45, 0.32);

    // Clash radial shockwave pushing nearby rivals!
    ctx.spawnParticles(caster.x, caster.y, 1, 'ring', '#ffffff', {
      size: 460,
      life: 0.46,
      maxLife: 0.46,
      additive: true,
    });
    ctx.spawnParticles(caster.x, caster.y, 38, 'spark', '#ffe066', {
      size: 8,
      additive: true,
    });
    for (const enemy of ctx.findEnemies(caster.id)) {
      const dx = enemy.x - caster.x;
      const dy = enemy.y - caster.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      enemy.vx += (dx / dist) * 520;
      enemy.vy += (dy / dist) * 420 - 180;
    }
  } else {
    ctx.emitSound({ type: 'domain_expand', volume: 0.96, x: caster.x });
    ctx.addShake(14, 0.32);
    ctx.triggerHitstop(0.055);
  }

  // Note: read caster.weaponId AFTER any prior UNO domain restoration!
  const weaponId = caster.weaponId;
  const bp = DOMAIN_BLUEPRINTS[weaponId];

  caster.domainCharge = 0;
  caster.domainActive = true;

  const domain: ActiveDomainState = {
    id: `domain_${weaponId}_${Math.floor(state.time * 1000)}`,
    weaponId,
    casterId: caster.id,
    name: bp.name,
    subtitle: bp.subtitle,
    paletteKey: bp.paletteKey,
    timeRemaining: bp.duration,
    duration: bp.duration,
    cutInTimer: DOMAIN_CUTIN_TIME,
    expandProgress: 0,
    clashTimer: isClash ? DOMAIN_CLASH_TIME : 0,
    snapTriggered: false,
    customData: {
      tickTimer: 0.45,
      ringTimer: 0.65,
      hammerTimer: 0.8,
      rainTimer: 0.55,
      bubbleTimer: 0.4,
      blizzardTimer: 0.45,
      coronaTimer: 0.6,
    },
  };

  state.activeDomain = domain;
  spawnDomainInitialEntities(ctx, domain, caster);

  // Opening expanding sigil particles
  ctx.spawnParticles(caster.x, caster.y, 1, 'ring', caster.rimColor, {
    size: 320,
    life: 0.55,
    maxLife: 0.55,
    additive: true,
  });
  ctx.spawnParticles(caster.x, caster.y, 26, 'glow', caster.color, {
    size: 7,
    additive: true,
  });

  return true;
}

export function updateDomain(
  state: GameState,
  dt: number,
  ctxFactory: (player: PlayerState) => WeaponActionContext
): void {
  if (state.prevDomainFlash > 0) {
    state.prevDomainFlash = Math.max(0, state.prevDomainFlash - dt * 2.4);
  }

  const domain = state.activeDomain;
  if (!domain) return;

  domain.timeRemaining -= dt;
  domain.cutInTimer = Math.max(0, domain.cutInTimer - dt);
  domain.clashTimer = Math.max(0, domain.clashTimer - dt);
  domain.expandProgress = Math.min(1, domain.expandProgress + dt * 2.4);

  const caster = state.players.find((p) => p.id === domain.casterId);
  if (!caster || !caster.alive || domain.timeRemaining <= 0) {
    endActiveDomain(state);
    return;
  }

  const ctx = ctxFactory(caster);
  const enemies = ctx.findEnemies(caster.id);

  switch (domain.weaponId) {
    case 'uno_deck': {
      // Gentle float & glow on holographic UNO monoliths
      for (const prop of state.props) {
        if (prop.kind === 'monolith' && prop.data?.domainProp) {
          const baseY = Number(prop.data.baseY ?? prop.y);
          const phase = prop.phase ?? 0;
          prop.y = baseY + Math.sin(state.time * 2.4 + phase) * 18;
          prop.angle = Math.sin(state.time * 1.4 + phase) * 0.2;
        }
      }
      break;
    }

    case 'cap_shield': {
      // 3 orbiting shields around caster auto-reflect enemy projectiles at 1.6x speed!
      const orbitR = 76;
      for (let i = 0; i < 3; i++) {
        const a = state.time * 3.8 + (i / 3) * Math.PI * 2;
        const sx = caster.x + Math.cos(a) * orbitR;
        const sy = caster.y - 6 + Math.sin(a) * orbitR;

        for (const proj of state.projectiles) {
          if (proj.ownerId === caster.id) continue;
          const owner = state.players.find((p) => p.id === proj.ownerId);
          if (owner && state.settings.mode === '2v2' && owner.team === caster.team) continue;
          if (Math.hypot(proj.x - sx, proj.y - sy) <= 28 + proj.radius) {
            proj.ownerId = caster.id;
            proj.vx = -proj.vx * 1.6;
            proj.vy = -proj.vy * 1.6;
            proj.angle = Math.atan2(proj.vy, proj.vx);
            proj.hitIds = [];
            proj.color = '#38f6ff';
            proj.glowColor = '#ffffff';
            ctx.emitSound({ type: 'shield_clang', volume: 0.9, pitch: 1.25, x: sx });
            ctx.spawnParticles(sx, sy, 1, 'ring', '#93c5fd', {
              size: 82,
              life: 0.28,
              maxLife: 0.28,
              additive: true,
            });
            ctx.spawnParticles(sx, sy, 10, 'spark', '#e0f2fe', { size: 5, additive: true });
            for (const e of enemies) {
              if (Math.hypot(e.x - sx, e.y - sy) < 92 + e.radius) {
                const d = Math.max(1, Math.hypot(e.x - sx, e.y - sy));
                ctx.dealDamage(e, 7, ((e.x - sx) / d) * 320, -180, caster.id, 'aegis_ricochet');
              }
            }
          }
        }
      }
      break;
    }

    case 'infinity_gauntlet': {
      // Visual time-slow indicator mirrored onto enemies (Physics reads active domain 0.45x too)
      for (const e of enemies) {
        e.status.slowedByTime = true;
        e.status.slowFactor = 0.45;
      }

      // Climax THE SNAP at timeRemaining <= 1.2s!
      if (!domain.snapTriggered && domain.timeRemaining <= 1.2) {
        domain.snapTriggered = true;
        ctx.emitSound({ type: 'snap', volume: 1.0, x: caster.x });
        ctx.addShake(24, 0.55);
        ctx.triggerHitstop(0.11);
        ctx.triggerSlowMo(0.35, 0.42);
        ctx.spawnParticles(caster.x, caster.y, 1, 'ring', '#ffd15c', {
          size: 980,
          life: 0.65,
          maxLife: 0.65,
          additive: true,
        });
        ctx.spawnParticles(caster.x, caster.y, 50, 'spark', '#fff3b0', {
          size: 8,
          additive: true,
        });

        for (const enemy of enemies) {
          const instantKo = enemy.hp <= 25;
          const dmg = instantKo ? Math.max(35, enemy.hp + 50) : 35;
          const dx = enemy.x - caster.x;
          const dy = enemy.y - caster.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          ctx.dealDamage(
            enemy,
            dmg,
            (dx / d) * 760,
            (dy / d) * 520 - 320,
            caster.id,
            'cosmic_snap',
            true
          );
          ctx.spawnParticles(enemy.x, enemy.y, 32, 'smoke', '#fbbf24', {
            size: 7,
            vx: 60,
            vy: -90,
            additive: true,
          });
        }
      }
      break;
    }

    case 'stormbreaker': {
      state.windMultiplier = 4.0;
      let t = Number(domain.customData.tickTimer ?? 0.9) - dt;
      if (t <= 0) {
        t = 0.95;
        const target = enemies[Math.floor(Math.random() * Math.max(1, enemies.length))];
        const tx = target ? clamp(target.x + (Math.random() - 0.5) * 90, 120, WORLD_WIDTH - 120) : WORLD_WIDTH * (0.25 + Math.random() * 0.5);
        ctx.spawnProp({
          kind: 'bifrost_beam',
          x: tx,
          y: WORLD_HEIGHT * 0.5,
          w: 76,
          h: WORLD_HEIGHT,
          vx: 0,
          vy: 0,
          angle: 0,
          radius: 42,
          active: true,
          timer: 0.55,
          maxTimer: 0.55,
          ownerId: caster.id,
          color: '#38f6ff',
          glowColor: '#ffffff',
          data: { domainProp: true, struck: false },
        });
        ctx.spawnProp({
          kind: 'lightning_pillar',
          x: tx,
          y: WORLD_HEIGHT * 0.5,
          w: 58,
          h: WORLD_HEIGHT,
          vx: 0,
          vy: 0,
          angle: 0,
          radius: 36,
          active: true,
          timer: 0.45,
          maxTimer: 0.45,
          ownerId: caster.id,
          color: '#7ef9ff',
          glowColor: '#ffe066',
          data: { domainProp: true },
        });
        ctx.emitSound({ type: 'thunder', volume: 0.85, pitch: 0.95, x: tx });
        ctx.addShake(10, 0.2);
        for (const e of enemies) {
          if (Math.abs(e.x - tx) <= 58 + e.radius) {
            ctx.dealDamage(e, 14, (e.x >= tx ? 1 : -1) * 320, -400, caster.id, 'bifrost_strike');
          }
        }
      }
      domain.customData.tickTimer = t;
      break;
    }

    case 'mjolnir': {
      // Downward static thunder aura reminding foes of 2x gravity
      let t = Number(domain.customData.tickTimer ?? 0.9) - dt;
      if (t <= 0) {
        t = 1.1;
        for (const e of enemies) {
          ctx.spawnParticles(e.x, e.y - 26, 8, 'lightning', '#93c5fd', {
            vy: 280,
            size: 5,
            additive: true,
          });
        }
      }
      domain.customData.tickTimer = t;
      break;
    }

    case 'iron_man_repulsors': {
      caster.status.flightFuel = 1;
      let idx = 0;
      for (const prop of state.props) {
        if (prop.kind !== 'drone' || !prop.data?.domainProp) continue;
        const phase = (prop.phase ?? 0) + state.time * 1.15;
        const targetX = clamp(caster.x + Math.cos(phase) * 230, 100, WORLD_WIDTH - 100);
        const targetY = clamp(150 + (idx % 2) * 140 + Math.sin(phase * 1.8) * 55, 90, 480);
        prop.x += (targetX - prop.x) * Math.min(1, dt * 3.8);
        prop.y += (targetY - prop.y) * Math.min(1, dt * 3.8);
        idx++;

        const nearest = ctx.findNearestEnemy(caster.id, prop.x, prop.y, 1200);
        if (nearest) {
          prop.angle = Math.atan2(nearest.y - prop.y, nearest.x - prop.x);
          let cd = Number(prop.data.fireCooldown ?? 0.9) - dt;
          if (cd <= 0) {
            cd = 1.35;
            ctx.spawnProjectile({
              ownerId: caster.id,
              weaponId: 'iron_man_repulsors',
              kind: 'drone_repulsor',
              x: prop.x + Math.cos(prop.angle) * 20,
              y: prop.y + Math.sin(prop.angle) * 20,
              vx: Math.cos(prop.angle) * 860,
              vy: Math.sin(prop.angle) * 860,
              radius: 8,
              damage: 6,
              knockback: 180,
              life: 1.1,
              maxLife: 1.1,
              color: '#38f6ff',
              glowColor: '#ffd15c',
              angle: prop.angle,
              spin: 0,
              bouncesLeft: 0,
              piercing: false,
              returnToOwner: false,
              returning: false,
              gravityScale: 0,
            });
            ctx.emitSound({ type: 'laser', volume: 0.42, pitch: 1.55, x: prop.x });
          }
          prop.data.fireCooldown = cd;
        }
      }
      break;
    }

    case 'panther_claws': {
      // +45% caster speed boost applied gently alongside steering
      if (Math.abs(caster.input.moveX) > 0.15) {
        caster.vx += caster.input.moveX * 260 * dt;
      }
      caster.status.kineticCharge = Math.min(100, caster.status.kineticCharge + dt * 14);
      break;
    }

    case 'hawkeye_bow': {
      // Track enemies with eagle_lock reticles
      for (const e of enemies) {
        const lock = state.props.find((p) => p.kind === 'eagle_lock' && p.targetId === e.id);
        if (lock) {
          lock.x = e.x;
          lock.y = e.y;
          lock.angle += dt * 2.4;
        }
      }
      // Periodic arrow_rain sky volleys!
      let rainT = Number(domain.customData.rainTimer ?? 0.7) - dt;
      if (rainT <= 0) {
        rainT = 1.15;
        const target = enemies[Math.floor(Math.random() * Math.max(1, enemies.length))];
        const rx = target ? clamp(target.x, 120, WORLD_WIDTH - 120) : WORLD_WIDTH * 0.5;
        ctx.spawnProp({
          kind: 'arrow_rain',
          x: rx,
          y: 90,
          w: 160,
          h: 36,
          vx: 0,
          vy: 0,
          angle: 0,
          radius: 75,
          active: true,
          timer: 0.65,
          maxTimer: 0.65,
          ownerId: caster.id,
          color: '#c084fc',
          glowColor: '#ffe066',
          data: { domainProp: true },
        });
        for (let i = -2; i <= 2; i++) {
          ctx.spawnProjectile({
            ownerId: caster.id,
            weaponId: 'hawkeye_bow',
            kind: 'hawkeye_arrow',
            x: rx + i * 32,
            y: 72 - Math.abs(i) * 14,
            vx: (Math.random() - 0.5) * 40,
            vy: 940,
            radius: 7,
            damage: 6,
            knockback: 180,
            life: 1.0,
            maxLife: 1.0,
            color: '#ffe066',
            glowColor: '#c084fc',
            angle: Math.PI * 0.5,
            spin: 0,
            bouncesLeft: 0,
            piercing: false,
            returnToOwner: false,
            returning: false,
            gravityScale: 0.25,
            arrowKind: 'fan',
          });
        }
        ctx.emitSound({ type: 'bow_release', volume: 0.72, pitch: 1.18, x: rx });
      }
      domain.customData.rainTimer = rainT;
      break;
    }

    case 'ten_rings': {
      // Coiling luminous Spirit Dragon patrolling & knocking back foes!
      const dragon = state.props.find((p) => p.kind === 'dragon' && p.data?.domainProp);
      if (dragon) {
        dragon.phase = (dragon.phase ?? 0) + dt * 3.1;
        dragon.x += dragon.vx * dt;
        dragon.y = 360 + Math.sin(dragon.phase) * 185;
        if (dragon.x < 140) {
          dragon.x = 140;
          dragon.vx = Math.abs(dragon.vx);
        } else if (dragon.x > WORLD_WIDTH - 140) {
          dragon.x = WORLD_WIDTH - 140;
          dragon.vx = -Math.abs(dragon.vx);
        }
        dragon.angle = Math.atan2(Math.cos(dragon.phase) * 185 * 3.1, dragon.vx);

        const hitCd = Math.max(0, Number(dragon.data?.hitCooldown ?? 0) - dt);
        if (dragon.data) dragon.data.hitCooldown = hitCd;

        if (hitCd <= 0) {
          for (const e of enemies) {
            if (Math.hypot(e.x - dragon.x, e.y - dragon.y) <= dragon.radius + e.radius + 14) {
              ctx.dealDamage(
                e,
                11,
                Math.sign(dragon.vx || 1) * 460,
                -280,
                caster.id,
                'talo_dragon'
              );
              if (dragon.data) dragon.data.hitCooldown = 0.45;
              ctx.spawnParticles(e.x, e.y, 12, 'glow', '#ffd15c', { size: 6, additive: true });
            }
          }
        }
      }

      // Periodic spiral ring volley from caster!
      let rt = Number(domain.customData.ringTimer ?? 0.9) - dt;
      if (rt <= 0) {
        rt = 1.25;
        const base = state.time * 4;
        for (let i = 0; i < 6; i++) {
          const a = base + (i / 6) * Math.PI * 2;
          ctx.spawnProjectile({
            ownerId: caster.id,
            weaponId: 'ten_rings',
            kind: 'ten_ring_shot',
            x: caster.x + Math.cos(a) * 28,
            y: caster.y + Math.sin(a) * 28,
            vx: Math.cos(a) * 640,
            vy: Math.sin(a) * 640,
            radius: 10,
            damage: 6,
            knockback: 220,
            life: 1.05,
            maxLife: 1.05,
            color: i % 2 === 0 ? '#ffd15c' : '#38f6ff',
            glowColor: '#ffffff',
            angle: a,
            spin: 18,
            bouncesLeft: 1,
            piercing: false,
            returnToOwner: false,
            returning: false,
            gravityScale: 0,
          });
        }
        ctx.emitSound({ type: 'ring_chime', volume: 0.72, pitch: 1.35, x: caster.x });
      }
      domain.customData.ringTimer = rt;
      break;
    }

    case 'aquaman_trident': {
      for (const shark of state.props) {
        if (shark.kind !== 'shark' || !shark.data?.domainProp) continue;
        shark.x += shark.vx * dt;
        shark.vy += 460 * dt;
        shark.y += shark.vy * dt;
        if (shark.y > WORLD_HEIGHT - 120) {
          shark.y = WORLD_HEIGHT - 120;
          shark.vy = -340 - Math.random() * 140;
          ctx.spawnParticles(shark.x, shark.y, 10, 'droplet', '#7dd3fc', { size: 6, additive: true });
        }
        if (shark.x < 120) {
          shark.x = 120;
          shark.vx = Math.abs(shark.vx);
        } else if (shark.x > WORLD_WIDTH - 120) {
          shark.x = WORLD_WIDTH - 120;
          shark.vx = -Math.abs(shark.vx);
        }
        shark.angle = Math.atan2(shark.vy, shark.vx);

        const cd = Math.max(0, Number(shark.data.hitCooldown ?? 0) - dt);
        shark.data.hitCooldown = cd;
        if (cd <= 0) {
          for (const e of enemies) {
            if (Math.hypot(e.x - shark.x, e.y - shark.y) <= shark.radius + e.radius + 8) {
              ctx.dealDamage(e, 12, Math.sign(shark.vx || 1) * 440, -320, caster.id, 'spectral_shark');
              shark.data.hitCooldown = 0.55;
            }
          }
        }
      }
      break;
    }

    case 'green_lantern_ring': {
      // Auto-conjure emerald safety platforms beneath caster when airborne over pits!
      caster.status.lanternPlatformCooldown = Math.max(0, caster.status.lanternPlatformCooldown - dt);
      if (!caster.grounded && caster.vy > 100 && caster.y > 540 && caster.status.lanternPlatformCooldown <= 0) {
        caster.status.lanternPlatformCooldown = 0.9;
        ctx.spawnPlatform({
          id: `dom_plat_lantern_${Math.floor(state.time * 1000)}`,
          x: clamp(caster.x - 68, 60, WORLD_WIDTH - 196),
          y: caster.y + 42,
          w: 136,
          h: 18,
          kind: 'construct',
          angle: 0,
          vx: 0,
          vy: 0,
          active: true,
          color: '#10b981',
          rimColor: '#99ffd0',
          ownerId: caster.id,
          ttl: 4.5,
          maxTtl: 4.5,
        });
        ctx.emitSound({ type: 'construct', volume: 0.72, pitch: 1.3, x: caster.x });
      }

      // Drop construct hammers onto rivals!
      let ht = Number(domain.customData.hammerTimer ?? 1.0) - dt;
      if (ht <= 0) {
        ht = 1.55;
        const target = enemies[Math.floor(Math.random() * Math.max(1, enemies.length))];
        if (target) {
          ctx.spawnProp({
            kind: 'construct_hammer',
            x: target.x,
            y: Math.max(80, target.y - 260),
            w: 92,
            h: 64,
            vx: 0,
            vy: 980,
            angle: 0,
            radius: 44,
            active: true,
            timer: 0.75,
            maxTimer: 0.75,
            ownerId: caster.id,
            color: '#22f08a',
            glowColor: '#b3ffe0',
            data: { domainProp: true, impacted: false },
          });
        }
      }
      domain.customData.hammerTimer = ht;

      for (const prop of state.props) {
        if (prop.kind !== 'construct_hammer' || !prop.data?.domainProp) continue;
        prop.y += prop.vy * dt;
        if (!prop.data.impacted) {
          for (const e of enemies) {
            if (Math.hypot(e.x - prop.x, e.y - prop.y) <= prop.radius + e.radius) {
              prop.data.impacted = true;
              ctx.dealDamage(e, 14, 0, 520, caster.id, 'emerald_hammer');
              ctx.spawnParticles(prop.x, prop.y, 18, 'shard', '#38f5a8', { size: 7, additive: true });
              ctx.emitSound({ type: 'hit_heavy', volume: 0.9, pitch: 0.85, x: prop.x });
              ctx.addShake(11, 0.2);
              break;
            }
          }
        }
      }
      break;
    }

    case 'hawkman_mace': {
      caster.status.jumpsRemaining = 3;
      let t = Number(domain.customData.tickTimer ?? 0.95) - dt;
      if (t <= 0) {
        t = 1.15;
        const target = enemies[Math.floor(Math.random() * Math.max(1, enemies.length))];
        const tx = target ? target.x : WORLD_WIDTH * 0.5;
        ctx.spawnProp({
          kind: 'lightning_pillar',
          x: tx,
          y: WORLD_HEIGHT * 0.5,
          w: 52,
          h: WORLD_HEIGHT,
          vx: 0,
          vy: 0,
          angle: 0,
          radius: 34,
          active: true,
          timer: 0.42,
          maxTimer: 0.42,
          ownerId: caster.id,
          color: '#f59e0b',
          glowColor: '#fef08a',
          data: { domainProp: true },
        });
        ctx.emitSound({ type: 'thunder', volume: 0.78, pitch: 1.18, x: tx });
        for (const e of enemies) {
          if (Math.abs(e.x - tx) <= 50 + e.radius) {
            ctx.dealDamage(e, 11, (e.x >= tx ? 1 : -1) * 260, -340, caster.id, 'thanagar_pillar');
          }
        }
      }
      domain.customData.tickTimer = t;
      break;
    }

    case 'watergun_tritank': {
      state.windMultiplier = 2.8;
      if (Math.random() < 0.65) {
        ctx.spawnParticles(Math.random() * WORLD_WIDTH, 20, 2, 'droplet', '#38bdf8', {
          vx: 140,
          vy: 560,
          size: 5,
          additive: true,
        });
      }
      break;
    }

    case 'watergun_vortex': {
      let bt = Number(domain.customData.bubbleTimer ?? 0.5) - dt;
      if (bt <= 0) {
        bt = 0.85;
        const bx = 140 + Math.random() * (WORLD_WIDTH - 280);
        ctx.spawnProp({
          kind: 'bubble_orb',
          x: bx,
          y: WORLD_HEIGHT - 90,
          w: 56,
          h: 56,
          vx: (Math.random() - 0.5) * 90,
          vy: -135 - Math.random() * 55,
          angle: 0,
          radius: 28,
          active: true,
          timer: 4.5,
          maxTimer: 4.5,
          ownerId: caster.id,
          color: '#2dd4bf',
          glowColor: '#e0f2fe',
          data: { domainProp: true },
        });
      }
      domain.customData.bubbleTimer = bt;
      for (const b of state.props) {
        if (b.kind === 'bubble_orb' && b.data?.domainProp) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          for (const e of enemies) {
            if (Math.hypot(e.x - b.x, e.y - b.y) <= b.radius + e.radius) {
              e.status.bubbledTimer = Math.max(e.status.bubbledTimer, 1.1);
              b.timer = 0;
              ctx.spawnParticles(b.x, b.y, 10, 'bubble', '#99f6e4', { size: 7, additive: true });
            }
          }
        }
      }
      break;
    }

    case 'fantasy_scythe': {
      let blt = Number(domain.customData.blizzardTimer ?? 0.55) - dt;
      if (blt <= 0) {
        blt = 1.1;
        for (const e of enemies) {
          e.status.frozenTimer = Math.max(e.status.frozenTimer, 0.35);
          ctx.spawnParticles(e.x, e.y, 10, 'shard', '#7dd3fc', { size: 6, additive: true });
          ctx.dealDamage(e, 4, 0, 0, caster.id, 'absolute_zero');
        }
        ctx.emitSound({ type: 'ice_freeze', volume: 0.65, pitch: 1.28, x: caster.x });
      }
      domain.customData.blizzardTimer = blt;
      break;
    }

    case 'fantasy_battleaxe': {
      let ct = Number(domain.customData.coronaTimer ?? 0.65) - dt;
      if (ct <= 0) {
        ct = 0.95;
        ctx.spawnParticles(caster.x, caster.y, 1, 'ring', '#ffd15c', {
          size: 260,
          life: 0.4,
          maxLife: 0.4,
          additive: true,
        });
        ctx.spawnParticles(caster.x, caster.y, 16, 'ember', '#ff6b35', { size: 7, additive: true });
        for (const e of enemies) {
          const dist = Math.hypot(e.x - caster.x, e.y - caster.y);
          if (dist <= 260 + e.radius) {
            const d = Math.max(1, dist);
            ctx.dealDamage(e, 8, ((e.x - caster.x) / d) * 380, -220, caster.id, 'solar_supernova');
            e.status.burnTimer = Math.max(e.status.burnTimer, 1.5);
            e.status.burnOwnerId = caster.id;
          }
        }
        ctx.emitSound({ type: 'burn', volume: 0.78, pitch: 0.95, x: caster.x });
      }
      domain.customData.coronaTimer = ct;
      break;
    }
  }
}
