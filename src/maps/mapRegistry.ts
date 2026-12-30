import { WORLD_HEIGHT, WORLD_WIDTH } from '../constants';
import type {
  ColorScript,
  DynamicProp,
  HazardZone,
  MapDecorItem,
  MapDefinition,
  MapId,
  Platform,
} from '../types';

export interface MapListEntry {
  id: MapId;
  name: string;
  subtitle: string;
  description: string;
  colorScript: ColorScript;
}

const WHEEL_CENTER_X = 800;
const WHEEL_CENTER_Y = 460;
const WHEEL_RADIUS = 215;
const WHEEL_SEG_W = 186;
const WHEEL_SEG_H = 22;

function makePlatform(
  partial: Pick<Platform, 'id' | 'x' | 'y' | 'w' | 'h' | 'kind' | 'color' | 'rimColor'> &
    Partial<Platform>
): Platform {
  return {
    angle: 0,
    vx: 0,
    vy: 0,
    active: true,
    crumbleTimer: 0,
    respawnTimer: 0,
    cracked: false,
    buoyancyBaseY: partial.y,
    buoyancyVelY: 0,
    tiltAngle: 0,
    tiltVel: 0,
    ownerId: null,
    ttl: 0,
    maxTtl: 0,
    wheelAngleOffset: 0,
    wheelRadius: 0,
    wheelCenterX: 0,
    wheelCenterY: 0,
    ...partial,
  };
}

function makeProp(
  partial: Pick<DynamicProp, 'id' | 'kind' | 'x' | 'y' | 'w' | 'h'> & Partial<DynamicProp>
): DynamicProp {
  return {
    vx: 0,
    vy: 0,
    angle: 0,
    radius: Math.max(partial.w, partial.h) * 0.5,
    active: true,
    timer: 0,
    maxTimer: 0,
    phase: 0,
    ...partial,
  };
}

function makeHazard(partial: HazardZone): HazardZone {
  return {
    wavePhase: 0,
    ...partial,
  };
}

function makeDecor(partial: MapDecorItem): MapDecorItem {
  return { ...partial };
}

const NIBEL_COLOR_SCRIPT: ColorScript = {
  skyTop: '#088851',
  skyHorizon: '#14b86d',
  farSilhouette: '#0b9a5c',
  midFoliage: '#0ea362',
  terrainCore: '#3a4b60',
  rimLight: '#7b92ab',
  biolumAccent: '#7aff24',
  hazardGlow: '#2ee61c',
  hazeColor: '#26c97a',
  rayColor: '#baffcf',
  ambientTint: '#088851',
};

const LAGOON_COLOR_SCRIPT: ColorScript = {
  skyTop: '#5679dd',
  skyHorizon: '#90b0f8',
  farSilhouette: '#6d8fe8',
  midFoliage: '#789cf0',
  terrainCore: '#613417',
  rimLight: '#6cc41e',
  biolumAccent: '#58b8ff',
  hazardGlow: '#1a75e8',
  hazeColor: '#a8c3fc',
  rayColor: '#e8f2ff',
  ambientTint: '#5679dd',
};

const ASTRAL_COLOR_SCRIPT: ColorScript = {
  skyTop: '#5f7fde',
  skyHorizon: '#98b4fa',
  farSilhouette: '#6e8ee6',
  midFoliage: '#7fa0f2',
  terrainCore: '#633519',
  rimLight: '#72ca22',
  biolumAccent: '#d2e2f5',
  hazardGlow: '#1a75e8',
  hazeColor: '#afc5fc',
  rayColor: '#eef5ff',
  ambientTint: '#5f7fde',
};

const FROSTPEAK_COLOR_SCRIPT: ColorScript = {
  skyTop: '#8aaae6',
  skyHorizon: '#c8dffa',
  farSilhouette: '#9cb8eb',
  midFoliage: '#b2cbf2',
  terrainCore: '#75401b',
  rimLight: '#ffffff',
  biolumAccent: '#a5e8ff',
  hazardGlow: '#1e7be8',
  hazeColor: '#dcebfa',
  rayColor: '#ffffff',
  ambientTint: '#8aaae6',
};

const SKYBRIDGE_COLOR_SCRIPT: ColorScript = {
  skyTop: '#5286ec',
  skyHorizon: '#a2c9ff',
  farSilhouette: '#dbeaff',
  midFoliage: '#edf5ff',
  terrainCore: '#5c3318',
  rimLight: '#6bc420',
  biolumAccent: '#ffffff',
  hazardGlow: '#5286ec',
  hazeColor: '#cce2ff',
  rayColor: '#ffffff',
  ambientTint: '#5286ec',
};

