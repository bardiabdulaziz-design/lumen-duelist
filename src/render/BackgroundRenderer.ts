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

interface CloudDef {
  x: number; // normalized [0, 1.3]
  y: number; // normalized [0.12, 0.45]
  scale: number;
  speed: number;
  seed: number;
}

interface PeakDef {
  x: number; // normalized [0, 1.25]
  width: number; // fraction of screen width
  height: number; // fraction of screen height
  snowFrac: number;
  shade: number; // 0..1 depth tint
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
  private readonly clouds: CloudDef[];
  private readonly highwayPeaks: PeakDef[];
  private readonly icePeaks: PeakDef[];

  constructor() {
    const rng = mulberry32(0x2c4e19);

    this.stars = [];
    for (let i = 0; i < 92; i += 1) {
      this.stars.push({
        x: rng(),
        y: rng() * 0.72,
        r: 0.8 + rng() * 2.0,
        phase: rng() * Math.PI * 2,
        speed: 0.9 + rng() * 2.4,
        cross: rng() > 0.82,
      });
    }

    this.clouds = [
      { x: 0.1, y: 0.17, scale: 1.05, speed: 9, seed: 1 },
      { x: 0.36, y: 0.13, scale: 0.78, speed: 6, seed: 2 },
      { x: 0.63, y: 0.2, scale: 1.2, speed: 11, seed: 3 },
      { x: 0.88, y: 0.14, scale: 0.9, speed: 7, seed: 4 },
      { x: 1.12, y: 0.26, scale: 0.82, speed: 10, seed: 5 },
    ];

    this.highwayPeaks = [
      { x: 0.04, width: 0.32, height: 0.56, snowFrac: 0.36, shade: 0.15 },
      { x: 0.24, width: 0.38, height: 0.72, snowFrac: 0.4, shade: 0.0 },
      { x: 0.49, width: 0.3, height: 0.52, snowFrac: 0.35, shade: 0.22 },
      { x: 0.72, width: 0.4, height: 0.75, snowFrac: 0.42, shade: 0.05 },
      { x: 0.95, width: 0.34, height: 0.62, snowFrac: 0.38, shade: 0.18 },
    ];

    this.icePeaks = [
      { x: 0.06, width: 0.34, height: 0.5, snowFrac: 0.44, shade: 0.1 },
      { x: 0.32, width: 0.42, height: 0.62, snowFrac: 0.48, shade: 0.0 },
      { x: 0.66, width: 0.36, height: 0.54, snowFrac: 0.45, shade: 0.16 },
      { x: 0.92, width: 0.38, height: 0.58, snowFrac: 0.46, shade: 0.06 },
    ];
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
    const reduced = state.settings.reducedMotion;
    const camOffsetX = camera.x - (state.map?.worldWidth ?? 1600) * 0.5;
    const camOffsetY = camera.y - (state.map?.worldHeight ?? 900) * 0.5;

    // Smooth cross-fade weight from bright Supreme Duelist daytime (0) -> dramatic Domain sky (1).
    let domainBlend = 0;
    if (state.activeDomain) {
      const e = Math.max(0, Math.min(1, state.activeDomain.expandProgress));
      const ease = 1 - (1 - e) ** 3;
      const fadeOut =
        state.activeDomain.timeRemaining < 1.1
          ? Math.max(0, state.activeDomain.timeRemaining / 1.1)
          : 1;
      domainBlend = Math.max(0, Math.min(1, ease * fadeOut));
    }

    // ---------------------------------------------------------
    // L0: Clean bright vertical sky gradient (lerps into Domain sky automatically!)
    // ---------------------------------------------------------
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, script.skyTop);
    skyGrad.addColorStop(0.76, script.skyHorizon);
    skyGrad.addColorStop(1, script.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // ---------------------------------------------------------
    // Normal Daytime Play: Bright, Crisp Supreme Duelist Scenery
    // ---------------------------------------------------------
    if (domainBlend < 0.99) {
      ctx.save();
      ctx.globalAlpha = 1 - domainBlend;

      switch (mapId) {
        case 'nibel_canopy':
          this.drawFactoryBackdrop(ctx, width, height, camOffsetX, camOffsetY, time, reduced);
          break;
        case 'skybridge_caravan':
          this.drawClouds(ctx, width, height, camOffsetX, time, reduced, '#ffffff', '#e4f0ff', 0.88);
          this.drawMountainPeaks(
            ctx,
            this.highwayPeaks,
            width,
            height,
            camOffsetX * 0.08,
            camOffsetY * 0.04,
            '#dcebff',
            '#b8d4fa',
            '#ffffff',
            0.95,
          );
          this.drawHorizonBand(ctx, width, height, '#6ec81e', '#5c3318', 0.075);
          break;
        case 'frostpeak_crossing':
          this.drawClouds(ctx, width, height, camOffsetX, time, reduced, '#ffffff', '#ddeeff', 0.82);
          this.drawMountainPeaks(
            ctx,
            this.icePeaks,
            width,
            height,
            camOffsetX * 0.07,
            camOffsetY * 0.03,
            '#b9d1f2',
            '#96b5e3',
            '#ffffff',
            0.92,
          );
          break;
        case 'moonlit_lagoon':
        case 'astral_sanctuary':
          this.drawClouds(ctx, width, height, camOffsetX, time, reduced, '#ffffff', '#dce8ff', 0.72);
          this.drawGentleHills(ctx, width, height, camOffsetX * 0.06, script.farSilhouette, 0.28);
          break;
        case 'kuros_caldera':
          this.drawClouds(ctx, width, height, camOffsetX, time, reduced, '#ffd080', '#f08646', 0.78);
          this.drawVolcanoSilhouettes(ctx, width, height, camOffsetX * 0.07, script.farSilhouette, script.midFoliage);
          break;
      }

      ctx.restore();
    }

    // ---------------------------------------------------------
    // Domain Expansion Mode: Explosive JJK Cosmic Sky & Rays
    // ---------------------------------------------------------
    if (domainBlend > 0.01) {
      ctx.save();
      ctx.globalAlpha = domainBlend;

      const rayHex = script.rayColor ?? script.rimLight;
      const hazeHex = script.hazeColor ?? script.skyHorizon;

      const centerGlow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        width * 0.03,
        width * 0.5,
        height * 0.45,
        Math.max(width, height) * 0.72,
      );
      centerGlow.addColorStop(0, hexToRgba(hazeHex, 0.55));
      centerGlow.addColorStop(0.5, hexToRgba(script.skyHorizon, 0.24));
      centerGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, width, height);

