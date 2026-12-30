import type {
  HawkeyeArrowMeta,
  HeadAccessory,
  InfinityStoneMeta,
  LanternConstructMeta,
  MapId,
  PlayerPreset,
  UnoColor,
  UnoColorMeta,
  WeaponId,
} from './types';

export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 900;
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const GRAVITY = 1320;
export const GRAVITY_RISE = 1320;
export const GRAVITY_FALL = 860;
export const TERMINAL_FALL_VELOCITY = 640;
export const PLAYER_RADIUS = 18;
export const PLAYER_HEIGHT = 68;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MOVE_SPEED = 500;
export const PLAYER_JUMP_SPEED = 840;
export const DEFAULT_MAX_JUMPS = 3;
export const JUMP_COOLDOWN_SEC = 0.28;
export const DEFAULT_JUMP_HOLD_TIME = 0.85;
export const COYOTE_TIME = 0.12;
export const HIT_INVULN_TIME = 0.22;

export const DOMAIN_MAX_CHARGE = 100;
export const DOMAIN_DMG_DEALT_RATE = 1.2;
export const DOMAIN_DMG_TAKEN_RATE = 0.3;
export const DOMAIN_KO_BONUS = 45;
export const DOMAIN_DURATION = 9.0;
export const DOMAIN_CUTIN_TIME = 0.65;
export const DOMAIN_CLASH_TIME = 0.45;

export const JOYSTICK_OUTER_PRIME = 0.72;
export const JOYSTICK_CANCEL_RADIUS = 0.35;
export const JOYSTICK_JUMP_Y = -0.52;
export const JOYSTICK_JUMP_MAG = 0.58;
export const JOYSTICK_DOUBLE_TAP_MS = 280;
export const JOYSTICK_DEADZONE = 0.15;

export const PLAYER_PRESETS: readonly PlayerPreset[] = [
  {
    slotIndex: 0,
    name: 'Lumen',
    color: '#00e8ff',
    rimColor: '#99f8ff',
    defaultAccessory: 'none',
    defaultWeaponId: 'uno_deck',
  },
  {
    slotIndex: 1,
    name: 'Nibel',
    color: '#ffe600',
    rimColor: '#fff699',
    defaultAccessory: 'none',
    defaultWeaponId: 'stormbreaker',
  },
  {
    slotIndex: 2,
    name: 'Solin',
    color: '#2de64b',
    rimColor: '#a6ffb4',
    defaultAccessory: 'none',
    defaultWeaponId: 'cap_shield',
  },
  {
    slotIndex: 3,
    name: 'Ember',
    color: '#ff3b4e',
    rimColor: '#ff9ea8',
    defaultAccessory: 'none',
    defaultWeaponId: 'infinity_gauntlet',
  },
] as const;

export const HEAD_ACCESSORIES: readonly HeadAccessory[] = [
  'none',
  'spirit_ears',
  'halo',
  'crown',
  'horns',
  'leaf_crest',
] as const;

export const UNO_COLOR_MAP: Record<UnoColor, UnoColorMeta> = {
  green: {
    color: 'green',
    label: 'Glue',
    hex: '#38e878',
    glow: '#88ffb2',
    effect: 'Roots enemies in glowing emerald glue (2.2s)',
  },
  blue: {
    color: 'blue',
    label: 'Frost',
    hex: '#38b6ff',
    glow: '#9ce0ff',
    effect: 'Freezes enemies in frost crystal (0.9s + slide)',
  },
  red: {
    color: 'red',
    label: '+4 Blast',
    hex: '#ff4f5e',
    glow: '#ff9ca6',
    effect: 'Detonates +4 sparks with heavy knockback & burn',
  },
  yellow: {
    color: 'yellow',
    label: 'Reverse',
    hex: '#ffd93d',
    glow: '#fff099',
    effect: 'Reverses enemy velocity & steering (1.5s)',
  },
  rainbow: {
    color: 'rainbow',
    label: 'Rainbow Reverse',
    hex: '#e879f9',
    glow: '#7ef9ff',
    effect: 'Combines ALL 4 UNO color effects simultaneously!',
  },
};