const CALDERA_COLOR_SCRIPT: ColorScript = {
  skyTop: '#c44632',
  skyHorizon: '#f49a47',
  farSilhouette: '#8f3028',
  midFoliage: '#a83c2a',
  terrainCore: '#3d2829',
  rimLight: '#ff9248',
  biolumAccent: '#ffd452',
  hazardGlow: '#ff4818',
  hazeColor: '#f7b267',
  rayColor: '#ffe3a8',
  ambientTint: '#c44632',
};

function createNibelCanopy(): MapDefinition {
  const s = NIBEL_COLOR_SCRIPT;
  return {
    id: 'nibel_canopy',
    name: 'Acid Factory',
    subtitle: 'Steel T-Pillar & Acid Ooze',
    description:
      'Slate steel T-pillars and factory platforms hover over bright bubbling neon-green acid.',
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    colorScript: { ...s },
    ambientParticleKind: 'spore',
    ambientParticleColor: '#7dffca',
    windBase: 1.0,
    spawnPoints: [
      { x: 240, y: 505 },
      { x: 1360, y: 505 },
      { x: 655, y: 375 },
      { x: 945, y: 375 },
    ],
    platforms: [
      // Outer mossy cliffs anchored deep into the blight pool
      makePlatform({
        id: 'nibel_left_cliff',
        x: 80,
        y: 585,
        w: 310,
        h: 265,
        kind: 'solid',
        color: '#0c202a',
        rimColor: '#4ef2d2',
      }),
      makePlatform({
        id: 'nibel_right_cliff',
        x: 1210,
        y: 585,
        w: 310,
        h: 265,
        kind: 'solid',
        color: '#0c202a',
        rimColor: '#4ef2d2',
      }),
      // Central elevated twin-tier Spirit Tree T-pillar
      makePlatform({
        id: 'nibel_center_trunk',
        x: 752,
        y: 465,
        w: 96,
        h: 385,
        kind: 'solid',
        color: '#0e1d26',
        rimColor: '#3be8b8',
      }),
      makePlatform({
        id: 'nibel_center_arm_low',
        x: 560,
        y: 455,
        w: 480,
        h: 30,
        kind: 'oneway',
        color: '#102834',
        rimColor: '#56ffdc',
      }),
      makePlatform({
        id: 'nibel_center_arm_high',
        x: 645,
        y: 315,
        w: 310,
        h: 26,
        kind: 'oneway',
        color: '#12303c',
        rimColor: '#75ffdf',
      }),
      // Side canopy boughs & recovery moss pads
      makePlatform({
        id: 'nibel_left_bough',
        x: 215,
        y: 380,
        w: 195,
        h: 24,
        kind: 'oneway',
        color: '#102a36',
        rimColor: '#4affb0',
      }),
      makePlatform({
        id: 'nibel_right_bough',
        x: 1190,
        y: 380,
        w: 195,
        h: 24,
        kind: 'oneway',
        color: '#102a36',
        rimColor: '#4affb0',
      }),
      makePlatform({
        id: 'nibel_pad_left',
        x: 455,
        y: 660,
        w: 108,
        h: 22,
        kind: 'oneway',
        color: '#0e2830',
        rimColor: '#4aff9d',
      }),
      makePlatform({
        id: 'nibel_pad_right',
        x: 1037,
        y: 660,
        w: 108,
        h: 22,
        kind: 'oneway',
        color: '#0e2830',
        rimColor: '#4aff9d',
      }),
    ],
    hazards: [
      makeHazard({
        id: 'nibel_acid',
        type: 'acid',
        x: -200,
        y: 800,
        w: 2000,
        h: 190,
        damage: 18,
        dps: 24,
        knockbackY: -640,
        color: '#2ee61c',
        glowColor: '#91ff2e',
        wavePhase: 0,
      }),
    ],
    props: [],
    decor: [
      makeDecor({ id: 'nd1', kind: 'spirit_tree', x: 800, y: 800, scale: 1.35, depth: 0.35, color: '#09242e', glowColor: '#4affc2' }),
      makeDecor({ id: 'nd2', kind: 'spirit_tree', x: 240, y: 780, scale: 1.05, depth: 0.3, color: '#08202c', glowColor: '#3be8b8' }),
      makeDecor({ id: 'nd3', kind: 'spirit_tree', x: 1360, y: 780, scale: 1.1, depth: 0.3, flipX: true, color: '#08202c', glowColor: '#3be8b8' }),
      makeDecor({ id: 'nd4', kind: 'arch', x: 460, y: 760, scale: 0.9, depth: 0.55, color: '#0c2934', glowColor: '#4ef2d2' }),
      makeDecor({ id: 'nd5', kind: 'arch', x: 1140, y: 760, scale: 0.9, depth: 0.55, flipX: true, color: '#0c2934', glowColor: '#4ef2d2' }),
      makeDecor({ id: 'nd6', kind: 'waterfall', x: 325, y: 120, scale: 1.0, depth: 0.45, color: '#1b6d78', glowColor: '#66ffe0' }),
      makeDecor({ id: 'nd7', kind: 'waterfall', x: 1275, y: 140, scale: 0.92, depth: 0.45, color: '#1b6d78', glowColor: '#66ffe0' }),
      makeDecor({ id: 'nd8', kind: 'crystal', x: 145, y: 585, scale: 0.9, depth: 1.0, color: '#15524d', glowColor: '#4aff9d' }),
      makeDecor({ id: 'nd9', kind: 'crystal', x: 1455, y: 585, scale: 0.95, depth: 1.0, flipX: true, color: '#15524d', glowColor: '#4aff9d' }),
      makeDecor({ id: 'nd10', kind: 'vine', x: 675, y: 485, scale: 1.1, depth: 0.92, glowColor: '#4effb5' }),
      makeDecor({ id: 'nd11', kind: 'vine', x: 925, y: 485, scale: 1.05, depth: 0.92, glowColor: '#4effb5' }),
      makeDecor({ id: 'nd12', kind: 'ruin', x: 800, y: 455, scale: 0.72, depth: 0.65, color: '#0b2530', glowColor: '#56ffdc' }),
    ],
  };
}

