import type { CameraState, ColorScript, GameState, MapId } from '../types';
import { hexToRgba } from './colorScripts';
import { sampleWind } from './windField';

interface Star {
  x: number; // normalized [0, 1]
  y: number; // normalized [0, 0.72]
  r: number;
  phase: number;
  speed: number;
  cross: boolean;
}

interface TreeDef {
  x: number; // world-like offset [-400..2000]
  trunkW: number;
  height: number;
  lean: number;
  seed: number;
}

interface VineDef {
  x: number;
  topY: number;
  len: number;
  segs: number;
  bulbs: boolean;
  phase: number;
}

interface ArchDef {
  x: number;
  baseY: number;
  w: number;
  h: number;
  broken: boolean;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class BackgroundRenderer {
  private readonly stars: Star[];
  private readonly trees: TreeDef[];
  private readonly vines: VineDef[];
  private readonly arches: ArchDef[];
  private readonly ridgeFar: number[];
  private readonly ridgeMid: number[];
  private readonly ridgeNear: number[];

  constructor() {
    const rng = mulberry32(0x0a1b1e);

    this.stars = [];
    for (let i = 0; i < 84; i += 1) {
      this.stars.push({
        x: rng(),
        y: rng() * 0.68,
        r: 0.7 + rng() * 1.9,
        phase: rng() * Math.PI * 2,
        speed: 0.8 + rng() * 2.2,
        cross: rng() > 0.86,
      });
    }

    this.trees = [
      { x: -240, trunkW: 118, height: 860, lean: 0.08, seed: 11 },
      { x: 185, trunkW: 86, height: 790, lean: 0.14, seed: 23 },
      { x: 520, trunkW: 54, height: 670, lean: -0.06, seed: 37 },
      { x: 1090, trunkW: 60, height: 700, lean: 0.05, seed: 41 },
      { x: 1410, trunkW: 94, height: 820, lean: -0.13, seed: 53 },
      { x: 1810, trunkW: 126, height: 880, lean: -0.07, seed: 67 },
    ];

    this.vines = [];
    for (let i = 0; i < 18; i += 1) {
      this.vines.push({
        x: -140 + i * 112 + (rng() - 0.5) * 48,
        topY: -30 + rng() * 60,
        len: 150 + rng() * 260,
        segs: 6 + Math.floor(rng() * 3),
        bulbs: rng() > 0.3,
        phase: rng() * Math.PI * 2,
      });
    }

    this.arches = [
      { x: 250, baseY: 790, w: 180, h: 290, broken: false },
      { x: 800, baseY: 820, w: 260, h: 350, broken: false },
      { x: 1320, baseY: 795, w: 175, h: 270, broken: true },
    ];

    this.ridgeFar = this.generateRidge(42, 0.51, 0.14, 101);
    this.ridgeMid = this.generateRidge(48, 0.61, 0.13, 202);
    this.ridgeNear = this.generateRidge(52, 0.72, 0.12, 303);
  }

  private generateRidge(samples: number, base: number, amp: number, seed: number): number[] {
    const rng = mulberry32(seed);
    const out: number[] = [];
    const p1 = rng() * Math.PI * 2;
    const p2 = rng() * Math.PI * 2;
    const p3 = rng() * Math.PI * 2;
    for (let i = 0; i <= samples; i += 1) {
      const t = i / samples;
      const v =
        base +
        Math.sin(t * Math.PI * 3.1 + p1) * amp * 0.52 +
        Math.sin(t * Math.PI * 7.4 + p2) * amp * 0.28 +
        Math.cos(t * Math.PI * 13.7 + p3) * amp * 0.14 +
        (rng() - 0.5) * 0.025;
      out.push(v);
    }
    return out;
  }

  public renderBackground(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    state: GameState,
    script: ColorScript,
    width: number,
    height: number,
    camera: CameraState,
    time: number,
  ): void {
    const mapId: MapId = state.currentMapId;
    const storm = state.windMultiplier || 1;
    const reduced = state.settings.reducedMotion;
    const hazeHex = script.hazeColor ?? script.skyHorizon;
    const rayHex = script.rayColor ?? script.rimLight;
    const camOffsetX = camera.x - (state.map?.worldWidth ?? 1600) * 0.5;
    const camOffsetY = camera.y - (state.map?.worldHeight ?? 900) * 0.5;

    // ---------------------------------------------------------
    // L0 (0.05x): Sky gradient, aurora ribbons, stars, Spirit Moon
    // ---------------------------------------------------------
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, script.skyTop);
    skyGrad.addColorStop(0.58, script.skyHorizon);
    skyGrad.addColorStop(1, script.farSilhouette);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Horizon luminous valley bloom behind focal arena center.
    const moonX = width * (mapId === 'moonlit_lagoon' ? 0.52 : mapId === 'kuros_caldera' ? 0.72 : 0.64) - camOffsetX * 0.04;
    const moonY = height * (mapId === 'moonlit_lagoon' ? 0.21 : mapId === 'kuros_caldera' ? 0.24 : 0.19) - camOffsetY * 0.04;
    const moonR = Math.min(width, height) * 0.084;

    const horizonGlow = ctx.createRadialGradient(
      width * 0.5 - camOffsetX * 0.03,
      height * 0.68,
      width * 0.04,
      width * 0.5 - camOffsetX * 0.03,
      height * 0.68,
      Math.max(width, height) * 0.72,
    );
    horizonGlow.addColorStop(0, hexToRgba(hazeHex, 0.55));
    horizonGlow.addColorStop(0.55, hexToRgba(script.skyHorizon, 0.22));
    horizonGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, width, height);