export const ALL_WEAPON_IDS: readonly WeaponId[] = [
  'uno_deck',
  'cap_shield',
  'infinity_gauntlet',
  'stormbreaker',
  'mjolnir',
  'iron_man_repulsors',
  'panther_claws',
  'hawkeye_bow',
  'ten_rings',
  'sling_ring',
  'vibranium_spear',
  'aquaman_trident',
  'green_lantern_ring',
  'hawkman_mace',
  'watergun_tritank',
  'watergun_vortex',
  'fantasy_scythe',
  'fantasy_battleaxe',
] as const;

export const ALL_MAP_IDS: readonly MapId[] = [
  'nibel_canopy',
  'moonlit_lagoon',
  'astral_sanctuary',
  'frostpeak_crossing',
  'skybridge_caravan',
  'kuros_caldera',
] as const;

export const INFINITY_STONES: readonly InfinityStoneMeta[] = [
  {
    kind: 'power',
    name: 'Power Stone',
    color: '#b44cff',
    glowColor: '#e2a8ff',
    effect: 'Shockwave blast with heavy knockback',
  },
  {
    kind: 'space',
    name: 'Space Stone',
    color: '#3aa0ff',
    glowColor: '#9dd2ff',
    effect: 'Short-range blink warp and vortex pull',
  },
  {
    kind: 'reality',
    name: 'Reality Stone',
    color: '#ff3b5c',
    glowColor: '#ff96a8',
    effect: 'Turns enemy projectiles into bubbles',
  },
  {
    kind: 'soul',
    name: 'Soul Stone',
    color: '#ff9d2e',
    glowColor: '#ffd499',
    effect: 'Drains spirit energy and heals caster',
  },
  {
    kind: 'time',
    name: 'Time Stone',
    color: '#32e875',
    glowColor: '#9cffbf',
    effect: 'Slows rivals and projectiles in a field',
  },
  {
    kind: 'mind',
    name: 'Mind Stone',
    color: '#ffe14a',
    glowColor: '#fff2a6',
    effect: 'Piercing solar beam that reverses input',
  },
] as const;

export const HAWKEYE_ARROWS: readonly HawkeyeArrowMeta[] = [
  {
    kind: 'explosive',
    name: 'Explosive',
    color: '#ff6b35',
    glowColor: '#ffba92',
    effect: 'Detonates on impact with blast radius',
  },
  {
    kind: 'grapple',
    name: 'Grapple',
    color: '#4de8ff',
    glowColor: '#aaf6ff',
    effect: 'Zips duelist toward hit point or platform',
  },
  {
    kind: 'sonic',
    name: 'Sonic',
    color: '#c084fc',
    glowColor: '#e9d5ff',
    effect: 'Shockwave ring pushes enemies and clears shots',
  },
  {
    kind: 'fan',
    name: 'Tri-Fan',
    color: '#ffe066',
    glowColor: '#fff3b0',
    effect: 'Fires a spread volley of three fast arrows',
  },
] as const;

export const LANTERN_CONSTRUCTS: readonly LanternConstructMeta[] = [
  {
    kind: 'fist',
    name: 'Emerald Fist',
    color: '#22f08a',
    glowColor: '#99ffd0',
    effect: 'Launches a giant glowing willpower fist',
  },
  {
    kind: 'platform',
    name: 'Hard-Light Bridge',
    color: '#38f5a8',
    glowColor: '#b3ffe0',
    effect: 'Conjures a temporary mid-air platform',
  },
  {
    kind: 'beam',
    name: 'Willpower Beam',
    color: '#00e676',
    glowColor: '#a8ffcf',
    effect: 'Channels a focused emerald laser beam',
  },
] as const;