function createMoonlitLagoon(): MapDefinition {
  const s = LAGOON_COLOR_SCRIPT;
  const raftX = [425, 635, 845, 1055];
  return {
    id: 'moonlit_lagoon',
    name: 'Ocean Crates',
    subtitle: 'Bobbing Crates & Blue Waves',
    description:
      'Grass-topped dirt cliffs linked by four buoyant wooden crates drifting across bright ocean waves.',
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    colorScript: { ...s },
    ambientParticleKind: 'droplet',
    ambientParticleColor: '#86f2ff',
    windBase: 1.15,
    hasWaterLevel: 715,
    spawnPoints: [
      { x: 205, y: 510 },
      { x: 1395, y: 510 },
      { x: 694, y: 598 },
      { x: 904, y: 598 },
    ],
    platforms: [
      makePlatform({
        id: 'lagoon_left_cliff',
        x: 60,
        y: 590,
        w: 310,
        h: 290,
        kind: 'solid',
        color: '#0d1f33',
        rimColor: '#6ee9ff',
      }),
      makePlatform({
        id: 'lagoon_right_cliff',
        x: 1230,
        y: 590,
        w: 310,
        h: 290,
        kind: 'solid',
        color: '#0d1f33',
        rimColor: '#6ee9ff',
      }),
      makePlatform({
        id: 'lagoon_left_arch_deck',
        x: 110,
        y: 425,
        w: 200,
        h: 24,
        kind: 'oneway',
        color: '#112a42',
        rimColor: '#72efff',
      }),
      makePlatform({
        id: 'lagoon_right_arch_deck',
        x: 1290,
        y: 425,
        w: 200,
        h: 24,
        kind: 'oneway',
        color: '#112a42',
        rimColor: '#72efff',
      }),
      makePlatform({
        id: 'lagoon_center_bridge',
        x: 675,
        y: 492,
        w: 250,
        h: 22,
        kind: 'oneway',
        color: '#10293e',
        rimColor: '#56f5e0',
      }),
      ...raftX.map((rx, idx) =>
        makePlatform({
          id: `lagoon_raft_${idx}`,
          x: rx,
          y: 678,
          w: 118,
          h: 58,
          kind: 'raft',
          color: '#2c221d',
          rimColor: '#6cf5e6',
          buoyancyBaseY: 678,
          buoyancyVelY: 0,
          tiltAngle: 0,
          tiltVel: 0,
        })
      ),
    ],
    hazards: [
      makeHazard({
        id: 'lagoon_water',
        type: 'water',
        x: -200,
        y: 715,
        w: 2000,
        h: 270,
        damage: 8,
        dps: 16,
        knockbackY: -540,
        color: '#1c75e8',
        glowColor: '#ffffff',
        wavePhase: 0.4,
      }),
    ],
    props: [],
    decor: [
      makeDecor({ id: 'ld1', kind: 'arch', x: 210, y: 590, scale: 1.25, depth: 0.7, color: '#0c2740', glowColor: '#6ee9ff' }),
      makeDecor({ id: 'ld2', kind: 'arch', x: 1390, y: 590, scale: 1.25, depth: 0.7, flipX: true, color: '#0c2740', glowColor: '#6ee9ff' }),
      makeDecor({ id: 'ld3', kind: 'waterfall', x: 105, y: 150, scale: 1.0, depth: 0.4, color: '#1b6488', glowColor: '#7ff4ff' }),
      makeDecor({ id: 'ld4', kind: 'waterfall', x: 1495, y: 160, scale: 1.05, depth: 0.4, color: '#1b6488', glowColor: '#7ff4ff' }),
      makeDecor({ id: 'ld5', kind: 'ruin', x: 800, y: 715, scale: 1.15, depth: 0.35, color: '#09223b', glowColor: '#3ef5d4' }),
      makeDecor({ id: 'ld6', kind: 'crystal', x: 96, y: 590, scale: 0.85, depth: 1.0, color: '#124e66', glowColor: '#48f7ff' }),
      makeDecor({ id: 'ld7', kind: 'crystal', x: 1504, y: 590, scale: 0.85, depth: 1.0, flipX: true, color: '#124e66', glowColor: '#48f7ff' }),
      makeDecor({ id: 'ld8', kind: 'spirit_tree', x: 520, y: 740, scale: 0.78, depth: 0.25, color: '#081d33', glowColor: '#38e8ff' }),
      makeDecor({ id: 'ld9', kind: 'spirit_tree', x: 1080, y: 740, scale: 0.82, depth: 0.25, flipX: true, color: '#081d33', glowColor: '#38e8ff' }),
    ],
  };
}