    // Soft drifting aurora ribbons in upper twilight sky.
    this.drawAurora(ctx, emissiveCtx, width, height, script, time, reduced, mapId === 'frostpeak_crossing' ? 1.55 : 0.8);

    // Twinkling stars.
    this.drawStars(ctx, emissiveCtx, width, height, camOffsetX, camOffsetY, time, reduced, rayHex);

    // Luminous Spirit Moon + soft halo (+ optional astral rings).
    this.drawMoon(ctx, emissiveCtx, moonX, moonY, moonR, script, mapId, time);

    // ---------------------------------------------------------
    // L1 (0.15x): Layered misty mountain ridge silhouettes + haze bands
    // ---------------------------------------------------------
    this.drawRidgeLayer(ctx, this.ridgeFar, width, height, camOffsetX * 0.1, camOffsetY * 0.06, script.farSilhouette, 0.52);
    this.drawHazeBand(ctx, width, height * 0.48, height * 0.26, hazeHex, 0.22);

    this.drawRidgeLayer(ctx, this.ridgeMid, width, height, camOffsetX * 0.15, camOffsetY * 0.09, this.blendDarker(script.farSilhouette, script.midFoliage, 0.32), 0.78);
    this.drawHazeBand(ctx, width, height * 0.56, height * 0.24, hazeHex, 0.26);

    this.drawRidgeLayer(ctx, this.ridgeNear, width, height, camOffsetX * 0.21, camOffsetY * 0.12, script.midFoliage, 0.9);

    // ---------------------------------------------------------
    // L2 (0.32x): Colossal ancient Spirit Trees & volumetric God Rays
    // ---------------------------------------------------------
    const worldScale = Math.max(width / 1600, height / 900);
    this.drawSpiritTrees(ctx, emissiveCtx, width, height, worldScale, camOffsetX, camOffsetY, script, time, mapId);

    // Silky diagonal volumetric God Rays sweeping from zenith/moon through canopy.
    this.drawGodRays(ctx, emissiveCtx, width, height, camOffsetX, rayHex, script.biolumAccent, time, reduced, mapId);

    // ---------------------------------------------------------
    // L3 (0.60x): Mid-ground ruins, waterfalls, swaying glowing vines
    // ---------------------------------------------------------
    this.drawMidgroundRuins(ctx, emissiveCtx, width, height, worldScale, camOffsetX, camOffsetY, script, mapId, time);
    if (mapId === 'nibel_canopy' || mapId === 'frostpeak_crossing' || mapId === 'astral_sanctuary') {
      this.drawWaterfalls(ctx, emissiveCtx, width, height, worldScale, camOffsetX, camOffsetY, script, time);
    }
    this.drawHangingVines(ctx, emissiveCtx, width, height, worldScale, camOffsetX, camOffsetY, script, time, storm, moonX, moonR);

