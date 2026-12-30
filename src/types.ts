export interface Vec2 {
  x: number;
  y: number;
}

export type AbilityTriggerMode = 'both' | 'release' | 'double_tap';

export type ControlSlot = 'human' | 'bot_easy' | 'bot_normal' | 'bot_hard' | 'off';

export type GameMode = 'ffa' | '1v1' | '2v2' | 'training';

export type WeaponCategory = 'signature' | 'marvel' | 'dc' | 'water' | 'fantasy';

export type WeaponId =
  | 'uno_deck'
  | 'cap_shield'
  | 'infinity_gauntlet'
  | 'stormbreaker'
  | 'mjolnir'
  | 'iron_man_repulsors'
  | 'panther_claws'
  | 'hawkeye_bow'
  | 'ten_rings'
  | 'sling_ring'
  | 'vibranium_spear'
  | 'aquaman_trident'
  | 'green_lantern_ring'
  | 'hawkman_mace'
  | 'watergun_tritank'
  | 'watergun_vortex'
  | 'fantasy_scythe'
  | 'fantasy_battleaxe';

export type MapId =
  | 'nibel_canopy'
  | 'moonlit_lagoon'
  | 'astral_sanctuary'
  | 'frostpeak_crossing'
  | 'skybridge_caravan'
  | 'kuros_caldera';

export type UnoColor = 'green' | 'blue' | 'red' | 'yellow' | 'rainbow';

export type UnoMode = 'normal' | 'basic' | 'rainbow';

export type InfinityStoneKind = 'power' | 'space' | 'reality' | 'soul' | 'time' | 'mind';

export type HawkeyeArrowKind = 'explosive' | 'grapple' | 'sonic' | 'fan';

export type LanternConstructKind = 'fist' | 'platform' | 'beam';

export type HeadAccessory =
  | 'none'
  | 'spirit_ears'
  | 'halo'
  | 'crown'
  | 'horns'
  | 'leaf_crest';

export type MatchPhase =
  | 'menu'
  | 'setup'
  | 'countdown'
  | 'playing'
  | 'round_over'
  | 'match_over'
  | 'paused';

export type HazardType = 'acid' | 'water' | 'lava' | 'void';

export type PlatformKind =
  | 'solid'
  | 'oneway'
  | 'ice'
  | 'crumble'
  | 'barge'
  | 'raft'
  | 'construct'
  | 'wheel_segment';

export type DynamicPropKind =
  | 'updraft'
  | 'portal'
  | 'drone'
  | 'dragon'
  | 'shark'
  | 'monolith'
  | 'lantern'
  | 'wheel_hub'
  | 'spear_barrier'
  | 'eagle_lock'
  | 'bubble_orb'
  | 'construct_hammer'
  | 'lightning_pillar'
  | 'bifrost_beam'
  | 'arrow_rain';

export type ParticleKind =
  | 'spark'
  | 'glow'
  | 'leaf'
  | 'spore'
  | 'ring'
  | 'shard'
  | 'smoke'
  | 'droplet'
  | 'card'
  | 'lightning'
  | 'ember'
  | 'confetti'
  | 'bubble';

export interface PlayerInputState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aimActive: boolean;
  aimMagnitude: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
  attackTriggered: boolean;
  attackHeld: boolean;
  abilityTriggered: boolean;
  domainTriggered: boolean;
  cancelAim: boolean;
  dropThrough: boolean;
  jumpHoldProgress?: number;
}

export interface StickmanRigState {
  hip: Vec2;
  shoulder: Vec2;
  head: Vec2;
  kneeL: Vec2;
  kneeR: Vec2;
  footL: Vec2;
  footR: Vec2;
  elbowL: Vec2;
  elbowR: Vec2;
  handL: Vec2;
  handR: Vec2;
  weaponTip: Vec2;
  squashX: number;
  squashY: number;
  scarfNodes: Vec2[];
  scarfPrev: Vec2[];
  walkPhase: number;
  facing: 1 | -1;
  bodyLean: number;
}