function createAstralSanctuary(): MapDefinition {
  const s = ASTRAL_COLOR_SCRIPT;
  const wheelSegments: Platform[] = Array.from({ length: 8 }, (_, i) => {
    const offset = i * (Math.PI / 4);
    const cx = WHEEL_CENTER_X + Math.cos(offset) * WHEEL_RADIUS;
    const cy = WHEEL_CENTER_Y + Math.sin(offset) * WHEEL_RADIUS;
    return makePlatform({
      id: `astral_wheel_seg_${i}`,
      x: cx - WHEEL_SEG_W * 0.5,
      y: cy - WHEEL_SEG_H * 0.5,
      w: WHEEL_SEG_W,
      h: WHEEL_SEG_H,
      kind: 'wheel_segment',
      angle: offset + Math.PI * 0.5,
      color: '#16254a',
      rimColor: i % 2 === 0 ? '#8cf0ff' : '#ffd86b',
      wheelAngleOffset: offset,
      wheelRadius: WHEEL_RADIUS,
      wheelCenterX: WHEEL_CENTER_X,
      wheelCenterY: WHEEL_CENTER_Y,
    });
  });

  return {
    id: 'astral_sanctuary',
    name: 'Spinning Cage',
    subtitle: 'Rotating Steel Octagon Cage',
    description:
      'A chunky riveted grey octagon cage spins in a bright periwinkle sky between grassy ledges.',
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    colorScript: { ...s },
    ambientParticleKind: 'glow',
    ambientParticleColor: '#9ce8ff',
    windBase: 0.7,
    spawnPoints: [
      { x: 235, y: 480 },
      { x: 1365, y: 480 },
      { x: 745, y: 585 },
      { x: 855, y: 585 },
    ],
    platforms: [
      makePlatform({
        id: 'astral_left_terrace',
        x: 95,
        y: 560,
        w: 280,
        h: 64,
        kind: 'solid',
        color: '#101c3b',
        rimColor: '#8cf0ff',
      }),
      makePlatform({
        id: 'astral_left_dais',
        x: 160,
        y: 390,
        w: 185,
        h: 24,
        kind: 'oneway',
        color: '#15254a',
        rimColor: '#ffd86b',
      }),
      makePlatform({
        id: 'astral_right_terrace',
        x: 1225,
        y: 560,
        w: 280,
        h: 64,
        kind: 'solid',
        color: '#101c3b',
        rimColor: '#8cf0ff',
      }),
      makePlatform({
        id: 'astral_right_dais',
        x: 1255,
        y: 390,
        w: 185,
        h: 24,
        kind: 'oneway',
        color: '#15254a',
        rimColor: '#ffd86b',
      }),
      ...wheelSegments,
    ],
    hazards: [
      makeHazard({
        id: 'astral_void',
        type: 'void',
        x: -300,
        y: 865,
        w: 2200,
        h: 200,
        damage: 100,
        dps: 100,
        knockbackY: -200,
        color: '#060c20',
        glowColor: '#6aaeff',
        wavePhase: 0,
      }),
    ],
    props: [
      makeProp({
        id: 'astral_wheel_hub',
        kind: 'wheel_hub',
        x: WHEEL_CENTER_X,
        y: WHEEL_CENTER_Y,
        w: 68,
        h: 68,
        radius: 34,
        color: '#1c2f5c',
        glowColor: '#ffd86b',
        phase: 0,
        data: { wheelRadius: WHEEL_RADIUS },
      }),
    ],
    decor: [
      makeDecor({ id: 'ad1', kind: 'ruin', x: 800, y: 460, scale: 1.5, depth: 0.28, color: '#0f1c3d', glowColor: '#6aaeff' }),
      makeDecor({ id: 'ad2', kind: 'arch', x: 235, y: 560, scale: 1.05, depth: 0.6, color: '#112145', glowColor: '#8cf0ff' }),
      makeDecor({ id: 'ad3', kind: 'arch', x: 1365, y: 560, scale: 1.05, depth: 0.6, flipX: true, color: '#112145', glowColor: '#8cf0ff' }),
      makeDecor({ id: 'ad4', kind: 'crystal', x: 135, y: 560, scale: 1.0, depth: 1.0, color: '#26386e', glowColor: '#ffd86b' }),
      makeDecor({ id: 'ad5', kind: 'crystal', x: 1465, y: 560, scale: 1.0, depth: 1.0, flipX: true, color: '#26386e', glowColor: '#ffd86b' }),
      makeDecor({ id: 'ad6', kind: 'spirit_tree', x: 430, y: 800, scale: 0.85, depth: 0.22, color: '#0b1633', glowColor: '#7ebaff' }),
      makeDecor({ id: 'ad7', kind: 'spirit_tree', x: 1170, y: 800, scale: 0.85, depth: 0.22, flipX: true, color: '#0b1633', glowColor: '#7ebaff' }),
      makeDecor({ id: 'ad8', kind: 'crystal', x: 800, y: 820, scale: 1.3, depth: 0.38, color: '#1a2d5c', glowColor: '#9ce8ff' }),
    ],
  };
}

