import type { ColorScript, GameState, MapId } from '../types';

export const BIOME_COLOR_SCRIPTS: Record<MapId, ColorScript> = {
  nibel_canopy: {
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
  },
  moonlit_lagoon: {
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
  },
  astral_sanctuary: {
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
  },
  frostpeak_crossing: {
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
  },
  skybridge_caravan: {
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
  },
  kuros_caldera: {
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
  },
};

export const DOMAIN_COLOR_SCRIPTS: Record<string, ColorScript> = {
  uno_rainbow: {
    skyTop: '#130728',
    skyHorizon: '#3b155e',
    farSilhouette: '#200f40',
    midFoliage: '#2a1a5e',
    terrainCore: '#110a24',
    rimLight: '#8cfaff',
    biolumAccent: '#ff69f8',
    hazardGlow: '#ffe259',
    hazeColor: '#5c2a8a',
    rayColor: '#ffe0ff',
    ambientTint: '#240f47',
  },
  aegis_vibranium: {
    skyTop: '#06112b',
    skyHorizon: '#183f78',
    farSilhouette: '#11264d',
    midFoliage: '#1a3b6e',
    terrainCore: '#0b1429',
    rimLight: '#8cd2ff',
    biolumAccent: '#ff4f6e',
    hazardGlow: '#52b8ff',
    hazeColor: '#265ca3',
    rayColor: '#d9ecff',
    ambientTint: '#0e254d',
  },
  cosmic_snap: {
    skyTop: '#0f051d',
    skyHorizon: '#3b1a59',
    farSilhouette: '#220f38',
    midFoliage: '#2d1647',
    terrainCore: '#12081e',
    rimLight: '#ffe47a',
    biolumAccent: '#c46bff',
    hazardGlow: '#ffaa3b',
    hazeColor: '#5c2a75',
    rayColor: '#ffefc2',
    ambientTint: '#220d36',
  },
  bifrost_storm: {
    skyTop: '#081129',
    skyHorizon: '#1c4d7a',
    farSilhouette: '#122c4a',
    midFoliage: '#1c4669',
    terrainCore: '#0b1626',
    rimLight: '#a6fff8',
    biolumAccent: '#ff70e0',
    hazardGlow: '#5effa4',
    hazeColor: '#2e6da6',
    rayColor: '#e8fffa',
    ambientTint: '#112d4d',
  },
  worthy_judgment: {
    skyTop: '#060c1f',
    skyHorizon: '#1a3663',
    farSilhouette: '#11223d',
    midFoliage: '#1a3254',
    terrainCore: '#0a1221',
    rimLight: '#d1f5ff',
    biolumAccent: '#58c9ff',
    hazardGlow: '#ffe078',
    hazeColor: '#2c538a',
    rayColor: '#e5f9ff',
    ambientTint: '#0f2240',
  },
  house_party: {
    skyTop: '#1c090e',
    skyHorizon: '#591c22',
    farSilhouette: '#361217',
    midFoliage: '#4a1b1f',
    terrainCore: '#170c10',
    rimLight: '#ffe08a',
    biolumAccent: '#ff4e42',
    hazardGlow: '#7af4ff',
    hazeColor: '#7a2b2b',
    rayColor: '#ffe7b3',
    ambientTint: '#361216',
  },
  ancestral_plane: {
    skyTop: '#100729',
    skyHorizon: '#3c1e6e',
    farSilhouette: '#221242',
    midFoliage: '#2f1a59',
    terrainCore: '#120b24',
    rimLight: '#e3b0ff',
    biolumAccent: '#b05cff',
    hazardGlow: '#ff70e8',
    hazeColor: '#5c3196',
    rayColor: '#f2d9ff',
    ambientTint: '#251247',
  },
  killzone: {
    skyTop: '#120c21',
    skyHorizon: '#382259',
    farSilhouette: '#221538',
    midFoliage: '#31204f',
    terrainCore: '#120e1c',
    rimLight: '#e0b8ff',
    biolumAccent: '#ff9645',
    hazardGlow: '#c47dff',
    hazeColor: '#52347d',
    rayColor: '#f0dcff',
    ambientTint: '#241838',
  },
  ta_lo_dragon: {
    skyTop: '#061918',
    skyHorizon: '#1a594d',
    farSilhouette: '#113832',
    midFoliage: '#1c5244',
    terrainCore: '#0c1f1b',
    rimLight: '#ffe399',
    biolumAccent: '#ff5269',
    hazardGlow: '#48ffc5',
    hazeColor: '#2c7d6a',
    rayColor: '#fff0c7',
    ambientTint: '#11362e',
  },
  mirror_dimension: {
    skyTop: '#140c0a',
    skyHorizon: '#4d2b14',
    farSilhouette: '#2e1a0f',
    midFoliage: '#402617',
    terrainCore: '#140f0c',
    rimLight: '#ffd280',
    biolumAccent: '#ff8a2e',
    hazardGlow: '#ffe078',
    hazeColor: '#754424',
    rayColor: '#ffe7bd',
    ambientTint: '#2b190d',
  },
  phalanx: {
    skyTop: '#061421',
    skyHorizon: '#164b69',
    farSilhouette: '#0f3045',
    midFoliage: '#18475e',
    terrainCore: '#0a1924',
    rimLight: '#9ef2ff',
    biolumAccent: '#ffd166',
    hazardGlow: '#3ef0ff',
    hazeColor: '#256e8f',
    rayColor: '#d4f7ff',
    ambientTint: '#0e2d3f',
  },
  atlantis_flood: {
    skyTop: '#02121f',
    skyHorizon: '#0b4a69',
    farSilhouette: '#082f45',
    midFoliage: '#0f5469',
    terrainCore: '#071b26',
    rimLight: '#8cfaff',
    biolumAccent: '#ffd45e',
    hazardGlow: '#29f0e0',
    hazeColor: '#167594',
    rayColor: '#bffbff',
    ambientTint: '#072c3d',
  },
  oa_emerald: {
    skyTop: '#031710',
    skyHorizon: '#0c593c',
    farSilhouette: '#093826',
    midFoliage: '#105437',
    terrainCore: '#071f15',
    rimLight: '#9effcc',
    biolumAccent: '#26f592',
    hazardGlow: '#00ff88',
    hazeColor: '#198258',
    rayColor: '#c9ffe3',
    ambientTint: '#083322',
  },
  thanagar_gold: {
    skyTop: '#171005',
    skyHorizon: '#593d12',
    farSilhouette: '#36240b',
    midFoliage: '#4a3312',
    terrainCore: '#171108',
    rimLight: '#fff0a6',
    biolumAccent: '#ffc93b',
    hazardGlow: '#ff9d2e',
    hazeColor: '#825b1f',
    rayColor: '#fff5cc',
    ambientTint: '#33220a',
  },
  hydro_monsoon: {
    skyTop: '#031224',
    skyHorizon: '#0e4978',
    farSilhouette: '#0a2f4f',
    midFoliage: '#124c70',
    terrainCore: '#081b2e',
    rimLight: '#9cefff',
    biolumAccent: '#38cbff',
    hazardGlow: '#2ef5ff',
    hazeColor: '#1d71a3',
    rayColor: '#ccf4ff',
    ambientTint: '#082945',
  },
  bubble_field: {
    skyTop: '#071229',
    skyHorizon: '#1c4f82',
    farSilhouette: '#133254',
    midFoliage: '#1c4a75',
    terrainCore: '#0b182e',
    rimLight: '#d1f7ff',
    biolumAccent: '#99b8ff',
    hazardGlow: '#ff99ee',
    hazeColor: '#3176ad',
    rayColor: '#e8fbff',
    ambientTint: '#112a4f',
  },
  absolute_zero: {
    skyTop: '#041226',
    skyHorizon: '#175480',
    farSilhouette: '#103452',
    midFoliage: '#195070',
    terrainCore: '#0a1d30',
    rimLight: '#e3fbff',
    biolumAccent: '#6ee7ff',
    hazardGlow: '#a8f0ff',
    hazeColor: '#307da8',
    rayColor: '#f0fdff',
    ambientTint: '#0c2a42',
  },
  solar_supernova: {
    skyTop: '#1c0904',
    skyHorizon: '#6e280d',
    farSilhouette: '#421809',
    midFoliage: '#57220d',
    terrainCore: '#1c0c07',
    rimLight: '#ffe89e',
    biolumAccent: '#ff7d26',
    hazardGlow: '#ffd43b',
    hazeColor: '#993d16',
    rayColor: '#fff2cc',
    ambientTint: '#3d1608',
  },
};