export interface StatusEffects {
  gluedTimer: number;
  frozenTimer: number;
  burnTimer: number;
  burnTickTimer: number;
  burnOwnerId: number;
  reversedTimer: number;
  pinnedTimer: number;
  bubbledTimer: number;
  bubbleEntityId: number | null;
  invulnTimer: number;
  shieldActive: boolean;
  kineticCharge: number;
  flightFuel: number;
  jumpsRemaining: number;
  unoColor: UnoColor;
  unoMode: UnoMode;
  unoDeckIndex: number;
  savedWeaponId: WeaponId | null;
  stoneIndex: number;
  arrowIndex: number;
  constructIndex: number;
  grappleTarget: Vec2 | null;
  grappleTimer: number;
  ringAngles: number[];
  vortexRecoil: number;
  whirlTimer: number;
  shieldOut: boolean;
  axeOut: boolean;
  lanternPlatformCooldown: number;
  slowedByTime: boolean;
  slowFactor: number;
  jumpCooldown?: number;
}

export interface PlayerState {
  id: number;
  slot: ControlSlot;
  name: string;
  team: number;
  color: string;
  rimColor: string;
  accessory: HeadAccessory;
  weaponId: WeaponId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  height: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  grounded: boolean;
  onPlatformId: string | null;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dropThroughTimer: number;
  facing: 1 | -1;
  aimAngle: number;
  aimPower: number;
  aiming: boolean;
  attackCooldown: number;
  abilityCooldown: number;
  domainCharge: number;
  domainActive: boolean;
  roundsWon: number;
  kills: number;
  deaths: number;
  damageDealt: number;
  damageTaken: number;
  lastHitBy: number | null;
  lastHitTime: number;
  hitFlashTimer: number;
  rig: StickmanRigState;
  status: StatusEffects;
  input: PlayerInputState;
  custom?: Record<string, number | string | boolean>;
}

export interface SlotConfig {
  slotIndex: number;
  control: ControlSlot;
  name: string;
  color: string;
  rimColor: string;
  accessory: HeadAccessory;
  weaponId: WeaponId;
  team: number;
}

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  angle: number;
  vx: number;
  vy: number;
  active: boolean;
  color: string;
  rimColor: string;
  crumbleTimer: number;
  respawnTimer: number;
  cracked: boolean;
  buoyancyBaseY: number;
  buoyancyVelY: number;
  tiltAngle: number;
  tiltVel: number;
  ownerId: number | null;
  ttl: number;
  maxTtl: number;
  wheelAngleOffset: number;
  wheelRadius: number;
  wheelCenterX: number;
  wheelCenterY: number;
}

export interface DynamicProp {
  id: string;
  kind: DynamicPropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  active: boolean;
  timer: number;
  maxTimer: number;
  hp?: number;
  maxHp?: number;
  ownerId?: number | null;
  targetId?: string | number | null;
  linkId?: string | null;
  color?: string;
  glowColor?: string;
  phase?: number;
  data?: Record<string, number | string | boolean>;
}

export interface HazardZone {
  id: string;
  type: HazardType;
  x: number;
  y: number;
  w: number;
  h: number;
  damage: number;
  dps: number;
  knockbackY: number;
  color: string;
  glowColor: string;
  wavePhase?: number;
}

export interface MapDecorItem {
  id: string;
  kind: string;
  x: number;
  y: number;
  scale: number;
  depth: number;
  rotation?: number;
  flipX?: boolean;
  color?: string;
  glowColor?: string;
  data?: Record<string, number | string | boolean>;
}

export interface ColorScript {
  skyTop: string;
  skyHorizon: string;
  farSilhouette: string;
  midFoliage: string;
  terrainCore: string;
  rimLight: string;
  biolumAccent: string;
  hazardGlow: string;
  hazeColor?: string;
  rayColor?: string;
  ambientTint?: string;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  description: string;
  worldWidth: number;
  worldHeight: number;
  colorScript: ColorScript;
  ambientParticleKind: 'spore' | 'leaf' | 'droplet' | 'ember' | 'glow';
  ambientParticleColor: string;
  spawnPoints: Vec2[];
  platforms: Platform[];
  hazards: HazardZone[];
  props: DynamicProp[];
  decor: MapDecorItem[];
  windBase: number;
  hasWaterLevel?: number;
}