function createFrostpeakCrossing(): MapDefinition {
  const s = FROSTPEAK_COLOR_SCRIPT;
  const slabs = [
    { x: 379, y: 555 },
    { x: 524, y: 540 },
    { x: 669, y: 528 },
    { x: 814, y: 528 },
    { x: 959, y: 540 },
    { x: 1104, y: 555 },
  ];

  return {
    id: 'frostpeak_crossing',
    name: 'Ice Bridge',
    subtitle: 'Crumbling Glacial Ice Slabs',
    description:
      'Snow-capped brown cliffs connected by six pale-blue ice blocks that crack and fall underfoot.',
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    colorScript: { ...s },
    ambientParticleKind: 'spore',
    ambientParticleColor: '#d4faff',
    windBase: 1.55,
    hasWaterLevel: 775,
    spawnPoints: [
      { x: 185, y: 475 },
      { x: 1415, y: 475 },
      { x: 265, y: 325 },
      { x: 1335, y: 325 },
    ],
    platforms: [
      makePlatform({
        id: 'frost_left_cliff',
        x: 60,
        y: 555,
        w: 290,
        h: 285,
        kind: 'ice',
        color: '#112c45',
        rimColor: '#c4f7ff',
      }),
      makePlatform({
        id: 'frost_right_cliff',
        x: 1250,
        y: 555,
        w: 290,
        h: 285,
        kind: 'ice',
        color: '#112c45',
        rimColor: '#c4f7ff',
      }),
      makePlatform({
        id: 'frost_left_shelf',
        x: 115,
        y: 405,
        w: 195,
        h: 24,
        kind: 'oneway',
        color: '#163854',
        rimColor: '#aef4ff',
      }),
      makePlatform({
        id: 'frost_right_shelf',
        x: 1290,
        y: 405,
        w: 195,
        h: 24,
        kind: 'oneway',
        color: '#163854',
        rimColor: '#aef4ff',
      }),
      makePlatform({
        id: 'frost_spire_left',
        x: 470,
        y: 375,
        w: 155,
        h: 22,
        kind: 'oneway',
        color: '#163b57',
        rimColor: '#8bf5ff',
      }),
      makePlatform({
        id: 'frost_spire_right',
        x: 975,
        y: 375,
        w: 155,
        h: 22,
        kind: 'oneway',
        color: '#163b57',
        rimColor: '#8bf5ff',
      }),
      makePlatform({
        id: 'frost_keystone',
        x: 722,
        y: 305,
        w: 156,
        h: 22,
        kind: 'oneway',
        color: '#1c4666',
        rimColor: '#e0fcff',
      }),
      ...slabs.map((slab, i) =>
        makePlatform({
          id: `frost_crumble_${i}`,
          x: slab.x,
          y: slab.y,
          w: 116,
          h: 28,
          kind: 'crumble',
          color: '#1d4f6e',
          rimColor: '#b3f2ff',
          cracked: false,
          crumbleTimer: 0,
          respawnTimer: 0,
        })
      ),
    ],
    hazards: [
      makeHazard({
        id: 'frost_water',
        type: 'water',
        x: -200,
        y: 775,
        w: 2000,
        h: 210,
        damage: 14,
        dps: 22,
        knockbackY: -560,
        color: '#1e7be8',
        glowColor: '#ffffff',
        wavePhase: 1.2,
      }),
    ],
    props: [],
    decor: [
      makeDecor({ id: 'fd1', kind: 'crystal', x: 100, y: 555, scale: 1.15, depth: 1.0, color: '#246685', glowColor: '#a8f4ff' }),
      makeDecor({ id: 'fd2', kind: 'crystal', x: 1500, y: 555, scale: 1.15, depth: 1.0, flipX: true, color: '#246685', glowColor: '#a8f4ff' }),
      makeDecor({ id: 'fd3', kind: 'arch', x: 800, y: 760, scale: 1.45, depth: 0.32, color: '#0f334f', glowColor: '#76efff' }),
      makeDecor({ id: 'fd4', kind: 'waterfall', x: 255, y: 120, scale: 0.85, depth: 0.38, color: '#2a6f8c', glowColor: '#c2fbff' }),
      makeDecor({ id: 'fd5', kind: 'waterfall', x: 1345, y: 120, scale: 0.85, depth: 0.38, color: '#2a6f8c', glowColor: '#c2fbff' }),
      makeDecor({ id: 'fd6', kind: 'spirit_tree', x: 350, y: 775, scale: 0.92, depth: 0.25, color: '#0b2940', glowColor: '#69f7e8' }),
      makeDecor({ id: 'fd7', kind: 'spirit_tree', x: 1250, y: 775, scale: 0.92, depth: 0.25, flipX: true, color: '#0b2940', glowColor: '#69f7e8' }),
      makeDecor({ id: 'fd8', kind: 'ruin', x: 800, y: 305, scale: 0.65, depth: 0.62, color: '#133a56', glowColor: '#ccfaff' }),
    ],
  };
}