interface RGB {
  r: number;
  g: number;
  b: number;
}

function parseHex(hex: string | undefined, fallback: string): RGB {
  const raw = (hex && hex.startsWith('#') ? hex : fallback).slice(1);
  let normalized = raw;
  if (raw.length === 3) {
    normalized = raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2];
  }
  const intVal = Number.parseInt(normalized, 16);
  if (Number.isNaN(intVal)) {
    return { r: 16, g: 48, b: 64 };
  }
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255,
  };
}

function toHex(c: RGB): string {
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clampByte(c.r).toString(16).padStart(2, '0');
  const g = clampByte(c.g).toString(16).padStart(2, '0');
  const b = clampByte(c.b).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

function lerpHex(hexA: string | undefined, hexB: string | undefined, t: number, fallback: string): string {
  const a = parseHex(hexA, fallback);
  const b = parseHex(hexB, fallback);
  return toHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - (1 - clamped) ** 3;
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = parseHex(hex, '#38f6ff');
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const lig = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c; g = x;
  } else if (hue < 120) {
    r = x; g = c;
  } else if (hue < 180) {
    g = c; b = x;
  } else if (hue < 240) {
    g = x; b = c;
  } else if (hue < 300) {
    r = x; b = c;
  } else {
    r = c; b = x;
  }
  return toHex({ r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 });
}

