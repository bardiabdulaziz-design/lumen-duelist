import {
  ALL_MAP_IDS,
  DEFAULT_JUMP_HOLD_TIME,
  DEFAULT_MAX_JUMPS,
  DOMAIN_MAX_CHARGE,
  FIXED_DT,
  MAX_FRAME_DT,
  PLAYER_HEIGHT,
  PLAYER_MAX_HP,
  PLAYER_PRESETS,
  PLAYER_RADIUS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../constants';
import { createMapInstance } from '../maps/mapRegistry';
import type {
  DynamicProp,
  GameCallbacks,
  GameState,
  MapId,
  MatchPhase,
  MatchSettings,
  MeleeArc,
  Particle,
  ParticleKind,
  Platform,
  PlayerInputState,
  PlayerState,
  Projectile,
  SlotConfig,
  SoundEvent,
  StatusEffects,
  Vec2,
  WeaponActionContext,
} from '../types';
import { updateBotInput } from './BotAI';
import { addDomainCharge, applyDamage, stepPlayerPhysics, type DamageHooks } from './Physics';
import { createStickmanRig, updateStickmanRig } from './StickmanRig';

export interface GameLoopCallbacks extends GameCallbacks {
  onDamageModify?: (
    victim: PlayerState,
    attacker: PlayerState | null,
    amount: number,
    cause: string,
    ctx: WeaponActionContext
  ) => number;
  onActivateDomain?: (ctx: WeaponActionContext, caster: PlayerState) => boolean;
  onEndDomain?: (state: GameState) => void;
}

const COUNTDOWN_DURATION = 1.8;
const ROUND_OVER_DURATION = 1.65;

let idCounter = 1;
function nextEntityId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${idCounter}`;
}

function createEmptyInput(): PlayerInputState {
  return {
    moveX: 0,
    moveY: 0,
    aimX: 1,
    aimY: 0,
    aimActive: false,
    aimMagnitude: 0,
    jumpPressed: false,
    jumpHeld: false,
    attackTriggered: false,
    attackHeld: false,
    abilityTriggered: false,
    domainTriggered: false,
    cancelAim: false,
    dropThrough: false,
  };
}

function createInitialStatus(weaponId: PlayerState['weaponId']): StatusEffects {
  return {
    gluedTimer: 0,
    frozenTimer: 0,
    burnTimer: 0,
    burnTickTimer: 0.45,
    burnOwnerId: -1,
    reversedTimer: 0,
    pinnedTimer: 0,
    bubbledTimer: 0,
    bubbleEntityId: null,
    invulnTimer: 0.35,
    shieldActive: false,
    kineticCharge: 0,
    flightFuel: 1,
    jumpsRemaining: weaponId === 'hawkman_mace' ? 4 : DEFAULT_MAX_JUMPS,
    jumpCooldown: 0,
    unoColor: 'green',
    unoMode: 'normal',
    unoDeckIndex: 0,
    savedWeaponId: null,
    stoneIndex: 0,
    arrowIndex: 0,
    constructIndex: 0,
    grappleTarget: null,
    grappleTimer: 0,
    ringAngles: Array.from({ length: 10 }, (_, idx) => (idx * Math.PI * 2) / 10),
    vortexRecoil: 0,
    whirlTimer: 0,
    shieldOut: false,
    axeOut: false,
    lanternPlatformCooldown: 0,
    slowedByTime: false,
    slowFactor: 1,
  };
}

export function createDefaultSettings(): MatchSettings {
  const slots: [SlotConfig, SlotConfig, SlotConfig, SlotConfig] = [
    {
      slotIndex: 0,
      control: 'human',
      name: PLAYER_PRESETS[0].name,
      color: PLAYER_PRESETS[0].color,
      rimColor: PLAYER_PRESETS[0].rimColor,
      accessory: PLAYER_PRESETS[0].defaultAccessory,
      weaponId: 'uno_deck',
      team: 0,
    },
    {
      slotIndex: 1,
      control: 'bot_normal',
      name: PLAYER_PRESETS[1].name,
      color: PLAYER_PRESETS[1].color,
      rimColor: PLAYER_PRESETS[1].rimColor,
      accessory: PLAYER_PRESETS[1].defaultAccessory,
      weaponId: 'stormbreaker',
      team: 1,
    },
    {
      slotIndex: 2,
      control: 'bot_normal',
      name: PLAYER_PRESETS[2].name,
      color: PLAYER_PRESETS[2].color,
      rimColor: PLAYER_PRESETS[2].rimColor,
      accessory: PLAYER_PRESETS[2].defaultAccessory,
      weaponId: 'cap_shield',
      team: 2,
    },
    {
      slotIndex: 3,
      control: 'bot_easy',
      name: PLAYER_PRESETS[3].name,
      color: PLAYER_PRESETS[3].color,
      rimColor: PLAYER_PRESETS[3].rimColor,
      accessory: PLAYER_PRESETS[3].defaultAccessory,
      weaponId: 'infinity_gauntlet',
      team: 3,
    },
  ];

  return {
    mode: 'ffa',
    bestOf: 0,
    mapId: 'nibel_canopy',
    abilityTriggerMode: 'both',
    leftyMode: false,
    sfxVolume: 0.7,
    ambientVolume: 0.35,
    reducedMotion: false,
    showAimArc: true,
    showFps: false,
    maxHp: PLAYER_MAX_HP,
    moveSpeedScale: 1.0,
    jumpHeightScale: 1.0,
    fallSpeedScale: 1.0,
    jumpHoldTime: DEFAULT_JUMP_HOLD_TIME,
    knockbackScale: 1.0,
    slots,
  };
}

function resolveMapId(settingMapId: MapId | 'random'): MapId {
  if (settingMapId === 'random') {
    const idx = Math.floor(Math.random() * ALL_MAP_IDS.length);
    return ALL_MAP_IDS[idx] ?? 'nibel_canopy';
  }
  return settingMapId;
}

function spawnPlayerFromSlot(
  slot: SlotConfig,
  spawn: Vec2,
  settings: MatchSettings,
  prevRoundsWon = 0,
  prevKills = 0,
  prevDeaths = 0,
  prevDealt = 0,
  prevTaken = 0
): PlayerState {
  const facing: 1 | -1 = spawn.x <= WORLD_WIDTH * 0.5 ? 1 : -1;
  const maxHp = Math.max(20, Math.round(settings.maxHp || PLAYER_MAX_HP));
  const input = createEmptyInput();
  input.aimX = facing;
  input.aimY = 0;

  return {
    id: slot.slotIndex,
    slot: slot.control,
    name: slot.name,
    team: slot.team,
    color: slot.color,
    rimColor: slot.rimColor,
    accessory: slot.accessory,
    weaponId: slot.weaponId,
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    radius: PLAYER_RADIUS,
    height: PLAYER_HEIGHT,
    hp: maxHp,
    maxHp,
    alive: true,
    grounded: false,
    onPlatformId: null,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    dropThroughTimer: 0,
    facing,
    aimAngle: facing === 1 ? 0 : Math.PI,
    aimPower: 1,
    aiming: false,
    attackCooldown: 0,
    abilityCooldown: 0,
    domainCharge: 0,
    domainActive: false,
    roundsWon: prevRoundsWon,
    kills: prevKills,
    deaths: prevDeaths,
    damageDealt: prevDealt,
    damageTaken: prevTaken,
    lastHitBy: null,
    lastHitTime: -999,
    hitFlashTimer: 0,
    rig: createStickmanRig(spawn.x, spawn.y, facing),
    status: createInitialStatus(slot.weaponId),
    input,
    custom: {},
  };
}

function cloneSettings(settings: MatchSettings): MatchSettings {
  return {
    ...settings,
    slots: [
      { ...settings.slots[0] },
      { ...settings.slots[1] },
      { ...settings.slots[2] },
      { ...settings.slots[3] },
    ],
  };
}

function buildPlayersForMap(
  settings: MatchSettings,
  spawnPoints: Vec2[],
  preserveStats?: PlayerState[]
): PlayerState[] {
  const players: PlayerState[] = [];
  const activeSlots = settings.slots.filter((s) => s.control !== 'off');
  const maxCount = settings.mode === '1v1' ? Math.min(2, activeSlots.length) : activeSlots.length;

  for (let i = 0; i < maxCount; i++) {
    const slot = activeSlots[i];
    const spawn = spawnPoints[i % Math.max(1, spawnPoints.length)] ?? {
      x: 320 + i * 320,
      y: 360,
    };
    const prev = preserveStats?.find((p) => p.id === slot.slotIndex);
    players.push(
      spawnPlayerFromSlot(
        slot,
        spawn,
        settings,
        prev?.roundsWon ?? 0,
        prev?.kills ?? 0,
        prev?.deaths ?? 0,
        prev?.damageDealt ?? 0,
        prev?.damageTaken ?? 0
      )
    );
  }
  return players;
}

export function createInitialGameState(settings?: MatchSettings): GameState {
  const resolvedSettings = cloneSettings(settings ?? createDefaultSettings());
  const currentMapId = resolveMapId(resolvedSettings.mapId);
  const map = createMapInstance(currentMapId);
  const players = buildPlayersForMap(resolvedSettings, map.spawnPoints);

  return {
    phase: 'menu',
    time: 0,
    roundNumber: 1,
    countdownTimer: 0,
    roundWinnerId: null,
    roundWinnerTeam: null,
    matchWinnerId: null,
    matchWinnerTeam: null,
    matchOverTimer: 0,
    hitstopTimer: 0,
    slowMoTimer: 0,
    slowMoFactor: 1,
    windMultiplier: map.windBase > 0 ? map.windBase : 1,
    currentMapId,
    map,
    platforms: map.platforms,
    props: map.props,
    hazards: map.hazards,
    players,
    projectiles: [],
    meleeArcs: [],
    activeDomain: null,
    prevDomainFlash: 0,
    camera: {
      x: WORLD_WIDTH * 0.5,
      y: WORLD_HEIGHT * 0.5,
      zoom: 1,
      targetX: WORLD_WIDTH * 0.5,
      targetY: WORLD_HEIGHT * 0.5,
      targetZoom: 1,
      shakeMag: 0,
      shakeX: 0,
      shakeY: 0,
      shakeTimer: 0,
    },
    settings: resolvedSettings,
    pendingSounds: [],
  };
}

export class GameLoop {
  readonly state: GameState;
  private callbacks: GameLoopCallbacks;
  private accumulator = 0;
  private roundOverTimer = 0;
  private lastCountdownInt = 0;
  private damageHooks: DamageHooks | null = null;

  constructor(
    settingsOrState?: MatchSettings | GameState,
    callbacks: GameLoopCallbacks = {}
  ) {
    if (settingsOrState && 'phase' in settingsOrState) {
      this.state = settingsOrState;
    } else {
      this.state = createInitialGameState(settingsOrState);
    }
    this.callbacks = callbacks;
    this.wireParticleCallback();
  }

  private wireParticleCallback(): void {
    this.state.spawnParticlesCallback = (x, y, count, kind, color, options) => {
      this.spawnParticles(x, y, count, kind, color, options);
    };
  }

  setCallbacks(callbacks: GameLoopCallbacks): void {
    this.callbacks = callbacks;
  }

  setDamageHooks(hooks: DamageHooks | null): void {
    this.damageHooks = hooks;
  }

  getState(): GameState {
    return this.state;
  }

  updateSettings(patch: Partial<MatchSettings>): void {
    const prevMaxHp = Math.max(20, Math.round(this.state.settings.maxHp || PLAYER_MAX_HP));
    if (patch.slots) {
      this.state.settings.slots = [
        { ...patch.slots[0] },
        { ...patch.slots[1] },
        { ...patch.slots[2] },
        { ...patch.slots[3] },
      ];
    }
    const { slots: _ignored, ...rest } = patch;
    Object.assign(this.state.settings, rest);

    if (
      patch.mapId &&
      patch.mapId !== 'random' &&
      (this.state.phase === 'menu' || this.state.phase === 'setup')
    ) {
      this.loadMap(patch.mapId);
    }
    if (
      patch.slots &&
      (this.state.phase === 'menu' || this.state.phase === 'setup')
    ) {
      this.state.players = buildPlayersForMap(
        this.state.settings,
        this.state.map.spawnPoints
      );
    } else if (patch.maxHp !== undefined) {
      const nextMax = Math.max(20, Math.round(this.state.settings.maxHp || PLAYER_MAX_HP));
      if (nextMax !== prevMaxHp) {
        if (
          this.state.phase === 'playing' ||
          this.state.phase === 'countdown' ||
          this.state.phase === 'paused' ||
          this.state.phase === 'round_over'
        ) {
          for (let i = 0; i < this.state.players.length; i++) {
            const p = this.state.players[i];
            const ratio = p.maxHp > 0 ? p.hp / p.maxHp : 1;
            p.maxHp = nextMax;
            p.hp = p.alive ? Math.max(1, Math.min(nextMax, Math.round(nextMax * ratio))) : 0;
          }
        } else if (this.state.phase === 'menu' || this.state.phase === 'setup') {
          for (let i = 0; i < this.state.players.length; i++) {
            const p = this.state.players[i];
            p.maxHp = nextMax;
            p.hp = nextMax;
          }
        }
      }
    }
    this.callbacks.onStateChange?.(this.state);
  }

  private loadMap(mapId: MapId): void {
    const map = createMapInstance(mapId);
    this.state.currentMapId = mapId;
    this.state.map = map;
    this.state.platforms = map.platforms;
    this.state.props = map.props;
    this.state.hazards = map.hazards;
    this.state.windMultiplier = map.windBase > 0 ? map.windBase : 1;
  }

  startMatch(settings?: MatchSettings): void {
    if (settings) {
      this.state.settings = cloneSettings(settings);
    }
    this.callbacks.onEndDomain?.(this.state);
    this.state.activeDomain = null;
    this.state.roundNumber = 1;
    this.state.roundWinnerId = null;
    this.state.roundWinnerTeam = null;
    this.state.matchWinnerId = null;
    this.state.matchWinnerTeam = null;
    this.state.matchOverTimer = 0;
    this.state.hitstopTimer = 0;
    this.state.slowMoTimer = 0;
    this.state.slowMoFactor = 1;
    this.state.projectiles = [];
    this.state.meleeArcs = [];
    this.accumulator = 0;

    const mapId = resolveMapId(this.state.settings.mapId);
    this.loadMap(mapId);
    this.state.players = buildPlayersForMap(
      this.state.settings,
      this.state.map.spawnPoints
    );
    this.callbacks.onRoundReset?.(this.state);

    if (this.state.settings.mode === 'training') {
      this.state.phase = 'playing';
      this.state.countdownTimer = 0;
      this.emitSound({ type: 'round_start', volume: 0.85 });
    } else {
      this.state.phase = 'countdown';
      this.state.countdownTimer = COUNTDOWN_DURATION;
      this.lastCountdownInt = Math.ceil(COUNTDOWN_DURATION);
      this.emitSound({ type: 'countdown_tick', volume: 0.75, pitch: 1 });
    }
    this.callbacks.onStateChange?.(this.state);
  }

  resetRound(): void {
    this.callbacks.onEndDomain?.(this.state);
    this.state.activeDomain = null;
    this.state.projectiles = [];
    this.state.meleeArcs = [];
    this.state.hitstopTimer = 0;
    this.state.slowMoTimer = 0;
    this.state.slowMoFactor = 1;
    this.state.roundWinnerId = null;
    this.state.roundWinnerTeam = null;
    this.roundOverTimer = 0;

    const mapId =
      this.state.settings.mapId === 'random'
        ? resolveMapId('random')
        : this.state.currentMapId;
    this.loadMap(mapId);
    this.state.players = buildPlayersForMap(
      this.state.settings,
      this.state.map.spawnPoints,
      this.state.players
    );
    this.callbacks.onRoundReset?.(this.state);

    if (this.state.settings.mode === 'training') {
      this.state.phase = 'playing';
      this.state.countdownTimer = 0;
      this.emitSound({ type: 'round_start', volume: 0.85 });
    } else {
      this.state.phase = 'countdown';
      this.state.countdownTimer = COUNTDOWN_DURATION;
      this.lastCountdownInt = Math.ceil(COUNTDOWN_DURATION);
      this.emitSound({ type: 'countdown_tick', volume: 0.75, pitch: 1 });
    }
    this.callbacks.onStateChange?.(this.state);
  }

  nextRound(): void {
    this.state.roundNumber += 1;
    this.resetRound();
  }

  setPhase(phase: MatchPhase): void {
    const prev = this.state.phase;
    this.state.phase = phase;
    if (phase === 'countdown') {
      this.state.countdownTimer = COUNTDOWN_DURATION;
      this.lastCountdownInt = Math.ceil(COUNTDOWN_DURATION);
    }
    if (phase === 'menu' || phase === 'setup') {
      this.callbacks.onEndDomain?.(this.state);
      this.state.activeDomain = null;
      this.state.projectiles = [];
      this.state.meleeArcs = [];
      if (this.state.players.length === 0) {
        this.state.players = buildPlayersForMap(
          this.state.settings,
          this.state.map.spawnPoints
        );
      }
    }
    if (prev !== phase) {
      this.callbacks.onStateChange?.(this.state);
    }
  }

  togglePause(): void {
    if (this.state.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.state.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  emitSound(event: SoundEvent): void {
    this.callbacks.onSound?.(event);
  }

  addShake(magnitude: number, duration = 0.18): void {
    if (!Number.isFinite(magnitude)) return;
    this.state.camera.shakeMag = Math.max(this.state.camera.shakeMag, magnitude);
    this.state.camera.shakeTimer = Math.max(this.state.camera.shakeTimer, duration);
  }

  triggerHitstop(duration: number): void {
    if (!Number.isFinite(duration)) return;
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, duration);
  }

  triggerSlowMo(factor: number, duration: number): void {
    if (!Number.isFinite(factor) || !Number.isFinite(duration)) return;
    this.state.slowMoFactor = Math.max(0.15, Math.min(1, factor));
    this.state.slowMoTimer = Math.max(this.state.slowMoTimer, duration);
  }

  spawnParticles(
    x: number,
    y: number,
    count: number,
    kind: ParticleKind,
    color: string,
    options?: Partial<Particle>
  ): void {
    if (this.callbacks.onSpawnParticle && options) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 190;
        this.callbacks.onSpawnParticle({
          x,
          y,
          vx: options.vx ?? Math.cos(angle) * speed,
          vy: options.vy ?? Math.sin(angle) * speed - 40,
          size: options.size ?? 3.5 + Math.random() * 3.5,
          life: options.life ?? 0.35 + Math.random() * 0.35,
          maxLife: options.maxLife ?? 0.7,
          color: options.color ?? color,
          alpha: options.alpha ?? 1,
          kind,
          drag: options.drag ?? 0.92,
          gravityScale: options.gravityScale ?? (kind === 'spark' ? 0.5 : 0.15),
          rotation: options.rotation ?? Math.random() * Math.PI * 2,
          vRot: options.vRot ?? (Math.random() - 0.5) * 8,
          additive: options.additive ?? (kind === 'glow' || kind === 'spark' || kind === 'ring' || kind === 'lightning'),
        });
      }
      return;
    }

    if (this.callbacks.onSpawnBurst) {
      this.callbacks.onSpawnBurst(x, y, count, kind, color, options?.vx ? Math.abs(options.vx) : undefined);
      return;
    }

    if (this.callbacks.onSpawnParticle) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 190;
        this.callbacks.onSpawnParticle({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          size: 3.5 + Math.random() * 3.5,
          life: 0.45,
          maxLife: 0.45,
          color,
          alpha: 1,
          kind,
          drag: 0.92,
          gravityScale: 0.25,
          rotation: angle,
          vRot: 0,
          additive: kind === 'glow' || kind === 'spark' || kind === 'ring' || kind === 'lightning',
        });
      }
    }
  }

  findEnemies(ownerId: number): PlayerState[] {
    const owner = this.state.players.find((p) => p.id === ownerId);
    const isTeamMode = this.state.settings.mode === '2v2';
    return this.state.players.filter((p) => {
      if (!p.alive || p.id === ownerId) return false;
      if (isTeamMode && owner && p.team === owner.team) return false;
      return true;
    });
  }

  findNearestEnemy(
    ownerId: number,
    x: number,
    y: number,
    maxRange = Infinity
  ): PlayerState | null {
    const enemies = this.findEnemies(ownerId);
    let best: PlayerState | null = null;
    let bestDist = maxRange;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  createActionContext(player: PlayerState, dt = FIXED_DT): WeaponActionContext {
    const ctx: WeaponActionContext = {
      state: this.state,
      player,
      dt,
      dealDamage: (target, amount, knockbackX, knockbackY, attackerId, cause = 'hit', ignoreInvuln = false) => {
        const hooks: DamageHooks = {
          onDamageModify: (victim, attacker, dmg, dmgCause) => {
            let next = dmg;
            if (this.callbacks.onDamageModify) {
              next = this.callbacks.onDamageModify(victim, attacker, next, dmgCause, ctx);
            }
            if (this.damageHooks?.onDamageModify) {
              next = this.damageHooks.onDamageModify(victim, attacker, next, dmgCause);
            }
            return next;
          },
          onKill: (victim, killer, killCause) => {
            this.handlePlayerKilled(victim, killer, killCause);
            this.damageHooks?.onKill?.(victim, killer, killCause);
          },
        };
        return applyDamage(
          this.state,
          target,
          amount,
          knockbackX,
          knockbackY,
          attackerId,
          cause,
          ignoreInvuln,
          hooks
        );
      },
      healPlayer: (target, amount) => {
        if (!target.alive || !Number.isFinite(amount) || amount <= 0) return;
        target.hp = Math.min(target.maxHp, target.hp + amount);
        this.spawnParticles(target.x, target.y, 6, 'glow', '#62ffb0');
      },
      addDomainCharge: (target, amount) => {
        addDomainCharge(target, amount);
      },
      spawnProjectile: (proj) => {
        const full: Projectile = {
          ...proj,
          id: proj.id ?? nextEntityId('proj'),
          hitIds: proj.hitIds ? [...proj.hitIds] : [],
          trail: proj.trail ? [...proj.trail] : [{ x: proj.x, y: proj.y }],
        };
        this.state.projectiles.push(full);
        return full;
      },
      spawnMeleeArc: (arc) => {
        const full: MeleeArc = {
          ...arc,
          id: arc.id ?? nextEntityId('arc'),
          hitIds: arc.hitIds ? [...arc.hitIds] : [],
        };
        this.state.meleeArcs.push(full);
        return full;
      },
      spawnProp: (prop) => {
        const full: DynamicProp = {
          ...prop,
          id: prop.id ?? nextEntityId('prop'),
        };
        this.state.props.push(full);
        return full;
      },
      spawnPlatform: (plat) => {
        const full: Platform = {
          id: plat.id ?? nextEntityId('plat'),
          x: plat.x,
          y: plat.y,
          w: plat.w,
          h: plat.h,
          kind: plat.kind,
          angle: plat.angle ?? 0,
          vx: plat.vx ?? 0,
          vy: plat.vy ?? 0,
          active: plat.active ?? true,
          color: plat.color ?? '#22f08a',
          rimColor: plat.rimColor ?? '#99ffd0',
          crumbleTimer: plat.crumbleTimer ?? 0,
          respawnTimer: plat.respawnTimer ?? 0,
          cracked: plat.cracked ?? false,
          buoyancyBaseY: plat.buoyancyBaseY ?? plat.y,
          buoyancyVelY: plat.buoyancyVelY ?? 0,
          tiltAngle: plat.tiltAngle ?? 0,
          tiltVel: plat.tiltVel ?? 0,
          ownerId: plat.ownerId ?? null,
          ttl: plat.ttl ?? 6,
          maxTtl: plat.maxTtl ?? plat.ttl ?? 6,
          wheelAngleOffset: plat.wheelAngleOffset ?? 0,
          wheelRadius: plat.wheelRadius ?? 0,
          wheelCenterX: plat.wheelCenterX ?? 0,
          wheelCenterY: plat.wheelCenterY ?? 0,
        };
        this.state.platforms.push(full);
        return full;
      },
      addShake: (mag, dur) => this.addShake(mag, dur),
      triggerHitstop: (dur) => this.triggerHitstop(dur),
      triggerSlowMo: (factor, dur) => this.triggerSlowMo(factor, dur),
      emitSound: (event) => this.emitSound(event),
      spawnParticles: (x, y, count, kind, color, options) =>
        this.spawnParticles(x, y, count, kind, color, options),
      findEnemies: (ownerId) => this.findEnemies(ownerId),
      findNearestEnemy: (ownerId, x, y, maxRange) =>
        this.findNearestEnemy(ownerId, x, y, maxRange),
    };
    return ctx;
  }

  private handlePlayerKilled(
    victim: PlayerState,
    killer: PlayerState | null,
    cause: string
  ): void {
    this.emitSound({ type: 'ko', x: victim.x, volume: 0.95 });
    this.callbacks.onPlayerKilled?.(this.state, victim, killer, cause);

    if (this.state.settings.mode === 'training') {
      // Respawn immediately in training sandbox
      const sp = this.state.map.spawnPoints[victim.id % Math.max(1, this.state.map.spawnPoints.length)] ?? {
        x: WORLD_WIDTH * 0.5,
        y: 360,
      };
      victim.x = sp.x;
      victim.y = sp.y;
      victim.vx = 0;
      victim.vy = 0;
      victim.hp = victim.maxHp;
      victim.alive = true;
      victim.status.invulnTimer = 0.8;
      victim.status.gluedTimer = 0;
      victim.status.frozenTimer = 0;
      victim.status.burnTimer = 0;
      victim.status.reversedTimer = 0;
      victim.status.pinnedTimer = 0;
      victim.status.bubbledTimer = 0;
      victim.status.jumpCooldown = 0;
      victim.status.jumpsRemaining =
        victim.weaponId === 'hawkman_mace' ? 4 : DEFAULT_MAX_JUMPS;
      victim.rig = createStickmanRig(sp.x, sp.y, victim.facing);
    }
  }

  private drainPendingSounds(): void {
    const queue = this.state.pendingSounds;
    if (queue.length === 0) return;
    while (queue.length > 0) {
      const ev = queue.shift();
      if (ev) this.emitSound(ev);
    }
  }

  private updateCameraShake(dt: number): void {
    const cam = this.state.camera;
    if (cam.shakeTimer > 0) {
      cam.shakeTimer = Math.max(0, cam.shakeTimer - dt);
      const decay = cam.shakeTimer > 0 ? cam.shakeMag : 0;
      const reduced = this.state.settings.reducedMotion ? 0.35 : 1;
      cam.shakeX = (Math.random() * 2 - 1) * decay * reduced;
      cam.shakeY = (Math.random() * 2 - 1) * decay * reduced;
      cam.shakeMag *= Math.exp(-9 * dt);
    } else {
      cam.shakeMag = 0;
      cam.shakeX = 0;
      cam.shakeY = 0;
    }
  }

  private syncPlayerAimFromInput(player: PlayerState): void {
    const inp = player.input;
    const mag = Math.hypot(inp.aimX, inp.aimY);
    if (mag > 0.08 && (inp.aimActive || inp.abilityTriggered || inp.attackTriggered)) {
      player.aimAngle = Math.atan2(inp.aimY, inp.aimX);
      player.aimPower = Math.max(0, Math.min(1, inp.aimMagnitude || mag));
    }
    player.aiming = inp.aimActive;
  }

  private clearEdgeInputs(player: PlayerState): void {
    const inp = player.input;
    inp.jumpPressed = false;
    inp.attackTriggered = false;
    inp.abilityTriggered = false;
    inp.domainTriggered = false;
    inp.cancelAim = false;
    inp.dropThrough = false;
  }

  private checkRoundEnd(): void {
    if (this.state.settings.mode === 'training') return;
    if (this.state.players.length < 2) return;

    const alive = this.state.players.filter((p) => p.alive);
    let roundFinished = false;
    let winnerId: number | null = null;
    let winnerTeam: number | null = null;

    if (this.state.settings.mode === '2v2') {
      const aliveTeams = new Set(alive.map((p) => p.team));
      if (aliveTeams.size <= 1) {
        roundFinished = true;
        if (aliveTeams.size === 1) {
          winnerTeam = alive[0].team;
          winnerId = alive[0].id;
          for (let i = 0; i < this.state.players.length; i++) {
            if (this.state.players[i].team === winnerTeam) {
              this.state.players[i].roundsWon += 1;
            }
          }
        }
      }
    } else if (alive.length <= 1) {
      roundFinished = true;
      if (alive.length === 1) {
        winnerId = alive[0].id;
        winnerTeam = alive[0].team;
        alive[0].roundsWon += 1;
      }
    }

    if (roundFinished) {
      this.state.roundWinnerId = winnerId;
      this.state.roundWinnerTeam = winnerTeam;
      this.roundOverTimer = ROUND_OVER_DURATION;
      this.state.phase = 'round_over';
      this.emitSound({ type: 'victory', volume: 0.7 });
      this.callbacks.onStateChange?.(this.state);
    }
  }

  private advanceFromRoundOver(): void {
    const bestOf = this.state.settings.bestOf;
    const winsNeeded = Number.isFinite(bestOf) && bestOf > 0 ? Math.ceil(bestOf / 2) : Infinity;

    const winner = this.state.players.find((p) => p.roundsWon >= winsNeeded) ?? null;
    if (winner) {
      this.state.matchWinnerId = winner.id;
      this.state.matchWinnerTeam = winner.team;
      this.state.matchOverTimer = 0;
      this.state.phase = 'match_over';
      this.emitSound({ type: 'victory', volume: 0.95 });
      this.callbacks.onStateChange?.(this.state);
    } else {
      this.nextRound();
    }
  }

  /**
   * Advances simulation by exactly one fixed timestep `dt`.
   */
  step(dt: number = FIXED_DT): void {
    const safeDt = Math.max(0, Math.min(MAX_FRAME_DT, dt));
    if (safeDt <= 0) return;

    this.state.prevDomainFlash = Math.max(0, this.state.prevDomainFlash - safeDt * 2.5);
    this.updateCameraShake(safeDt);

    const phase = this.state.phase;
    if (phase === 'paused') {
      this.drainPendingSounds();
      return;
    }

    // Keep Ori title backdrop alive during menu & setup
    if (phase === 'menu' || phase === 'setup') {
      this.state.time += safeDt;
      this.callbacks.onUpdateMap?.(this.state, safeDt);
      for (let i = 0; i < this.state.players.length; i++) {
        const p = this.state.players[i];
        stepPlayerPhysics(
          p,
          this.state,
          safeDt,
          () => {},
          () => {}
        );
        if (!p.alive) {
          const sp =
            this.state.map.spawnPoints[i % Math.max(1, this.state.map.spawnPoints.length)] ?? {
              x: WORLD_WIDTH * 0.5,
              y: 360,
            };
          p.x = sp.x;
          p.y = sp.y;
          p.vx = 0;
          p.vy = 0;
          p.hp = p.maxHp;
          p.alive = true;
        }
        updateStickmanRig(p, this.state.platforms, safeDt, this.state.time, this.state.windMultiplier);
      }
      this.drainPendingSounds();
      return;
    }

    if (phase === 'countdown') {
      this.state.time += safeDt;
      this.callbacks.onUpdateMap?.(this.state, safeDt);
      for (let i = 0; i < this.state.players.length; i++) {
        const p = this.state.players[i];
        stepPlayerPhysics(
          p,
          this.state,
          safeDt,
          () => {},
          () => {}
        );
        if (!p.alive) {
          const sp =
            this.state.map.spawnPoints[i % Math.max(1, this.state.map.spawnPoints.length)] ?? {
              x: WORLD_WIDTH * 0.5,
              y: 360,
            };
          p.x = sp.x;
          p.y = sp.y;
          p.vx = 0;
          p.vy = 0;
          p.hp = p.maxHp;
          p.alive = true;
          p.deaths = Math.max(0, p.deaths - 1);
        }
        this.syncPlayerAimFromInput(p);
        updateStickmanRig(p, this.state.platforms, safeDt, this.state.time, this.state.windMultiplier);
        this.clearEdgeInputs(p);
      }

      this.state.countdownTimer = Math.max(0, this.state.countdownTimer - safeDt);
      const currInt = Math.ceil(this.state.countdownTimer);
      if (currInt > 0 && currInt < this.lastCountdownInt) {
        this.lastCountdownInt = currInt;
        this.emitSound({ type: 'countdown_tick', volume: 0.72, pitch: 1 + (3 - currInt) * 0.12 });
      }
      if (this.state.countdownTimer <= 0) {
        this.state.phase = 'playing';
        this.emitSound({ type: 'round_start', volume: 0.9 });
        this.callbacks.onStateChange?.(this.state);
      }
      this.drainPendingSounds();
      return;
    }

    if (phase === 'round_over') {
      this.state.time += safeDt;
      this.callbacks.onUpdateMap?.(this.state, safeDt * 0.5);
      for (let i = 0; i < this.state.players.length; i++) {
        const p = this.state.players[i];
        if (!p.alive) continue;
        updateStickmanRig(p, this.state.platforms, safeDt, this.state.time, this.state.windMultiplier);
      }
      this.roundOverTimer -= safeDt;
      if (this.roundOverTimer <= 0) {
        this.advanceFromRoundOver();
      }
      this.drainPendingSounds();
      return;
    }

    if (phase === 'match_over') {
      this.state.time += safeDt;
      this.state.matchOverTimer += safeDt;
      this.callbacks.onUpdateMap?.(this.state, safeDt * 0.4);
      for (let i = 0; i < this.state.players.length; i++) {
        const p = this.state.players[i];
        if (!p.alive) continue;
        updateStickmanRig(p, this.state.platforms, safeDt, this.state.time, this.state.windMultiplier);
      }
      this.drainPendingSounds();
      return;
    }

    // Active 'playing' phase
    if (this.state.hitstopTimer > 0) {
      this.state.hitstopTimer = Math.max(0, this.state.hitstopTimer - safeDt);
      this.drainPendingSounds();
      return;
    }

    let simDt = safeDt;
    if (this.state.slowMoTimer > 0) {
      this.state.slowMoTimer = Math.max(0, this.state.slowMoTimer - safeDt);
      simDt = safeDt * this.state.slowMoFactor;
      if (this.state.slowMoTimer <= 0) {
        this.state.slowMoFactor = 1;
      }
    }

    this.state.time += simDt;
    this.callbacks.onUpdateMap?.(this.state, simDt);

    for (let i = 0; i < this.state.players.length; i++) {
      const p = this.state.players[i];
      if (!p.alive) continue;
      if (p.slot === 'bot_easy' || p.slot === 'bot_normal' || p.slot === 'bot_hard') {
        updateBotInput(p, this.state, simDt);
      }
      this.syncPlayerAimFromInput(p);
    }

    // Optional Domain trigger hook (if caller supplies onActivateDomain)
    if (this.callbacks.onActivateDomain) {
      for (let i = 0; i < this.state.players.length; i++) {
        const p = this.state.players[i];
        if (p.alive && p.input.domainTriggered && p.domainCharge >= DOMAIN_MAX_CHARGE) {
          this.callbacks.onActivateDomain(this.createActionContext(p, simDt), p);
        }
      }
    }

    for (let i = 0; i < this.state.players.length; i++) {
      const p = this.state.players[i];
      if (!p.alive) continue;
      stepPlayerPhysics(
        p,
        this.state,
        simDt,
        (ev) => this.emitSound(ev),
        (victim, cause) => {
          const killer =
            victim.lastHitBy !== null && this.state.time - victim.lastHitTime < 8
              ? (this.state.players.find((pl) => pl.id === victim.lastHitBy) ?? null)
              : null;
          this.handlePlayerKilled(victim, killer, cause);
        }
      );
    }

    this.callbacks.onUpdateWeapons?.(this.state, simDt);
    this.callbacks.onUpdateDomain?.(this.state, simDt);

    for (let i = 0; i < this.state.players.length; i++) {
      const p = this.state.players[i];
      if (!p.alive) continue;
      updateStickmanRig(p, this.state.platforms, simDt, this.state.time, this.state.windMultiplier);
      this.clearEdgeInputs(p);
    }

    this.checkRoundEnd();
    this.drainPendingSounds();
  }

  /**
   * Accumulates variable frame delta (clamped to MAX_FRAME_DT) and steps fixed ticks.
   * Returns interpolation alpha in [0, 1].
   */
  update(rawDt: number): number {
    const clamped = Math.max(0, Math.min(MAX_FRAME_DT, Number.isFinite(rawDt) ? rawDt : 0));
    this.accumulator += clamped;

    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < 4) {
      this.step(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps += 1;
    }

    if (steps >= 4 && this.accumulator > FIXED_DT) {
      this.accumulator = 0;
    }

    return Math.max(0, Math.min(1, this.accumulator / FIXED_DT));
  }
}