function createSkybridgeCaravan(): MapDefinition {
  const s = SKYBRIDGE_COLOR_SCRIPT;
  const barges = [
    { x: 60, y: 668 },
    { x: 436, y: 656 },
    { x: 812, y: 678 },
    { x: 1188, y: 660 },
    { x: 1564, y: 672 },
  ];

  return {
    id: 'skybridge_caravan',
    name: 'Mountain Highway',
    subtitle: 'Cartoon Semi-Truck Convoy',
    description:
      'Colorful corrugated semi-trucks cruise past towering snow-capped peaks under a sunny sky.',
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    colorScript: { ...s },
    ambientParticleKind: 'leaf',
    ambientParticleColor: '#ffe09e',
    windBase: 1.65,
    spawnPoints: [
      { x: 165, y: 480 },
      { x: 1435, y: 480 },
      { x: 195, y: 325 },
      { x: 1405, y: 325 },
    ],
    platforms: [
      makePlatform({
        id: 'sky_left_ledge',
        x: 55,
        y: 560,
        w: 265,
        h: 72,
        kind: 'solid',
        color: '#19253a',
        rimColor: '#ffd17a',
      }),
      makePlatform({
        id: 'sky_right_ledge',
        x: 1280,
        y: 560,
        w: 265,
        h: 72,
        kind: 'solid',
        color: '#19253a',
        rimColor: '#ffd17a',
      }),
      makePlatform({
        id: 'sky_left_tower',
        x: 110,
        y: 405,
        w: 170,
        h: 22,
        kind: 'oneway',
        color: '#203047',
        rimColor: '#6df0e8',
      }),
      makePlatform({
        id: 'sky_right_tower',
        x: 1320,
        y: 405,
        w: 170,
        h: 22,
        kind: 'oneway',
        color: '#203047',
        rimColor: '#6df0e8',
      }),
      makePlatform({
        id: 'sky_center_shrine',
        x: 680,
        y: 360,
        w: 240,
        h: 22,
        kind: 'oneway',
        color: '#22314a',
        rimColor: '#ffe09e',
      }),
      ...barges.map((b, i) =>
        makePlatform({
          id: `sky_barge_${i}`,
          x: b.x,
          y: b.y,
          w: 196,
          h: 42,
          kind: 'barge',
          vx: -145,
          vy: 0,
          color: '#1f2d45',
          rimColor: i % 2 === 0 ? '#ffd17a' : '#6df0e8',
        })
      ),
    ],
    hazards: [
      makeHazard({
        id: 'sky_void',
        type: 'void',
        x: -300,
        y: 865,
        w: 2200,
        h: 200,
        damage: 100,
        dps: 100,
        knockbackY: -200,
        color: '#0e192d',
        glowColor: '#ffad73',
        wavePhase: 0,
      }),
    ],
    props: [],
    decor: [
      makeDecor({ id: 'sd1', kind: 'arch', x: 420, y: 760, scale: 1.35, depth: 0.3, color: '#192a42', glowColor: '#ffcf7a' }),
      makeDecor({ id: 'sd2', kind: 'arch', x: 800, y: 760, scale: 1.35, depth: 0.3, color: '#192a42', glowColor: '#ffcf7a' }),
      makeDecor({ id: 'sd3', kind: 'arch', x: 1180, y: 760, scale: 1.35, depth: 0.3, color: '#192a42', glowColor: '#ffcf7a' }),
      makeDecor({ id: 'sd4', kind: 'spirit_tree', x: 170, y: 560, scale: 0.9, depth: 0.58, color: '#1a2e42', glowColor: '#ffe09e' }),
      makeDecor({ id: 'sd5', kind: 'spirit_tree', x: 1430, y: 560, scale: 0.9, depth: 0.58, flipX: true, color: '#1a2e42', glowColor: '#ffe09e' }),
      makeDecor({ id: 'sd6', kind: 'ruin', x: 800, y: 360, scale: 0.68, depth: 0.6, color: '#1d2d45', glowColor: '#6df0e8' }),
      makeDecor({ id: 'sd7', kind: 'crystal', x: 85, y: 560, scale: 0.85, depth: 1.0, color: '#334c6e', glowColor: '#ffcf7a' }),
      makeDecor({ id: 'sd8', kind: 'crystal', x: 1515, y: 560, scale: 0.85, depth: 1.0, flipX: true, color: '#334c6e', glowColor: '#ffcf7a' }),
    ],
  };
}