export interface Projectile {
  id: string;
  ownerId: number;
  weaponId: WeaponId;
  kind: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  knockback: number;
  life: number;
  maxLife: number;
  color: string;
  glowColor: string;
  angle: number;
  spin: number;
  bouncesLeft: number;
  piercing: boolean;
  hitIds: number[];
  returnToOwner: boolean;
  returning: boolean;
  gravityScale: number;
  unoColor?: UnoColor;
  stoneKind?: InfinityStoneKind;
  arrowKind?: HawkeyeArrowKind;
  trail: Vec2[];
  custom?: Record<string, number | string | boolean>;
}

export interface MeleeArc {
  id: string;
  ownerId: number;
  weaponId: WeaponId;
  x: number;
  y: number;
  angle: number;
  radius: number;
  arcSpan: number;
  damage: number;
  knockback: number;
  life: number;
  maxLife: number;
  color: string;
  glowColor: string;
  hitIds: number[];
  kind: string;
}

export interface ActiveDomainState {
  id: string;
  weaponId: WeaponId;
  casterId: number;
  name: string;
  subtitle: string;
  paletteKey: string;
  timeRemaining: number;
  duration: number;
  cutInTimer: number;
  expandProgress: number;
  clashTimer: number;
  snapTriggered: boolean;
  customData: Record<string, number | string | boolean>;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  kind: ParticleKind;
  drag: number;
  gravityScale: number;
  rotation: number;
  vRot: number;
  additive: boolean;
}

export type SoundEventType =
  | 'jump'
  | 'double_jump'
  | 'land'
  | 'hit_light'
  | 'hit_heavy'
  | 'ko'
  | 'swing'
  | 'throw'
  | 'shield_clang'
  | 'lightning'
  | 'thunder'
  | 'explosion'
  | 'portal'
  | 'water_splash'
  | 'water_spray'
  | 'ice_freeze'
  | 'burn'
  | 'card_flip'
  | 'bow_release'
  | 'laser'
  | 'ring_chime'
  | 'construct'
  | 'domain_expand'
  | 'domain_clash'
  | 'domain_end'
  | 'snap'
  | 'countdown_tick'
  | 'round_start'
  | 'victory'
  | 'ui_click'
  | 'hazard_hit'
  | (string & {});

export interface SoundEvent {
  type: SoundEventType;
  volume?: number;
  pitch?: number;
  x?: number;
}

export interface MatchSettings {
  mode: GameMode;
  bestOf: number;
  mapId: MapId | 'random';
  abilityTriggerMode: AbilityTriggerMode;
  leftyMode: boolean;
  sfxVolume: number;
  ambientVolume: number;
  reducedMotion: boolean;
  showAimArc: boolean;
  showFps: boolean;
  maxHp: number;
  moveSpeedScale: number;
  jumpHeightScale: number;
  fallSpeedScale: number;
  jumpHoldTime: number;
  knockbackScale: number;
  slots: [SlotConfig, SlotConfig, SlotConfig, SlotConfig];
}

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
  targetX: number;
  targetY: number;
  targetZoom: number;
  shakeMag: number;
  shakeX: number;
  shakeY: number;
  shakeTimer: number;
}

export interface WeaponMeta {
  id: WeaponId;
  name: string;
  shortName: string;
  category: WeaponCategory;
  color: string;
  glowColor: string;
  description: string;
  abilityName: string;
  domainName: string;
  domainSubtitle: string;
  isFullDomain: boolean;
  hasRangedAim: boolean;
  cooldown: number;
}