export function lerpColorScript(a: ColorScript, b: ColorScript, t: number): ColorScript {
  const k = Math.max(0, Math.min(1, t));
  return {
    skyTop: lerpHex(a.skyTop, b.skyTop, k, '#04121d'),
    skyHorizon: lerpHex(a.skyHorizon, b.skyHorizon, k, '#0d3d4e'),
    farSilhouette: lerpHex(a.farSilhouette, b.farSilhouette, k, '#0b2c39'),
    midFoliage: lerpHex(a.midFoliage, b.midFoliage, k, '#124a4f'),
    terrainCore: lerpHex(a.terrainCore, b.terrainCore, k, '#0b1c26'),
    rimLight: lerpHex(a.rimLight, b.rimLight, k, '#84fbff'),
    biolumAccent: lerpHex(a.biolumAccent, b.biolumAccent, k, '#3ef6c2'),
    hazardGlow: lerpHex(a.hazardGlow, b.hazardGlow, k, '#5aff88'),
    hazeColor: lerpHex(a.hazeColor ?? a.skyHorizon, b.hazeColor ?? b.skyHorizon, k, '#1b6475'),
    rayColor: lerpHex(a.rayColor ?? a.rimLight, b.rayColor ?? b.rimLight, k, '#b8fff3'),
    ambientTint: lerpHex(a.ambientTint ?? a.skyTop, b.ambientTint ?? b.skyTop, k, '#082732'),
  };
}

export function getActiveColorScript(state: GameState): ColorScript {
  const base =
    BIOME_COLOR_SCRIPTS[state.currentMapId] ??
    state.map?.colorScript ??
    BIOME_COLOR_SCRIPTS.nibel_canopy;

  const domain = state.activeDomain;
  if (!domain) {
    return base;
  }

  let target =
    DOMAIN_COLOR_SCRIPTS[domain.paletteKey] ??
    DOMAIN_COLOR_SCRIPTS.uno_rainbow ??
    base;

  // Give UNO Wild Dimension a gentle breathing prismatic shimmer across horizon accents.
  if (domain.paletteKey === 'uno_rainbow' && !state.settings.reducedMotion) {
    const hue = (state.time * 52) % 360;
    target = {
      ...target,
      biolumAccent: hslToHex(hue, 0.92, 0.65),
      rimLight: hslToHex((hue + 140) % 360, 0.92, 0.78),
      hazardGlow: hslToHex((hue + 240) % 360, 0.92, 0.68),
      rayColor: hslToHex((hue + 60) % 360, 0.85, 0.86),
    };
  }

  const expand = easeOutCubic(domain.expandProgress);
  const fadeOut = domain.timeRemaining < 1.1 ? Math.max(0, domain.timeRemaining / 1.1) : 1;
  const blend = Math.max(0, Math.min(1, expand * fadeOut));

  return lerpColorScript(base, target, blend);
}