function createKurosCaldera(): MapDefinition {
  const s = CALDERA_COLOR_SCRIPT;
  return {
    id: 'kuros_caldera',
    name: 'Volcano Caldera',
    subtitle: 'Obsidian Cliffs & Updrafts',
    description:
      'Bold obsidian islands over bright molten lava, linked by three rising thermal air columns.',
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    colorScript: { ...s },
    ambientParticleKind: 'ember',
    ambientParticleColor: '#ff944d',
    windBase: 1.25,
    spawnPoints: [
      { x: 205, y: 485 },
      { x: 1395, y: 485 },
      { x: 710, y: 460 },
      { x: 890, y: 460 },
    ],
    platforms: [
      makePlatform({
        id: 'caldera_left_bastion',
        x: 65,
        y: 565,
        w: 280,
        h: 270,
        kind: 'solid',
        color: '#1b111e',
        rimColor: '#ff964c',
      }),
      makePlatform({
        id: 'caldera_right_bastion',
        x: 1255,
        y: 565,
        w: 280,
        h: 270,
        kind: 'solid',
        color: '#1b111e',
        rimColor: '#ff964c',
      }),
      makePlatform({
        id: 'caldera_center_altar',
        x: 650,
        y: 540,
        w: 300,
        h: 295,
        kind: 'solid',
        color: '#1f121f',
        rimColor: '#ffaa55',
      }),
      makePlatform({
        id: 'caldera_left_terrace',
        x: 175,
        y: 390,
        w: 185,
        h: 24,
        kind: 'oneway',
        color: '#251524',
        rimColor: '#ffc466',
      }),
      makePlatform({
        id: 'caldera_right_terrace',
        x: 1240,
        y: 390,
        w: 185,
        h: 24,
        kind: 'oneway',
        color: '#251524',
        rimColor: '#ffc466',
      }),
      makePlatform({
        id: 'caldera_center_crown',
        x: 705,
        y: 345,
        w: 190,
        h: 24,
        kind: 'oneway',
        color: '#2a1622',
        rimColor: '#ffd25e',
      }),
    ],
    hazards: [
      makeHazard({
        id: 'caldera_lava',
        type: 'lava',
        x: -200,
        y: 790,
        w: 2000,
        h: 200,
        damage: 22,
        dps: 30,
        knockbackY: -690,
        color: '#ff4818',
        glowColor: '#ffd038',
        wavePhase: 0.7,
      }),
    ],
    props: [
      makeProp({
        id: 'caldera_updraft_left',
        kind: 'updraft',
        x: 498,
        y: 545,
        w: 108,
        h: 490,
        radius: 54,
        color: '#ff944d',
        glowColor: '#ffd26b',
        phase: 0.0,
        data: { strength: 2250 },
      }),
      makeProp({
        id: 'caldera_updraft_center',
        kind: 'updraft',
        x: 800,
        y: 360,
        w: 96,
        h: 360,
        radius: 48,
        color: '#ff8a3d',
        glowColor: '#ffe07d',
        phase: 1.9,
        data: { strength: 2150 },
      }),
      makeProp({
        id: 'caldera_updraft_right',
        kind: 'updraft',
        x: 1102,
        y: 545,
        w: 108,
        h: 490,
        radius: 54,
        color: '#ff944d',
        glowColor: '#ffd26b',
        phase: 3.4,
        data: { strength: 2250 },
      }),
    ],
    decor: [
      makeDecor({ id: 'cd1', kind: 'ruin', x: 800, y: 540, scale: 1.15, depth: 0.45, color: '#24101a', glowColor: '#ff7033' }),
      makeDecor({ id: 'cd2', kind: 'spirit_tree', x: 250, y: 790, scale: 1.05, depth: 0.28, color: '#210e17', glowColor: '#ff8b42' }),
      makeDecor({ id: 'cd3', kind: 'spirit_tree', x: 1350, y: 790, scale: 1.05, depth: 0.28, flipX: true, color: '#210e17', glowColor: '#ff8b42' }),
      makeDecor({ id: 'cd4', kind: 'arch', x: 498, y: 790, scale: 1.05, depth: 0.36, color: '#28111a', glowColor: '#ff5d1f' }),
      makeDecor({ id: 'cd5', kind: 'arch', x: 1102, y: 790, scale: 1.05, depth: 0.36, flipX: true, color: '#28111a', glowColor: '#ff5d1f' }),
      makeDecor({ id: 'cd6', kind: 'crystal', x: 108, y: 565, scale: 1.0, depth: 1.0, color: '#4d1b18', glowColor: '#ff964c' }),
      makeDecor({ id: 'cd7', kind: 'crystal', x: 1492, y: 565, scale: 1.0, depth: 1.0, flipX: true, color: '#4d1b18', glowColor: '#ff964c' }),
      makeDecor({ id: 'cd8', kind: 'crystal', x: 800, y: 540, scale: 0.8, depth: 0.96, color: '#592014', glowColor: '#ffd25e' }),
    ],
  };
}