      this.drawAurora(ctx, emissiveCtx, width, height, script, time, reduced, domainBlend);
      this.drawStars(ctx, emissiveCtx, width, height, camOffsetX, camOffsetY, time, reduced, rayHex, domainBlend);
      this.drawDomainRays(
        ctx,
        emissiveCtx,
        width,
        height,
        rayHex,
        script.biolumAccent,
        time,
        reduced,
        domainBlend,
      );

      ctx.restore();
    }
  }

  public renderForeground(
    ctx: CanvasRenderingContext2D,
    script: ColorScript,
    width: number,
    height: number,
    camera: CameraState,
    time: number,
    stormMultiplier = 1,
    activeDomain = false,
  ): void {
    // Keep normal daytime Supreme Duelist arenas completely clean and uncluttered!
    if (!activeDomain) return;

    const camShiftX = (camera.x - 800) * 0.16;
    const silhouette = this.blendHex(script.terrainCore, '#05040d', 0.78);
    const rim = hexToRgba(script.biolumAccent, 0.35);
    const pulse = 0.75 + 0.25 * Math.sin(time * 3.2);
    const wShift = sampleWind(120, 820, time, stormMultiplier).x * 4;

    ctx.save();
    ctx.fillStyle = silhouette;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;

    // Dramatic bottom corner speed-frame spikes for JJK Domain contrast.
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.76);
    ctx.quadraticCurveTo(width * 0.08 - camShiftX * 0.1 + wShift, height * 0.88, width * 0.18, height);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(width, height);
    ctx.lineTo(width, height * 0.76);
    ctx.quadraticCurveTo(width * 0.92 - camShiftX * 0.1 - wShift, height * 0.88, width * 0.82, height);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle energy crack arcs along top corners.
    ctx.strokeStyle = hexToRgba(script.rimLight, 0.28 * pulse);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.14);
    ctx.lineTo(width * 0.08, height * 0.06);
    ctx.lineTo(width * 0.15, 0);
    ctx.moveTo(width, height * 0.14);
    ctx.lineTo(width * 0.92, height * 0.06);
    ctx.lineTo(width * 0.85, 0);
    ctx.stroke();
    ctx.restore();
  }

  private drawFactoryBackdrop(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camOffsetX: number,
    camOffsetY: number,
    time: number,
    reduced: boolean,
  ): void {
    // Clean, minimal emerald factory atmosphere matching Supreme Duelist Acid Factory:
    // soft subtle vertical columns + faint diagonal light mist bands, never cluttered or dark!
    ctx.save();

    const mistDrift = reduced ? 0 : Math.sin(time * 0.4) * 18;
    const hazeGrad = ctx.createLinearGradient(0, height * 0.45, 0, height);
    hazeGrad.addColorStop(0, 'rgba(38, 224, 128, 0)');
    hazeGrad.addColorStop(0.65, 'rgba(38, 224, 128, 0.14)');
    hazeGrad.addColorStop(1, 'rgba(88, 255, 110, 0.22)');
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, height * 0.45, width, height * 0.55);

    // Distant soft factory girders (very low contrast so characters & T-pillar pop hard).
    const pillarPositions = [-0.08, 0.18, 0.44, 0.72, 0.96, 1.18];
    const shiftX = -camOffsetX * 0.08;
    const shiftY = -camOffsetY * 0.04;
    ctx.fillStyle = 'rgba(6, 108, 66, 0.24)';
    for (let i = 0; i < pillarPositions.length; i += 1) {
      const px = pillarPositions[i] * width + shiftX;
      const pw = (i % 2 === 0 ? 48 : 32) * (width / 1280);
      ctx.fillRect(px - pw * 0.5, 0, pw, height);
      // Crossbar flange.
      const barY = height * (0.28 + (i % 3) * 0.14) + shiftY;
      ctx.fillRect(px - pw * 1.4, barY, pw * 2.8, 12);
    }

    // Subtle soft diagonal factory light beams.
    ctx.fillStyle = 'rgba(186, 255, 207, 0.065)';
    for (let i = 0; i < 3; i += 1) {
      const bx = width * (0.16 + i * 0.3) + mistDrift;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + width * 0.08, 0);
      ctx.lineTo(bx + width * 0.2, height);
      ctx.lineTo(bx + width * 0.07, height);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawClouds(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camOffsetX: number,
    time: number,
    reduced: boolean,
    topColor: string,
    bottomColor: string,
    alpha: number,
  ): void {
    const span = width + 360;
    ctx.save();
    ctx.globalAlpha *= alpha;

    for (let i = 0; i < this.clouds.length; i += 1) {
      const c = this.clouds[i];
      const drift = reduced ? 0 : time * c.speed;
      const cx = (((c.x * span + drift - camOffsetX * 0.05) % span) + span) % span - 180;
      const cy = c.y * height;
      const s = c.scale * Math.min(1.25, width / 1100);
      const cw = 136 * s;
      const ch = 36 * s;

      // Subtle flat underside tint.
      ctx.fillStyle = bottomColor;
      ctx.beginPath();
      ctx.roundRect(cx - cw * 0.5, cy - ch * 0.35, cw, ch * 0.85, ch * 0.42);
      ctx.fill();

      // Puffy flat-bottom cartoon cloud domes.
      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.moveTo(cx - cw * 0.44, cy + ch * 0.38);
      ctx.arc(cx - cw * 0.26, cy + ch * 0.05, 22 * s, Math.PI * 0.85, Math.PI * 1.9, false);
      ctx.arc(cx, cy - ch * 0.25, 31 * s, Math.PI * 1.05, Math.PI * 1.95, false);
      ctx.arc(cx + cw * 0.27, cy + ch * 0.06, 20 * s, Math.PI * 1.15, Math.PI * 0.15, false);
      ctx.lineTo(cx + cw * 0.44, cy + ch * 0.38);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawMountainPeaks(
    ctx: CanvasRenderingContext2D,
    peaks: PeakDef[],
    width: number,
    height: number,
    shiftX: number,
    shiftY: number,
    baseLight: string,
    baseShade: string,
    snowColor: string,
    alpha: number,
  ): void {
    ctx.save();
    ctx.globalAlpha *= alpha;

    for (let i = 0; i < peaks.length; i += 1) {
      const p = peaks[i];
      const peakX = p.x * width - shiftX;
      const baseY = height * 0.96 - shiftY;
      const pw = p.width * width;
      const ph = p.height * height;
      const peakY = baseY - ph;
      const leftX = peakX - pw * 0.5;
      const rightX = peakX + pw * 0.5;

      // Mountain slope body (lit left side, shaded right side).
      ctx.fillStyle = this.blendHex(baseLight, baseShade, p.shade);
      ctx.beginPath();
      ctx.moveTo(leftX, baseY + 20);
      ctx.lineTo(peakX, peakY);
      ctx.lineTo(rightX, baseY + 20);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = hexToRgba(baseShade, 0.36);
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(rightX, baseY + 20);
      ctx.lineTo(peakX + pw * 0.04, baseY + 20);
      ctx.closePath();
      ctx.fill();

      // Crisp jagged white cartoon snow cap!
      const sf = p.snowFrac;
      const snowY = peakY + ph * sf;
      const slx = peakX - pw * 0.5 * sf;
      const srx = peakX + pw * 0.5 * sf;

      ctx.fillStyle = snowColor;
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(srx, snowY);
      ctx.lineTo(peakX + (srx - peakX) * 0.52, snowY + ph * 0.05);
      ctx.lineTo(peakX + (srx - peakX) * 0.16, snowY - ph * 0.03);
      ctx.lineTo(peakX - (peakX - slx) * 0.18, snowY + ph * 0.06);
      ctx.lineTo(peakX - (peakX - slx) * 0.56, snowY - ph * 0.02);
      ctx.lineTo(slx, snowY + ph * 0.02);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawHorizonBand(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    grassTop: string,
    dirtColor: string,
    bandFrac: number,
  ): void {
    const bandY = height * (1 - bandFrac);
    const grassH = Math.max(16, height * 0.026);
    ctx.save();
    ctx.fillStyle = dirtColor;
    ctx.fillRect(0, bandY + grassH - 2, width, height * bandFrac);

    ctx.fillStyle = grassTop;
    ctx.fillRect(0, bandY, width, grassH);
    ctx.fillStyle = '#96e83a';
    ctx.fillRect(0, bandY, width, Math.max(4, grassH * 0.3));

    ctx.strokeStyle = '#1a120b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, bandY);
    ctx.lineTo(width, bandY);
    ctx.moveTo(0, bandY + grassH);
    ctx.lineTo(width, bandY + grassH);
    ctx.stroke();
    ctx.restore();
  }

  private drawGentleHills(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    shiftX: number,
    color: string,
    alpha: number,
  ): void {
    ctx.save();
    ctx.fillStyle = hexToRgba(color, alpha);
    ctx.beginPath();
    ctx.moveTo(-200, height);
    const segs = 24;
    for (let i = 0; i <= segs; i += 1) {
      const u = i / segs;
      const x = -200 + u * (width + 400) - shiftX;
      const y = height * 0.77 + Math.sin(u * Math.PI * 3.2 + 0.5) * height * 0.045;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width + 200, height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawVolcanoSilhouettes(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    shiftX: number,
    farColor: string,
    nearColor: string,
  ): void {
    ctx.save();
    const cones = [
      { cx: 0.16, bw: 0.34, tw: 0.075, h: 0.44, col: farColor },
      { cx: 0.54, bw: 0.44, tw: 0.11, h: 0.54, col: farColor },
      { cx: 0.88, bw: 0.36, tw: 0.08, h: 0.42, col: nearColor },
    ];
    const baseY = height * 0.94;
    for (const v of cones) {
      const cx = v.cx * width - shiftX;
      const topY = baseY - v.h * height;
      const bw = v.bw * width * 0.5;
      const tw = v.tw * width * 0.5;
      ctx.fillStyle = v.col;
      ctx.beginPath();
      ctx.moveTo(cx - bw, baseY + 20);
      ctx.lineTo(cx - tw, topY);
      ctx.lineTo(cx + tw, topY);
      ctx.lineTo(cx + bw, baseY + 20);
      ctx.closePath();
      ctx.fill();

      // Subtle warm glowing crater rim.
      const g = ctx.createRadialGradient(cx, topY, 2, cx, topY, tw * 2.1);
      g.addColorStop(0, 'rgba(255, 208, 74, 0.34)');
      g.addColorStop(1, 'rgba(255, 92, 24, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, topY, tw * 2.1, tw * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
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
    const t = reduced ? 0.5 : time * 0.32;
    const drawRibbon = (target: CanvasRenderingContext2D, alphaScale: number) => {
      target.save();
      target.globalCompositeOperation = 'lighter';
      for (let band = 0; band < 2; band += 1) {
        const baseY = height * (0.18 + band * 0.11);
        const color = band === 0 ? script.biolumAccent : script.rimLight;
        const grad = target.createLinearGradient(0, baseY - 60, 0, baseY + 120);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.45, hexToRgba(color, 0.16 * strength * alphaScale));
        grad.addColorStop(0.75, hexToRgba(script.hazeColor ?? color, 0.08 * strength * alphaScale));
        grad.addColorStop(1, 'rgba(0,0,0,0)');

        target.fillStyle = grad;
        target.beginPath();
        const segs = 20;
        for (let i = 0; i <= segs; i += 1) {
          const u = i / segs;
          const x = u * width;
          const y =
            baseY +
            Math.sin(u * 4.5 + t + band * 2.1) * 34 +
            Math.cos(u * 8.2 - t * 0.7 + band) * 14;
          if (i === 0) target.moveTo(x, y);
          else target.lineTo(x, y);
        }
        for (let i = segs; i >= 0; i -= 1) {
          const u = i / segs;
          const x = u * width;
          const y =
            baseY +
            90 +
            Math.sin(u * 4.5 + t + band * 2.1 + 0.6) * 28 +
            Math.cos(u * 6.5 - t * 0.5) * 16;
          target.lineTo(x, y);
        }
        target.closePath();
        target.fill();
      }
      target.restore();
    };

    drawRibbon(ctx, 1);
    if (emissiveCtx) drawRibbon(emissiveCtx, 0.55);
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
    alphaMul: number,
  ): void {
    const pxShift = -camOffsetX * 0.04;
    const pyShift = -camOffsetY * 0.03;

    for (let i = 0; i < this.stars.length; i += 1) {
      const s = this.stars[i];
      const x = ((s.x * width + pxShift) % width + width) % width;
      const y = s.y * height + pyShift * 0.6;
      const twinkle = reduced ? 0.8 : 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      const a = twinkle * 0.9 * alphaMul;

      ctx.fillStyle = hexToRgba(rayHex, a);
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.cross && twinkle > 0.6) {
        const len = s.r * 3.8;
        ctx.strokeStyle = hexToRgba('#ffffff', a * 0.65);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - len, y);
        ctx.lineTo(x + len, y);
        ctx.moveTo(x, y - len);
        ctx.lineTo(x, y + len);
        ctx.stroke();
        if (emissiveCtx) {
          emissiveCtx.fillStyle = hexToRgba(rayHex, a * 0.72);
          emissiveCtx.beginPath();
          emissiveCtx.arc(x, y, s.r * 2.4, 0, Math.PI * 2);
          emissiveCtx.fill();
        }
      }
    }
  }

  private drawDomainRays(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    width: number,
    height: number,
    rayHex: string,
    accentHex: string,
    time: number,
    reduced: boolean,
    alphaMul: number,
  ): void {
    const cx = width * 0.5;
    const cy = height * 0.46;
    const radius = Math.hypot(width, height) * 0.72;
    const rayCount = 12;
    const spin = reduced ? 0 : time * 0.14;

    const drawBurst = (target: CanvasRenderingContext2D, scale: number) => {
      target.save();
      target.globalCompositeOperation = 'lighter';
      target.translate(cx, cy);
      target.rotate(spin);

      for (let i = 0; i < rayCount; i += 1) {
        const a0 = (i / rayCount) * Math.PI * 2;
        const spread = 0.08 + (i % 2) * 0.05;
        const col = i % 2 === 0 ? rayHex : accentHex;
        const g = target.createRadialGradient(0, 0, radius * 0.08, 0, 0, radius);
        g.addColorStop(0, hexToRgba(col, 0.22 * alphaMul * scale));
        g.addColorStop(0.55, hexToRgba(col, 0.08 * alphaMul * scale));
        g.addColorStop(1, 'rgba(0,0,0,0)');

        target.fillStyle = g;
        target.beginPath();
        target.moveTo(0, 0);
        target.arc(0, 0, radius, a0 - spread * 0.5, a0 + spread * 0.5);
        target.closePath();
        target.fill();
      }

      target.restore();
    };

    drawBurst(ctx, 1);
    if (emissiveCtx) drawBurst(emissiveCtx, 0.52);
  }

  private blendHex(aHex: string, bHex: string, t: number): string {
    const parse = (hex: string) => {
      const h = hex.replace('#', '');
      const n = Number.parseInt(
        h.length === 3
          ? h
              .split('')
              .map((c) => c + c)
              .join('')
          : h,
        16,
      );
      if (Number.isNaN(n)) return [90, 120, 180];
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const [r1, g1, b1] = parse(aHex);
    const [r2, g2, b2] = parse(bHex);
    const mix = (x: number, y: number) =>
      Math.max(0, Math.min(255, Math.round(x + (y - x) * t)));
    return `#${mix(r1, r2).toString(16).padStart(2, '0')}${mix(g1, g2).toString(16).padStart(2, '0')}${mix(b1, b2).toString(16).padStart(2, '0')}`;
  }
}