    // Bottom atmospheric perspective fog separating L3 scenery from L4 fighters/terrain.
    const mistGrad = ctx.createLinearGradient(0, height * 0.62, 0, height);
    mistGrad.addColorStop(0, 'rgba(0,0,0,0)');
    mistGrad.addColorStop(0.65, hexToRgba(hazeHex, 0.2));
    mistGrad.addColorStop(1, hexToRgba(script.ambientTint ?? script.skyTop, 0.42));
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, height * 0.62, width, height * 0.38);
  }

  public renderForeground(
    ctx: CanvasRenderingContext2D,
    script: ColorScript,
    width: number,
    height: number,
    camera: CameraState,
    time: number,
    stormMultiplier = 1,
  ): void {
    // L5 (1.22x parallax): Dark velvet botanical silhouettes framing outer screen corners only.
    const camShiftX = (camera.x - 800) * 0.22;
    const camShiftY = (camera.y - 450) * 0.14;
    const silhouette = this.blendDarker(script.terrainCore, '#02060b', 0.62);
    const rim = hexToRgba(script.rimLight, 0.16);
    const s = Math.min(width, height);

    ctx.save();
    ctx.fillStyle = silhouette;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.5;

    // Bottom-left sweeping fern cluster (strictly confined to outer corner).
    const wBL = sampleWind(120, 820, time, stormMultiplier);
    this.drawCornerFern(ctx, -18 - camShiftX * 0.25, height + 16 - camShiftY * 0.18, s * 0.23, -0.78 + wBL.x * 0.035, 1);
    this.drawCornerFern(ctx, 26 - camShiftX * 0.25, height + 24 - camShiftY * 0.18, s * 0.18, -0.35 + wBL.x * 0.04, 1);

    // Bottom-right sweeping fern cluster.
    const wBR = sampleWind(1480, 820, time, stormMultiplier);
    this.drawCornerFern(ctx, width + 18 - camShiftX * 0.25, height + 16 - camShiftY * 0.18, s * 0.23, -2.36 + wBR.x * 0.035, -1);
    this.drawCornerFern(ctx, width - 28 - camShiftX * 0.25, height + 24 - camShiftY * 0.18, s * 0.18, -2.8 + wBR.x * 0.04, -1);

    // Top-left & top-right overhanging branch wisps (tiny corner accents <= 12% height).
    const wTL = sampleWind(80, 40, time, stormMultiplier);
    ctx.beginPath();
    ctx.moveTo(-20 - camShiftX * 0.2, -10);
    ctx.quadraticCurveTo(width * 0.09, height * 0.03 + wTL.y * 6, width * 0.16, height * 0.09 + wTL.y * 10);
    ctx.quadraticCurveTo(width * 0.08, height * 0.075, -20 - camShiftX * 0.2, height * 0.11);
    ctx.closePath();
    ctx.fill();

    const wTR = sampleWind(1520, 40, time, stormMultiplier);
    ctx.beginPath();
    ctx.moveTo(width + 20 - camShiftX * 0.2, -10);
    ctx.quadraticCurveTo(width * 0.91, height * 0.03 + wTR.y * 6, width * 0.84, height * 0.085 + wTR.y * 10);
    ctx.quadraticCurveTo(width * 0.92, height * 0.07, width + 20 - camShiftX * 0.2, height * 0.1);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawCornerFern(
    ctx: CanvasRenderingContext2D,
    baseX: number,
    baseY: number,
    len: number,
    angle: number,
    curveDir: 1 | -1,
  ): void {
    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(angle);

    // Spine.
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, curveDir * len * 0.14, len, curveDir * len * 0.06);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = ctx.fillStyle as string;
    ctx.stroke();

    // Paired curved leaflets tapering to tip.
    const pairs = 7;
    for (let i = 1; i <= pairs; i += 1) {
      const t = i / (pairs + 0.5);
      const px = len * t;
      const py = curveDir * len * (0.14 * 2 * t * (1 - t) + 0.06 * t * t);
      const leafL = len * (0.28 * (1 - t * 0.72));
      const leafW = leafL * 0.32;

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(side * (0.68 - t * 0.18));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(leafL * 0.48, -leafW, leafL, 0);
        ctx.quadraticCurveTo(leafL * 0.48, leafW, 0, 0);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawAurora(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    width: number,
    height: number,
    script: ColorScript,
    time: number,
    reduced: boolean,
    strength: number,
  ): void {
    const t = reduced ? 0.5 : time * 0.22;
    const drawRibbon = (target: CanvasRenderingContext2D, alphaScale: number) => {
      target.save();
      target.globalCompositeOperation = 'lighter';
      for (let band = 0; band < 2; band += 1) {
        const baseY = height * (0.17 + band * 0.09);
        const color = band === 0 ? script.biolumAccent : script.rimLight;
        const grad = target.createLinearGradient(0, baseY - 60, 0, baseY + 120);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.45, hexToRgba(color, 0.08 * strength * alphaScale));
        grad.addColorStop(0.75, hexToRgba(script.hazeColor ?? color, 0.045 * strength * alphaScale));
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        target.fillStyle = grad;
        target.beginPath();
        const segs = 20;
        for (let i = 0; i <= segs; i += 1) {
          const u = i / segs;
          const x = u * width;
          const y =
            baseY +
            Math.sin(u * 4.5 + t + band * 2.1) * 32 +
            Math.cos(u * 8.2 - t * 0.7 + band) * 14;
          if (i === 0) target.moveTo(x, y);
          else target.lineTo(x, y);
        }
        for (let i = segs; i >= 0; i -= 1) {
          const u = i / segs;
          const x = u * width;
          const y =
            baseY +
            86 +
            Math.sin(u * 4.5 + t + band * 2.1 + 0.6) * 26 +
            Math.cos(u * 6.5 - t * 0.5) * 16;
          target.lineTo(x, y);
        }
        target.closePath();
        target.fill();
      }
      target.restore();
    };

    drawRibbon(ctx, 1);
    if (emissiveCtx) drawRibbon(emissiveCtx, 0.45);
  }

  private drawStars(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    width: number,
    height: number,
    camOffsetX: number,
    camOffsetY: number,
    time: number,
    reduced: boolean,
    rayHex: string,
  ): void {
    const pxShift = -camOffsetX * 0.04;
    const pyShift = -camOffsetY * 0.03;

    for (let i = 0; i < this.stars.length; i += 1) {
      const s = this.stars[i];
      const x = ((s.x * width + pxShift) % width + width) % width;
      const y = s.y * height + pyShift * 0.6;
      const twinkle = reduced ? 0.75 : 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      const a = twinkle * 0.85;

      ctx.fillStyle = hexToRgba(rayHex, a);
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.cross && twinkle > 0.65) {
        const len = s.r * 3.4;
        ctx.strokeStyle = hexToRgba('#ffffff', a * 0.55);
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(x - len, y);
        ctx.lineTo(x + len, y);
        ctx.moveTo(x, y - len);
        ctx.lineTo(x, y + len);
        ctx.stroke();
        if (emissiveCtx) {
          emissiveCtx.fillStyle = hexToRgba(rayHex, a * 0.65);
          emissiveCtx.beginPath();
          emissiveCtx.arc(x, y, s.r * 2.2, 0, Math.PI * 2);
          emissiveCtx.fill();
        }
      }
    }
  }

  private drawMoon(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    x: number,
    y: number,
    r: number,
    script: ColorScript,
    mapId: MapId,
    time: number,
  ): void {
    const rayHex = script.rayColor ?? script.rimLight;

    // Soft atmospheric corona.
    const corona = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 3.8);
    corona.addColorStop(0, hexToRgba(rayHex, 0.36));
    corona.addColorStop(0.35, hexToRgba(script.biolumAccent, 0.14));
    corona.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Subtle sacred geometry halo behind moon on Astral Sanctuary.
    if (mapId === 'astral_sanctuary') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.08);
      ctx.strokeStyle = hexToRgba(script.biolumAccent, 0.28);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([12, 16]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.05, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Moon disc.
    const discGrad = ctx.createRadialGradient(x - r * 0.22, y - r * 0.22, r * 0.08, x, y, r);
    discGrad.addColorStop(0, '#f4ffff');
    discGrad.addColorStop(0.62, rayHex);
    discGrad.addColorStop(1, hexToRgba(script.rimLight, 0.72));
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Soft emissive halo stamp for velvet radial bloom.
    if (emissiveCtx) {
      const eGrad = emissiveCtx.createRadialGradient(x, y, r * 0.15, x, y, r * 2.5);
      eGrad.addColorStop(0, hexToRgba(rayHex, 0.34));
      eGrad.addColorStop(0.42, hexToRgba(script.biolumAccent, 0.14));
      eGrad.addColorStop(1, 'rgba(0,0,0,0)');
      emissiveCtx.fillStyle = eGrad;
      emissiveCtx.beginPath();
      emissiveCtx.arc(x, y, r * 2.5, 0, Math.PI * 2);
      emissiveCtx.fill();
    }
  }

  private drawRidgeLayer(
    ctx: CanvasRenderingContext2D,
    points: number[],
    width: number,
    height: number,
    shiftX: number,
    shiftY: number,
    color: string,
    alpha: number,
  ): void {
    const pad = 280;
    const span = width + pad * 2;
    ctx.save();
    ctx.fillStyle = hexToRgba(color, alpha);
    ctx.beginPath();
    ctx.moveTo(-pad, height + 40);
    for (let i = 0; i < points.length; i += 1) {
      const u = i / (points.length - 1);
      const x = -pad + u * span - shiftX;
      const y = points[i] * height - shiftY;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width + pad, height + 40);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawHazeBand(
    ctx: CanvasRenderingContext2D,
    width: number,
    topY: number,
    bandH: number,
    hex: string,
    alpha: number,
  ): void {
    const g = ctx.createLinearGradient(0, topY, 0, topY + bandH);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.55, hexToRgba(hex, alpha));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, topY, width, bandH);
  }

  private drawSpiritTrees(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    width: number,
    height: number,
    worldScale: number,
    camOffsetX: number,
    camOffsetY: number,
    script: ColorScript,
    time: number,
    mapId: MapId,
  ): void {
    const centerX = width * 0.5;
    const baseY = height * 0.94;
    const trunkColor = this.blendDarker(script.midFoliage, script.farSilhouette, 0.45);
    const canopyColor = this.blendDarker(script.midFoliage, script.skyTop, 0.25);

    ctx.save();
    for (let i = 0; i < this.trees.length; i += 1) {
      const tree = this.trees[i];
      const tx = centerX + (tree.x - 800) * worldScale * 0.85 - camOffsetX * 0.32;
      const ty = baseY - camOffsetY * 0.22;
      const tw = tree.trunkW * worldScale * (mapId === 'kuros_caldera' ? 0.72 : 1);
      // Ensure every ancient trunk reaches above the top edge so no flat stump cuts across the moon.
      const th = Math.max(tree.height * worldScale, ty + 80);
      const topX = tx + tree.lean * th * 0.65;
      const topY = -48;

      // Sweeping tapered ancient trunk with flared roots.
      ctx.fillStyle = trunkColor;
      ctx.beginPath();
      ctx.moveTo(tx - tw * 1.15, ty + 40);
      ctx.quadraticCurveTo(tx - tw * 0.48, ty - th * 0.35, topX - tw * 0.28, topY);
      ctx.lineTo(topX + tw * 0.28, topY);
      ctx.quadraticCurveTo(tx + tw * 0.48, ty - th * 0.35, tx + tw * 1.15, ty + 40);
      ctx.closePath();
      ctx.fill();

      // Subtle rim streak along trunk edge facing light.
      ctx.strokeStyle = hexToRgba(script.rimLight, 0.14);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tx + tw * 0.78, ty);
      ctx.quadraticCurveTo(tx + tw * 0.42, ty - th * 0.35, topX + tw * 0.25, topY + 60);
      ctx.stroke();

      // Gnarled arching side branches (skip inner canopy near center sky for open moon vista).
      const isOuter = i <= 1 || i >= 4;
      const branchDirs = isOuter ? [-1, 1] : [i === 2 ? -1 : 1];
      for (const dir of branchDirs) {
        const bx = tx + (topX - tx) * 0.62;
        const by = ty - th * 0.62;
        ctx.strokeStyle = trunkColor;
        ctx.lineWidth = tw * 0.24;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(
          bx + dir * th * 0.15,
          by - th * 0.08,
          bx + dir * th * 0.26,
          by - th * 0.03,
        );
        ctx.stroke();

        // Soft organic multi-lobe leaf cluster canopy (skip in caldera for stark obsidian silhouette).
        if (mapId !== 'kuros_caldera') {
          ctx.fillStyle = hexToRgba(canopyColor, 0.46);
          const cx = bx + dir * th * 0.21;
          const cy = by - th * 0.06;
          for (let lobe = -1; lobe <= 1; lobe += 1) {
            ctx.beginPath();
            ctx.ellipse(
              cx + lobe * tw * 0.65,
              cy + Math.abs(lobe) * tw * 0.22 - (lobe === 0 ? tw * 0.18 : 0),
              tw * (1.05 - Math.abs(lobe) * 0.18),
              tw * (0.48 - Math.abs(lobe) * 0.08),
              dir * (-0.14 + lobe * 0.12),
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
        }
      }

      // Soft bioluminescent spirit seed pods nestled in canopy.
      if (mapId !== 'kuros_caldera') {
        for (let p = 0; p < 3; p += 1) {
          const px = tx + (p - 1) * tw * 1.15 + Math.sin(time * 0.9 + tree.seed + p) * 6;
          const py = ty - th * (0.58 + p * 0.09);
          const pr = 3 + ((tree.seed + p) % 3);
          const glowA = 0.35 + 0.25 * Math.sin(time * 1.8 + tree.seed + p * 1.9);
          ctx.fillStyle = hexToRgba(script.biolumAccent, glowA);
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
          if (emissiveCtx) {
            emissiveCtx.fillStyle = hexToRgba(script.biolumAccent, glowA * 0.8);
            emissiveCtx.beginPath();
            emissiveCtx.arc(px, py, pr * 2.2, 0, Math.PI * 2);
            emissiveCtx.fill();
          }
        }
      }
    }
    ctx.restore();
  }

  private drawGodRays(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    width: number,
    height: number,
    camOffsetX: number,
    rayHex: string,
    accentHex: string,
    time: number,
    reduced: boolean,
    mapId: MapId,
  ): void {
    const rayCount = mapId === 'kuros_caldera' ? 3 : 5;
    const drawInto = (target: CanvasRenderingContext2D, alphaMul: number) => {
      target.save();
      target.globalCompositeOperation = 'lighter';
      for (let i = 0; i < rayCount; i += 1) {
        const sway = reduced ? 0 : Math.sin(time * 0.38 + i * 1.7) * 28;
        const pulse = reduced ? 0.85 : 0.68 + 0.32 * Math.sin(time * 0.7 + i * 2.3);
        const topX = width * (0.14 + i * 0.18) - camOffsetX * 0.22 + sway;
        const spread = width * (0.045 + (i % 2) * 0.032);
        const slant = width * 0.22;

        const g = target.createLinearGradient(topX, 0, topX + slant * 0.6, height * 0.92);
        const col = i % 2 === 0 ? rayHex : accentHex;
        g.addColorStop(0, hexToRgba(col, 0.11 * pulse * alphaMul));
        g.addColorStop(0.55, hexToRgba(col, 0.048 * pulse * alphaMul));
        g.addColorStop(1, 'rgba(0,0,0,0)');

        target.fillStyle = g;
        target.beginPath();
        target.moveTo(topX - spread * 0.55, -20);
        target.lineTo(topX + spread * 0.55, -20);
        target.lineTo(topX + slant + spread * 1.35, height);
        target.lineTo(topX + slant - spread * 0.85, height);
        target.closePath();
        target.fill();
      }
      target.restore();
    };

    drawInto(ctx, 1);
    if (emissiveCtx) drawInto(emissiveCtx, 0.42);
  }

  private drawMidgroundRuins(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    width: number,
    height: number,
    worldScale: number,
    camOffsetX: number,
    camOffsetY: number,
    script: ColorScript,
    mapId: MapId,
    time: number,
  ): void {
    const centerX = width * 0.5;
    const ruinColor = this.blendDarker(script.midFoliage, script.terrainCore, 0.5);

    ctx.save();
    for (let i = 0; i < this.arches.length; i += 1) {
      const a = this.arches[i];
      const ax = centerX + (a.x - 800) * worldScale * 0.9 - camOffsetX * 0.52;
      const baseY = height * 0.93 - (800 - a.baseY) * worldScale * 0.4 - camOffsetY * 0.34;
      const w = a.w * worldScale * 0.8;
      const h = a.h * worldScale * 0.8;
      const pillarW = w * 0.19;

      ctx.fillStyle = hexToRgba(ruinColor, 0.78);
      // Left pillar.
      ctx.beginPath();
      ctx.roundRect(ax - w * 0.5, baseY - h, pillarW, h + 40, 4);
      ctx.fill();
      // Right pillar (slightly shorter if broken).
      const rH = a.broken ? h * 0.72 : h;
      ctx.beginPath();
      ctx.roundRect(ax + w * 0.5 - pillarW, baseY - rH, pillarW, rH + 40, 4);
      ctx.fill();

      // Arch top beam / curved lintel.
      if (!a.broken) {
        ctx.strokeStyle = hexToRgba(ruinColor, 0.78);
        ctx.lineWidth = pillarW * 0.95;
        ctx.beginPath();
        ctx.arc(ax, baseY - h * 0.82, w * 0.41, Math.PI, 0, false);
        ctx.stroke();

        // Crisp faint rim highlight on arch top.
        ctx.strokeStyle = hexToRgba(script.rimLight, 0.22);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ax, baseY - h * 0.82, w * 0.41 + pillarW * 0.45, Math.PI * 1.1, Math.PI * 1.9, false);
        ctx.stroke();
      }

      // Glowing embedded rune crystal on central ruin or sanctuary.
      if (i === 1 || mapId === 'astral_sanctuary') {
        const pulse = 0.5 + 0.5 * Math.sin(time * 2.2 + i * 1.7);
        const cx = ax;
        const cy = baseY - h * (a.broken ? 0.4 : 1.05);
        ctx.fillStyle = hexToRgba(script.biolumAccent, 0.35 + pulse * 0.4);
        ctx.beginPath();
        ctx.moveTo(cx, cy - 11);
        ctx.lineTo(cx + 6, cy);
        ctx.lineTo(cx, cy + 11);
        ctx.lineTo(cx - 6, cy);
        ctx.closePath();
        ctx.fill();
        if (emissiveCtx) {
          emissiveCtx.fillStyle = hexToRgba(script.biolumAccent, 0.45 + pulse * 0.3);
          emissiveCtx.beginPath();
          emissiveCtx.arc(cx, cy, 13, 0, Math.PI * 2);
          emissiveCtx.fill();
        }
      }
    }
    ctx.restore();
  }

  private drawWaterfalls(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    width: number,
    height: number,
    worldScale: number,
    camOffsetX: number,
    camOffsetY: number,
    script: ColorScript,
    time: number,
  ): void {
    const centerX = width * 0.5;
    const spots = [470, 1140];
    const col = script.rayColor ?? script.rimLight;

    ctx.save();
    for (let i = 0; i < spots.length; i += 1) {
      const fx = centerX + (spots[i] - 800) * worldScale * 0.9 - camOffsetX * 0.42;
      const topY = height * 0.52 - camOffsetY * 0.22;
      const botY = height * 0.92;
      const fw = (i === 0 ? 34 : 26) * worldScale;

      // Soft mossy upper mist cloud veiling the distant cliff lip source.
      const srcMist = ctx.createRadialGradient(fx, topY + 12, 2, fx, topY + 12, fw * 1.9);
      srcMist.addColorStop(0, hexToRgba(col, 0.22));
      srcMist.addColorStop(0.55, hexToRgba(script.hazeColor ?? col, 0.1));
      srcMist.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = srcMist;
      ctx.beginPath();
      ctx.arc(fx, topY + 12, fw * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Vertically faded & horizontally feathered cascading ribbons (zero hard rectangle edges).
      const layers = [
        { widthMul: 1.15, alpha: 0.08 },
        { widthMul: 0.72, alpha: 0.11 },
        { widthMul: 0.36, alpha: 0.12 },
      ];
      for (const layer of layers) {
        const lw = fw * layer.widthMul;
        const grad = ctx.createLinearGradient(0, topY, 0, botY);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.14, hexToRgba(col, layer.alpha));
        grad.addColorStop(0.65, hexToRgba(script.biolumAccent, layer.alpha * 0.75));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(fx - lw * 0.5, topY, lw, botY - topY, lw * 0.5);
        ctx.fill();
      }

      // Animated falling shimmer streaks fading softly at top & bottom.
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.4;
      for (let s = 0; s < 3; s += 1) {
        const sx = fx + (s - 1) * fw * 0.22;
        const span = botY - topY - 40;
        const frac = (time * (0.42 + s * 0.11) + i * 0.37 + s * 0.23) % 1;
        const sy = topY + 12 + frac * span;
        const fade = Math.sin(frac * Math.PI);
        ctx.strokeStyle = hexToRgba('#e8ffff', 0.28 * fade);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + 36);
        ctx.stroke();
      }

      // Soft bottom mist cloud.
      const mistY = height * 0.85 - camOffsetY * 0.28;
      const mg = ctx.createRadialGradient(fx, mistY, 4, fx, mistY, fw * 2.8);
      mg.addColorStop(0, hexToRgba(col, 0.22));
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(fx, mistY, fw * 2.8, 0, Math.PI * 2);
      ctx.fill();

      if (emissiveCtx) {
        const eg = emissiveCtx.createLinearGradient(0, topY, 0, botY);
        eg.addColorStop(0, 'rgba(0,0,0,0)');
        eg.addColorStop(0.25, hexToRgba(col, 0.06));
        eg.addColorStop(0.75, hexToRgba(script.biolumAccent, 0.05));
        eg.addColorStop(1, 'rgba(0,0,0,0)');
        emissiveCtx.fillStyle = eg;
        emissiveCtx.beginPath();
        emissiveCtx.roundRect(fx - fw * 0.45, topY, fw * 0.9, botY - topY, fw * 0.45);
        emissiveCtx.fill();
      }
    }
    ctx.restore();
  }

  private drawHangingVines(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    width: number,
    height: number,
    worldScale: number,
    camOffsetX: number,
    camOffsetY: number,
    script: ColorScript,
    time: number,
    storm: number,
    moonX: number,
    moonR: number,
  ): void {
    const centerX = width * 0.5;
    const vineColor = hexToRgba(this.blendDarker(script.midFoliage, script.terrainCore, 0.35), 0.72);
    ctx.save();
    for (let i = 0; i < this.vines.length; i += 1) {
      const v = this.vines[i];
      const anchorX = centerX + (v.x - 800) * worldScale * 0.95 - camOffsetX * 0.6;
      const anchorY = v.topY * worldScale - camOffsetY * 0.4;
      if (anchorX < -80 || anchorX > width + 80) continue;
      // Keep the Spirit Moon silhouette unobstructed — skip vines hanging across its disc.
      if (Math.abs(anchorX - moonX) < moonR * 1.18) continue;

      const segLen = (v.len * worldScale) / v.segs;
      let px = anchorX;
      let py = anchorY;

      ctx.strokeStyle = vineColor;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);

      for (let s = 1; s <= v.segs; s += 1) {
        const w = sampleWind(v.x, py, time + v.phase * 0.25, storm);
        const flex = s / v.segs;
        px += w.x * 13 * flex;
        py += segLen;
        ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Glowing bioluminescent vine tip bulb.
      if (v.bulbs) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 2.1 + v.phase);
        const r = (2.8 + pulse * 1.4) * Math.min(1.2, worldScale);
        ctx.fillStyle = hexToRgba(script.biolumAccent, 0.65 * pulse + 0.25);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        if (emissiveCtx) {
          emissiveCtx.fillStyle = hexToRgba(script.biolumAccent, 0.48 * pulse + 0.12);
          emissiveCtx.beginPath();
          emissiveCtx.arc(px, py, r * 2.2, 0, Math.PI * 2);
          emissiveCtx.fill();
        }
      }
    }
    ctx.restore();
  }

  private blendDarker(aHex: string, bHex: string, t: number): string {
    const parse = (hex: string) => {
      const h = hex.replace('#', '');
      const n = Number.parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const [r1, g1, b1] = parse(aHex);
    const [r2, g2, b2] = parse(bHex);
    const mix = (x: number, y: number) => Math.max(0, Math.min(255, Math.round(x + (y - x) * t)));
    return `#${mix(r1, r2).toString(16).padStart(2, '0')}${mix(g1, g2).toString(16).padStart(2, '0')}${mix(b1, b2).toString(16).padStart(2, '0')}`;
  }
}