export const MAP_REGISTRY: Record<MapId, () => MapDefinition> = {
  nibel_canopy: createNibelCanopy,
  moonlit_lagoon: createMoonlitLagoon,
  astral_sanctuary: createAstralSanctuary,
  frostpeak_crossing: createFrostpeakCrossing,
  skybridge_caravan: createSkybridgeCaravan,
  kuros_caldera: createKurosCaldera,
};

export const MAP_LIST: Array<{
  id: MapId;
  name: string;
  subtitle: string;
  description: string;
  colorScript: ColorScript;
}> = (Object.keys(MAP_REGISTRY) as MapId[]).map((id) => {
  const sample = MAP_REGISTRY[id]();
  return {
    id: sample.id,
    name: sample.name,
    subtitle: sample.subtitle,
    description: sample.description,
    colorScript: sample.colorScript,
  };
});

export function createMapInstance(id: MapId): MapDefinition {
  const factory = MAP_REGISTRY[id] ?? MAP_REGISTRY.nibel_canopy;
  const raw = factory();
  return {
    ...raw,
    colorScript: { ...raw.colorScript },
    spawnPoints: raw.spawnPoints.map((pt) => ({ ...pt })),
    platforms: raw.platforms.map((p) => ({ ...p })),
    hazards: raw.hazards.map((h) => ({ ...h })),
    props: raw.props.map((pr) => ({
      ...pr,
      ...(pr.data ? { data: { ...pr.data } } : {}),
    })),
    decor: raw.decor.map((d) => ({
      ...d,
      ...(d.data ? { data: { ...d.data } } : {}),
    })),
  };
}