export interface GameState {
  phase: MatchPhase;
  time: number;
  roundNumber: number;
  countdownTimer: number;
  roundWinnerId: number | null;
  roundWinnerTeam: number | null;
  matchWinnerId: number | null;
  matchWinnerTeam: number | null;
  matchOverTimer: number;
  hitstopTimer: number;
  slowMoTimer: number;
  slowMoFactor: number;
  windMultiplier: number;
  currentMapId: MapId;
  map: MapDefinition;
  platforms: Platform[];
  props: DynamicProp[];
  hazards: HazardZone[];
  players: PlayerState[];
  projectiles: Projectile[];
  meleeArcs: MeleeArc[];
  activeDomain: ActiveDomainState | null;
  prevDomainFlash: number;
  camera: CameraState;
  settings: MatchSettings;
  pendingSounds: SoundEvent[];
  spawnParticlesCallback?: (
    x: number,
    y: number,
    count: number,
    kind: ParticleKind,
    color: string,
    options?: Partial<Particle>
  ) => void;
}

export interface GameCallbacks {
  onUpdateMap?: (state: GameState, dt: number) => void;
  onUpdateWeapons?: (state: GameState, dt: number) => void;
  onUpdateDomain?: (state: GameState, dt: number) => void;
  onPlayerKilled?: (
    state: GameState,
    victim: PlayerState,
    killer: PlayerState | null,
    cause: string
  ) => void;
  onRoundReset?: (state: GameState) => void;
  onSound?: (event: SoundEvent) => void;
  onSpawnParticle?: (particle: Omit<Particle, 'active'>) => void;
  onSpawnBurst?: (
    x: number,
    y: number,
    count: number,
    kind: ParticleKind,
    color: string,
    speed?: number
  ) => void;
  onStateChange?: (state: GameState) => void;
}

export interface WeaponActionContext {
  state: GameState;
  player: PlayerState;
  dt: number;
  dealDamage: (
    target: PlayerState,
    amount: number,
    knockbackX: number,
    knockbackY: number,
    attackerId: number | null,
    cause?: string,
    ignoreInvuln?: boolean
  ) => boolean;
  healPlayer: (target: PlayerState, amount: number) => void;
  addDomainCharge: (player: PlayerState, amount: number) => void;
  spawnProjectile: (
    proj: Omit<Projectile, 'id' | 'hitIds' | 'trail'> & {
      id?: string;
      hitIds?: number[];
      trail?: Vec2[];
    }
  ) => Projectile;
  spawnMeleeArc: (
    arc: Omit<MeleeArc, 'id' | 'hitIds'> & { id?: string; hitIds?: number[] }
  ) => MeleeArc;
  spawnProp: (prop: Omit<DynamicProp, 'id'> & { id?: string }) => DynamicProp;
  spawnPlatform: (
    plat: Partial<Platform> & Pick<Platform, 'x' | 'y' | 'w' | 'h' | 'kind'>
  ) => Platform;
  addShake: (magnitude: number, duration?: number) => void;
  triggerHitstop: (duration: number) => void;
  triggerSlowMo: (factor: number, duration: number) => void;
  emitSound: (event: SoundEvent) => void;
  spawnParticles: (
    x: number,
    y: number,
    count: number,
    kind: ParticleKind,
    color: string,
    options?: Partial<Particle>
  ) => void;
  findEnemies: (ownerId: number) => PlayerState[];
  findNearestEnemy: (
    ownerId: number,
    x: number,
    y: number,
    maxRange?: number
  ) => PlayerState | null;
}

export interface DomainActionContext extends WeaponActionContext {
  domain: ActiveDomainState;
  caster: PlayerState;
  endDomain: () => void;
}

export interface PlayerPreset {
  slotIndex: number;
  name: string;
  color: string;
  rimColor: string;
  defaultAccessory: HeadAccessory;
  defaultWeaponId: WeaponId;
}

export interface UnoColorMeta {
  color: UnoColor;
  label: string;
  hex: string;
  glow: string;
  effect: string;
}

export interface InfinityStoneMeta {
  kind: InfinityStoneKind;
  name: string;
  color: string;
  glowColor: string;
  effect: string;
}

export interface HawkeyeArrowMeta {
  kind: HawkeyeArrowKind;
  name: string;
  color: string;
  glowColor: string;
  effect: string;
}

export interface LanternConstructMeta {
  kind: LanternConstructKind;
  name: string;
  color: string;
  glowColor: string;
  effect: string;
}
