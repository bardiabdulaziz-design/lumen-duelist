import type { ColorScript, DynamicProp, GameState, HazardZone, MapId, Platform } from '../types';
import { hexToRgba } from './colorScripts';

const DARK_OUTLINE = '#1a120b';
const STEEL_OUTLINE = '#141d26';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const TRUCK_PALETTES = [
  { cab: '#f5c524', cabShade: '#cf9e0c', trailer: '#b83c2a', trailerShade: '#8c281a', trailerHi: '#d45846' }, // yellow cab / red container
  { cab: '#d93a2b', cabShade: '#ab2418', trailer: '#4d5661', trailerShade: '#353c45', trailerHi: '#6b7685' }, // red cab / slate container
  { cab: '#3b7ddd', cabShade: '#265eb3', trailer: '#2a5fa8', trailerShade: '#1b437a', trailerHi: '#4a80cc' }, // blue cab / cobalt container
  { cab: '#34b84b', cabShade: '#208f34', trailer: '#e09b28', trailerShade: '#b57614', trailerHi: '#f2b850' }, // green cab / amber container
  { cab: '#d93a2b', cabShade: '#ab2418', trailer: '#2a8578', trailerShade: '#1b5c53', trailerHi: '#44a899' }, // red cab / teal container
];

export class TerrainRenderer {
  public renderTerrain(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    state: GameState,
    script: ColorScript,
    time: number,
  ): void {
    const mapId: MapId = state.currentMapId;
    const isDomain = state.activeDomain !== null;

    // 1. Metallic octagon chain-cage spokes & hub (drawn behind wheel segments).
    this.drawWheelAssembly(ctx, emissiveCtx, state, script, isDomain);

    // 2. Environmental thermal updraft ribbons.
    for (let i = 0; i < state.props.length; i += 1) {
      const prop = state.props[i];
      if (!prop.active) continue;
      if (prop.kind === 'updraft') {
        this.drawUpdraft(ctx, emissiveCtx, prop, script, time, isDomain);
      }
    }

    // 3. Platforms (solid, oneway, ice, crumble, raft, barge, wheel_segment, construct).
    for (let i = 0; i < state.platforms.length; i += 1) {
      const plat = state.platforms[i];
      if (!plat.active) {
        if (plat.kind === 'crumble' && plat.respawnTimer > 0) {
          this.drawCrumbleGhost(ctx, plat);
        }
        continue;
      }
      this.drawPlatform(ctx, emissiveCtx, plat, mapId, script, time, isDomain);
    }

    // 4. Hazard fluid planes (acid / water / lava / subtle void fade).
    for (let i = 0; i < state.hazards.length; i += 1) {
      this.drawHazard(ctx, emissiveCtx, state.hazards[i], script, time, isDomain);
    }
  }

  private drawWheelAssembly(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    state: GameState,
    script: ColorScript,
    isDomain: boolean,
  ): void {
    const hub = state.props.find((p) => p.active && p.kind === 'wheel_hub');
    const segments = state.platforms.filter((p) => p.active && p.kind === 'wheel_segment');
    if (!hub && segments.length === 0) return;

    const cx = hub ? hub.x : segments[0].wheelCenterX;
    const cy = hub ? hub.y : segments[0].wheelCenterY;
    const hubR = hub ? Math.max(24, Math.min(34, hub.radius || 30)) : 28;
    const glowHex = script.biolumAccent;

    ctx.save();

    // Chunky riveted grey steel spokes/chains connecting hub to octagon corners.
    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      const sx = seg.x + seg.w * 0.5;
      const sy = seg.y + seg.h * 0.5;

      ctx.strokeStyle = STEEL_OUTLINE;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      ctx.strokeStyle = '#6c7c90';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      // Subtle dashed inner chain ticks along spoke.
      ctx.strokeStyle = '#394654';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.setLineDash([]);

      if (emissiveCtx && isDomain) {
        emissiveCtx.strokeStyle = hexToRgba(glowHex, 0.35);
        emissiveCtx.lineWidth = 5;
        emissiveCtx.beginPath();
        emissiveCtx.moveTo(cx, cy);
        emissiveCtx.lineTo(sx, sy);
        emissiveCtx.stroke();
      }
    }

    // Riveted steel octagon center hub.
    ctx.fillStyle = '#7f8fa3';
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner dark cap + rivets.
    ctx.fillStyle = '#394654';
    ctx.beginPath();
    ctx.arc(cx, cy, hubR * 0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9db0c4';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    for (let r = 0; r < 6; r += 1) {
      const a = (r / 6) * Math.PI * 2;
      const rx = cx + Math.cos(a) * (hubR * 0.78);
      const ry = cy + Math.sin(a) * (hubR * 0.78);
      ctx.fillStyle = '#394654';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawUpdraft(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    prop: DynamicProp,
    script: ColorScript,
    time: number,
    isDomain: boolean,
  ): void {
    const cx = prop.x;
    const leftX = cx - prop.w * 0.5;
    const topY = prop.y - prop.h * 0.5;
    const baseY = prop.y + prop.h * 0.5;
    const h = prop.h;
    const col = prop.glowColor ?? script.biolumAccent;

    ctx.save();
    const cg = ctx.createLinearGradient(0, baseY, 0, topY);
    cg.addColorStop(0, hexToRgba(col, 0.28));
    cg.addColorStop(0.6, hexToRgba('#ffffff', 0.12));
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(leftX, topY, prop.w, h);

    // Rising crisp white/gold thermal wind ribbons.
    const ribbons = 4;
    for (let i = 0; i < ribbons; i += 1) {
      const offsetFrac = (time * 1.15 + i * 0.27 + (prop.phase ?? 0)) % 1;
      const ry = baseY - offsetFrac * h;
      const rxBase = cx + Math.sin(time * 2.1 + i * 1.9) * (prop.w * 0.28);
      const len = 56 + (i % 2) * 24;
      const alpha = Math.sin(offsetFrac * Math.PI) * 0.85;

      ctx.strokeStyle = hexToRgba(i % 2 === 0 ? '#fff6c2' : col, alpha);
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rxBase, ry);
      ctx.bezierCurveTo(
        rxBase - 14,
        ry - len * 0.35,
        rxBase + 14,
        ry - len * 0.7,
        rxBase,
        ry - len,
      );
      ctx.stroke();

      if (emissiveCtx && isDomain) {
        emissiveCtx.strokeStyle = hexToRgba(col, alpha * 0.55);
        emissiveCtx.lineWidth = 4;
        emissiveCtx.beginPath();
        emissiveCtx.moveTo(rxBase, ry);
        emissiveCtx.bezierCurveTo(
          rxBase - 14,
          ry - len * 0.35,
          rxBase + 14,
          ry - len * 0.7,
          rxBase,
          ry - len,
        );
        emissiveCtx.stroke();
      }
    }
    ctx.restore();
  }

  private drawPlatform(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    plat: Platform,
    mapId: MapId,
    script: ColorScript,
    time: number,
    isDomain: boolean,
  ): void {
    const seed = hashString(plat.id);
    switch (plat.kind) {
      case 'ice':
        // Large ice cliffs on Frostpeak Crossing are warm brown zigzag dirt cliffs topped with crisp snow caps!
        if (mapId === 'frostpeak_crossing' && plat.h >= 80) {
          this.drawSnowDirtCliff(ctx, plat, seed);
        } else {
          this.drawIceSlab(ctx, plat, time, seed);
        }
        break;
      case 'crumble':
        this.drawIceSlab(ctx, plat, time, seed);
        break;
      case 'raft':
        this.drawWoodenCrate(ctx, plat);
        break;
      case 'barge':
        this.drawSemiTruck(ctx, plat, time, seed);
        break;
      case 'wheel_segment':
        this.drawWheelSegment(ctx, emissiveCtx, plat, script, isDomain);
        break;
      case 'construct':
        this.drawConstructPlatform(ctx, emissiveCtx, plat, time);
        break;
      case 'oneway':
        if (mapId === 'nibel_canopy') {
          this.drawSteelGirder(ctx, plat);
        } else if (mapId === 'frostpeak_crossing') {
          this.drawSnowLedge(ctx, plat, seed);
        } else if (mapId === 'kuros_caldera') {
          this.drawObsidianLedge(ctx, plat);
        } else {
          this.drawGrassLedge(ctx, plat, seed);
        }
        break;
      default:
        if (mapId === 'nibel_canopy') {
          this.drawSteelPillar(ctx, plat);
        } else if (mapId === 'frostpeak_crossing') {
          this.drawSnowDirtCliff(ctx, plat, seed);
        } else if (mapId === 'kuros_caldera') {
          this.drawObsidianCliff(ctx, plat, seed);
        } else {
          this.drawGrassDirtCliff(ctx, plat, seed);
        }
        break;
    }
  }

  // ---------------------------------------------------------
  // Acid Factory: Crisp Steel/Slate T-Pillars & Girders
  // ---------------------------------------------------------
  private drawSteelPillar(ctx: CanvasRenderingContext2D, plat: Platform): void {
    const { x, y, w, h } = plat;
    const isTallColumn = h > w * 1.4;

    ctx.save();
    const bodyGrad = isTallColumn
      ? ctx.createLinearGradient(x, 0, x + w, 0)
      : ctx.createLinearGradient(0, y, 0, y + h);
    bodyGrad.addColorStop(0, '#5b728c');
    bodyGrad.addColorStop(0.28, '#3c4e63');
    bodyGrad.addColorStop(0.75, '#344457');
    bodyGrad.addColorStop(1, '#263445');

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();

    // Recessed structural steel panel seam.
    if (w > 120 && h > 60) {
      ctx.fillStyle = 'rgba(20, 29, 38, 0.24)';
      ctx.fillRect(x + 14, y + 18, w - 28, h - 32);
      ctx.strokeStyle = 'rgba(130, 158, 190, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 14, y + 18, w - 28, h - 32);
    }

    // Crisp beveled top highlight lip.
    ctx.fillStyle = '#6d85a1';
    ctx.fillRect(x + 2, y + 2, w - 4, Math.min(8, h * 0.22));

    // Metallic rivets along corners & top flange.
    this.drawRivets(ctx, x, y, w, h, isTallColumn ? 2 : 3);

    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.stroke();
    ctx.restore();
  }

  private drawSteelGirder(ctx: CanvasRenderingContext2D, plat: Platform): void {
    const { x, y, w, h } = plat;
    const thick = Math.max(18, Math.min(30, h));

    ctx.save();
    // Main dark-slate I-beam girder body.
    const g = ctx.createLinearGradient(0, y, 0, y + thick);
    g.addColorStop(0, '#627994');
    g.addColorStop(0.28, '#3c4e63');
    g.addColorStop(0.8, '#283647');
    g.addColorStop(1, '#1d2836');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, w, thick, 4);
    ctx.fill();

    // Recessed center web channel.
    if (thick >= 18) {
      ctx.fillStyle = 'rgba(16, 23, 32, 0.42)';
      ctx.fillRect(x + 10, y + 6, w - 20, thick - 12);
    }

    // Rivets at ends and midpoint.
    ctx.fillStyle = '#8aa1ba';
    for (const rx of [x + 12, x + w * 0.5, x + w - 12]) {
      ctx.beginPath();
      ctx.arc(rx, y + thick * 0.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thick crisp outline.
    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, thick, 4);
    ctx.stroke();
    ctx.restore();
  }

  private drawRivets(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    cols: number,
  ): void {
    ctx.fillStyle = '#202b38';
    const inset = 12;
    const stepX = cols > 1 ? (w - inset * 2) / (cols - 1) : 0;
    for (let i = 0; i < cols; i += 1) {
      const rx = x + inset + i * stepX;
      ctx.beginPath();
      ctx.arc(rx, y + 14, 3, 0, Math.PI * 2);
      ctx.fill();
      if (h > 80) {
        ctx.beginPath();
        ctx.arc(rx, y + Math.min(h - 14, 56), 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ---------------------------------------------------------
  // Warm Cartoon Brown Zigzag Dirt Cliffs + Bright Green Grass Turf
  // ---------------------------------------------------------
  private drawGrassDirtCliff(ctx: CanvasRenderingContext2D, plat: Platform, _seed: number): void {
    const { x, y, w, h } = plat;
    const capH = Math.min(26, Math.max(18, h * 0.36));

    ctx.save();
    // Dirt base clipped inside rounded rect.
    ctx.beginPath();
    ctx.roundRect(x, y + 4, w, h - 4, 4);
    ctx.fillStyle = '#613417';
    ctx.fill();

    ctx.save();
    ctx.clip();
    this.drawDirtZigzags(ctx, x, y + capH * 0.65, w, h, '#4a250e');
    ctx.restore();

    // Crisp black outline around dirt block.
    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(x, y + 4, w, h - 4, 4);
    ctx.stroke();

    // Chunky wavy bright green grass turf cap overhanging slightly!
    this.drawWavyGrassCap(ctx, x - 3, y, w + 6, capH);
    ctx.restore();
  }

  private drawGrassLedge(ctx: CanvasRenderingContext2D, plat: Platform, _seed: number): void {
    const { x, y, w, h } = plat;
    const thick = Math.max(18, Math.min(26, h));
    const capH = thick * 0.56;

    ctx.save();
    ctx.fillStyle = '#613417';
    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(x, y + 3, w, thick - 3, 5);
    ctx.fill();
    ctx.stroke();

    this.drawWavyGrassCap(ctx, x - 2, y, w + 4, capH);
    ctx.restore();
  }

  private drawWavyGrassCap(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    capH: number,
  ): void {
    const waveStep = 24;
    const count = Math.max(3, Math.round(w / waveStep));
    const segW = w / count;

    ctx.beginPath();
    ctx.moveTo(x, y + 4);
    ctx.quadraticCurveTo(x, y, x + 5, y);
    ctx.lineTo(x + w - 5, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + 4);
    ctx.lineTo(x + w, y + capH * 0.78);
    for (let i = count; i >= 1; i -= 1) {
      const rx = x + i * segW;
      const lx = x + (i - 1) * segW;
      const dip = i % 2 === 0 ? capH * 1.18 : capH * 0.74;
      ctx.quadraticCurveTo((rx + lx) * 0.5, y + dip, lx, y + capH * 0.78);
    }
    ctx.closePath();

    ctx.fillStyle = '#6ec81e';
    ctx.fill();

    // Bright sunny top bevel highlight stripe.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#96e83a';
    ctx.fillRect(x, y, w, Math.max(5, capH * 0.34));
    ctx.restore();

    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  private drawDirtZigzags(
    ctx: CanvasRenderingContext2D,
    x: number,
    startY: number,
    w: number,
    h: number,
    stripeColor: string,
  ): void {
    ctx.fillStyle = stripeColor;
    const bandSpacing = 44;
    const bandThick = 15;
    const toothW = 36;
    const toothH = 18;

    for (let rowY = startY + 14; rowY < startY + h + 30; rowY += bandSpacing) {
      ctx.beginPath();
      let step = 0;
      for (let rx = x - toothW; rx <= x + w + toothW; rx += toothW) {
        const yOff = step % 2 === 0 ? 0 : toothH;
        if (step === 0) ctx.moveTo(rx, rowY + yOff);
        else ctx.lineTo(rx, rowY + yOff);
        step += 1;
      }
      step -= 1;
      for (let rx = x - toothW + step * toothW; rx >= x - toothW; rx -= toothW) {
        const yOff = step % 2 === 0 ? 0 : toothH;
        ctx.lineTo(rx, rowY + yOff + bandThick);
        step -= 1;
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  // ---------------------------------------------------------
  // Winter Ice Bridge: Brown Zigzag Cliffs + Jagged Crisp White Snow Caps
  // ---------------------------------------------------------
  private drawSnowDirtCliff(ctx: CanvasRenderingContext2D, plat: Platform, _seed: number): void {
    const { x, y, w, h } = plat;
    const capH = Math.min(28, Math.max(20, h * 0.25));

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y + 4, w, h - 4, 3);
    ctx.fillStyle = '#75401b';
    ctx.fill();

    ctx.save();
    ctx.clip();
    this.drawDirtZigzags(ctx, x, y + capH * 0.7, w, h, '#5c3012');
    ctx.restore();

    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(x, y + 4, w, h - 4, 3);
    ctx.stroke();

    // Jagged crisp white snow/icicle cap!
    this.drawJaggedSnowCap(ctx, x - 3, y, w + 6, capH);
    ctx.restore();
  }

  private drawSnowLedge(ctx: CanvasRenderingContext2D, plat: Platform, _seed: number): void {
    const { x, y, w, h } = plat;
    const thick = Math.max(18, Math.min(26, h));
    const capH = thick * 0.58;

    ctx.save();
    ctx.fillStyle = '#75401b';
    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(x, y + 3, w, thick - 3, 4);
    ctx.fill();
    ctx.stroke();

    this.drawJaggedSnowCap(ctx, x - 2, y, w + 4, capH);
    ctx.restore();
  }

  private drawJaggedSnowCap(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    capH: number,
  ): void {
    const step = 18;
    const teeth = Math.max(4, Math.round(w / step));
    const tw = w / teeth;

    ctx.beginPath();
    ctx.moveTo(x, y + 3);
    ctx.lineTo(x + 4, y);
    ctx.lineTo(x + w - 4, y);
    ctx.lineTo(x + w, y + 3);
    ctx.lineTo(x + w, y + capH * 0.65);
    for (let i = teeth - 1; i >= 0; i -= 1) {
      const tipX = x + (i + 0.5) * tw;
      const baseX = x + i * tw;
      const depth = i % 2 === 0 ? capH * 1.24 : capH * 0.88;
      ctx.lineTo(tipX, y + depth);
      ctx.lineTo(baseX, y + capH * 0.6);
    }
    ctx.closePath();

    ctx.fillStyle = '#d9f4ff';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, capH * 0.7);
    ctx.restore();

    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  // ---------------------------------------------------------
  // Cartoon Volcano Caldera: Bold Obsidian Cliffs + Warm Orange Bevel
  // ---------------------------------------------------------
  private drawObsidianCliff(ctx: CanvasRenderingContext2D, plat: Platform, _seed: number): void {
    const { x, y, w, h } = plat;
    const capH = Math.min(20, Math.max(14, h * 0.25));

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y + 2, w, h - 2, 4);
    ctx.fillStyle = '#3d2829';
    ctx.fill();

    ctx.save();
    ctx.clip();
    this.drawDirtZigzags(ctx, x, y + capH, w, h, '#281819');
    ctx.restore();

    // Warm orange-gold top ledge bevel.
    ctx.fillStyle = '#ff9248';
    ctx.beginPath();
    ctx.roundRect(x - 1, y, w + 2, capH, 3);
    ctx.fill();
    ctx.fillStyle = '#ffd066';
    ctx.fillRect(x + 2, y + 1, w - 4, 4);

    ctx.strokeStyle = '#1a0d0e';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(x, y + 2, w, h - 2, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x - 1, y, w + 2, capH, 3);
    ctx.stroke();
    ctx.restore();
  }

  private drawObsidianLedge(ctx: CanvasRenderingContext2D, plat: Platform): void {
    const { x, y, w, h } = plat;
    const thick = Math.max(18, Math.min(26, h));

    ctx.save();
    ctx.fillStyle = '#3d2829';
    ctx.beginPath();
    ctx.roundRect(x, y + 3, w, thick - 3, 4);
    ctx.fill();

    ctx.fillStyle = '#ff9248';
    ctx.beginPath();
    ctx.roundRect(x, y, w, thick * 0.45, 3);
    ctx.fill();
    ctx.fillStyle = '#ffd066';
    ctx.fillRect(x + 3, y + 1, w - 6, 3.5);

    ctx.strokeStyle = '#1a0d0e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, thick, 4);
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------
  // Pale-Blue Glacial Crumble Slabs (Frostpeak Crossing)
  // ---------------------------------------------------------
  private drawIceSlab(
    ctx: CanvasRenderingContext2D,
    plat: Platform,
    time: number,
    seed: number,
  ): void {
    const shakeX = plat.cracked ? Math.sin(time * 62 + seed) * 2.5 : 0;
    const shakeY = plat.cracked ? Math.cos(time * 54 + seed) * 1.1 : 0;
    const x = plat.x + shakeX;
    const y = plat.y + shakeY;
    const { w, h } = plat;

    ctx.save();
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, '#f2fbff');
    grad.addColorStop(0.35, '#d9f6ff');
    grad.addColorStop(1, '#a5e8ff');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 3);
    ctx.fill();

    // Diagonal specular ice gleam stripes.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    for (let i = 0; i < 2; i += 1) {
      const fx = x + w * (0.2 + i * 0.44);
      ctx.beginPath();
      ctx.moveTo(fx, y);
      ctx.lineTo(fx + 14, y);
      ctx.lineTo(fx - 4, y + h);
      ctx.lineTo(fx - 14, y + h);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp zig-zag crack lines when crumbling!
    if (plat.cracked) {
      const midX = x + w * 0.5;
      ctx.strokeStyle = '#183a54';
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(midX - w * 0.16, y);
      ctx.lineTo(midX - 5, y + h * 0.45);
      ctx.lineTo(midX + 9, y + h * 0.65);
      ctx.lineTo(midX + w * 0.14, y + h);
      ctx.moveTo(midX - 5, y + h * 0.45);
      ctx.lineTo(midX - w * 0.24, y + h * 0.85);
      ctx.moveTo(midX + w * 0.22, y);
      ctx.lineTo(midX + w * 0.12, y + h * 0.52);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = plat.cracked ? '#2a1f16' : '#1b3d59';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 3);
    ctx.stroke();
    ctx.restore();
  }

  private drawCrumbleGhost(ctx: CanvasRenderingContext2D, plat: Platform): void {
    const progress = 1 - Math.max(0, Math.min(1, plat.respawnTimer / 5.0));
    const alpha = 0.28 + progress * 0.45;
    ctx.save();
    ctx.strokeStyle = hexToRgba('#1b3d59', alpha);
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.strokeRect(plat.x + 2, plat.y + 2, plat.w - 4, plat.h - 4);
    ctx.setLineDash([]);
    // Top respawn progress bar.
    ctx.fillStyle = hexToRgba('#a5e8ff', 0.55 + progress * 0.4);
    ctx.fillRect(plat.x + 3, plat.y + 2, (plat.w - 6) * progress, 4);
    ctx.restore();
  }

  // ---------------------------------------------------------
  // Iconic Chunky Wooden Crates (Moonlit Lagoon Rafts)
  // ---------------------------------------------------------
  private drawWoodenCrate(ctx: CanvasRenderingContext2D, plat: Platform): void {
    const cx = plat.x + plat.w * 0.5;
    const cy = plat.y + plat.h * 0.5;
    const hw = plat.w * 0.5;
    const hh = plat.h * 0.5;
    const frame = Math.min(10, Math.min(plat.w, plat.h) * 0.2);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plat.tiltAngle || plat.angle || 0);

    // Outer warm tan bevel frame.
    ctx.fillStyle = '#9c6430';
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, plat.w, plat.h, 3);
    ctx.fill();

    // Recessed dark wood square interior.
    ctx.fillStyle = '#73441b';
    ctx.fillRect(-hw + frame, -hh + frame, plat.w - frame * 2, plat.h - frame * 2);

    // Top tan bevel highlight.
    ctx.fillStyle = '#b87d44';
    ctx.fillRect(-hw + 2, -hh + 2, plat.w - 4, 4);

    // Inner raised square plank + diagonal brace (matching Supreme Duelist crates!).
    const inW = plat.w - frame * 2 - 6;
    const inH = plat.h - frame * 2 - 6;
    if (inW > 12 && inH > 12) {
      ctx.fillStyle = '#8d5726';
      ctx.fillRect(-inW * 0.5, -inH * 0.5, inW, inH);
      ctx.strokeStyle = '#522f12';
      ctx.lineWidth = 2;
      ctx.strokeRect(-inW * 0.5, -inH * 0.5, inW, inH);
      // Subtle diagonal brace line.
      ctx.strokeStyle = '#a86f38';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-inW * 0.45, inH * 0.42);
      ctx.lineTo(inW * 0.45, -inH * 0.42);
      ctx.stroke();
    }

    // Inner & outer crisp dark outlines.
    ctx.strokeStyle = '#47280e';
    ctx.lineWidth = 2;
    ctx.strokeRect(-hw + frame, -hh + frame, plat.w - frame * 2, plat.h - frame * 2);

    ctx.strokeStyle = DARK_OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, plat.w, plat.h, 3);
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------
  // Colorful Cartoon Highway Semi-Trucks (Skybridge Caravan Barges)
  // ---------------------------------------------------------
  private drawSemiTruck(
    ctx: CanvasRenderingContext2D,
    plat: Platform,
    time: number,
    seed: number,
  ): void {
    const { x, y, w, h } = plat;
    const pal = TRUCK_PALETTES[seed % TRUCK_PALETTES.length];
    const facingLeft = (plat.vx || -1) <= 0;
    const outline = '#14181e';

    ctx.save();
    if (!facingLeft) {
      ctx.translate(x + w * 0.5, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(x + w * 0.5), 0);
    }

    const cabW = 46;
    const gap = 4;
    const trailerX = x + cabW + gap;
    const trailerW = w - cabW - gap;
    const chassisY = y + h - 8;
    const wheelY = chassisY + 8;
    const wheelR = 11.5;

    // Dark connecting chassis rail underneath cab & trailer.
    ctx.fillStyle = '#252b33';
    ctx.fillRect(x + 4, chassisY, w - 8, 8);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 4, chassisY, w - 8, 8);

    // Exhaust pipe stack behind cab.
    ctx.fillStyle = '#7e8996';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.8;
    ctx.fillRect(x + cabW - 2, y + 6, 5, chassisY - (y + 6));
    ctx.strokeRect(x + cabW - 2, y + 6, 5, chassisY - (y + 6));

    // Corrugated cargo trailer container (top sits EXACTLY at plat.y collision surface!).
    ctx.fillStyle = pal.trailer;
    ctx.beginPath();
    ctx.roundRect(trailerX, y, trailerW, chassisY - y, 3);
    ctx.fill();

    // Vertical corrugated container ribs.
    ctx.save();
    ctx.clip();
    const ribStep = 13;
    for (let rx = trailerX + 8; rx < trailerX + trailerW - 4; rx += ribStep) {
      ctx.fillStyle = pal.trailerShade;
      ctx.fillRect(rx, y + 5, 4, chassisY - y - 10);
      ctx.fillStyle = pal.trailerHi;
      ctx.fillRect(rx + 4, y + 5, 2.5, chassisY - y - 10);
    }
    // Top container roof highlight bar.
    ctx.fillStyle = pal.trailerHi;
    ctx.fillRect(trailerX, y, trailerW, 5);
    // Bottom steel trim bar.
    ctx.fillStyle = pal.trailerShade;
    ctx.fillRect(trailerX, chassisY - 5, trailerW, 5);
    ctx.restore();

    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(trailerX, y, trailerW, chassisY - y, 3);
    ctx.stroke();

    // Truck cab on left front (driving left).
    const cabTopY = y + 4;
    const cabH = chassisY - cabTopY;
    ctx.fillStyle = pal.cab;
    ctx.beginPath();
    ctx.moveTo(x + 8, cabTopY);
    ctx.lineTo(x + cabW, cabTopY);
    ctx.lineTo(x + cabW, cabTopY + cabH);
    ctx.lineTo(x, cabTopY + cabH);
    ctx.lineTo(x, cabTopY + cabH * 0.44);
    ctx.lineTo(x + 6, cabTopY + 6);
    ctx.closePath();
    ctx.fill();

    // Subtle cab door shade.
    ctx.fillStyle = pal.cabShade;
    ctx.fillRect(x + 4, chassisY - 7, cabW - 6, 7);

    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Pale-blue windshield with crisp diagonal white shine.
    ctx.fillStyle = '#bfe6ff';
    ctx.beginPath();
    ctx.moveTo(x + 9, cabTopY + 5);
    ctx.lineTo(x + 25, cabTopY + 5);
    ctx.lineTo(x + 25, cabTopY + 18);
    ctx.lineTo(x + 5, cabTopY + 18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 12, cabTopY + 16);
    ctx.lineTo(x + 19, cabTopY + 7);
    ctx.stroke();

    // Front bumper & glowing yellow headlight.
    ctx.fillStyle = '#737d8a';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.8;
    ctx.fillRect(x - 3, chassisY - 1, 10, 7);
    ctx.strokeRect(x - 3, chassisY - 1, 10, 7);

    ctx.fillStyle = '#fff399';
    ctx.fillRect(x, chassisY - 10, 5, 6);
    ctx.strokeRect(x, chassisY - 10, 5, 6);

    // Spinning black rubber wheels with grey metallic rims!
    const wheelOffsets = [x + 24, trailerX + 28, trailerX + trailerW - 28, trailerX + trailerW - 56];
    const spin = -time * 12;
    for (const wx of wheelOffsets) {
      ctx.fillStyle = '#181c22';
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#9aa6b5';
      ctx.beginPath();
      ctx.arc(wx, wheelY, wheelR * 0.54, 0, Math.PI * 2);
      ctx.fill();

      // Rotating spoke cross for wheel motion feel.
      ctx.save();
      ctx.translate(wx, wheelY);
      ctx.rotate(spin);
      ctx.strokeStyle = '#3b434d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 4);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // ---------------------------------------------------------
  // Spinning Cage: Chunky Riveted Grey Metallic Octagon Bars
  // ---------------------------------------------------------
  private drawWheelSegment(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    plat: Platform,
    script: ColorScript,
    isDomain: boolean,
  ): void {
    const cx = plat.x + plat.w * 0.5;
    const cy = plat.y + plat.h * 0.5;
    const hw = plat.w * 0.5;
    const hh = plat.h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plat.angle || 0);

    // Metallic grey cage bar.
    const g = ctx.createLinearGradient(0, -hh, 0, hh);
    g.addColorStop(0, '#a3b3c7');
    g.addColorStop(0.38, '#7f8fa3');
    g.addColorStop(1, '#526173');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, plat.w, plat.h, 4);
    ctx.fill();

    // Recessed chain-link window slots along the bar.
    const slots = 4;
    const slotSpan = plat.w - 38;
    const slotW = slotSpan / slots - 10;
    ctx.fillStyle = '#394654';
    for (let i = 0; i < slots; i += 1) {
      const sx = -hw + 19 + i * (slotSpan / slots) + 5;
      ctx.beginPath();
      ctx.roundRect(sx, -hh + 6, slotW, plat.h - 12, 2);
      ctx.fill();
    }

    // End riveted metallic brackets.
    for (const side of [-1, 1]) {
      const bx = side === -1 ? -hw : hw - 14;
      ctx.fillStyle = '#394654';
      ctx.fillRect(bx, -hh, 14, plat.h);
      ctx.fillStyle = '#b4c4d6';
      ctx.beginPath();
      ctx.arc(bx + 7, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = STEEL_OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, plat.w, plat.h, 4);
    ctx.stroke();

    if (emissiveCtx && isDomain) {
      emissiveCtx.save();
      emissiveCtx.translate(cx, cy);
      emissiveCtx.rotate(plat.angle || 0);
      emissiveCtx.strokeStyle = hexToRgba(script.biolumAccent, 0.42);
      emissiveCtx.lineWidth = 3;
      emissiveCtx.strokeRect(-hw + 4, -hh + 2, plat.w - 8, plat.h - 4);
      emissiveCtx.restore();
    }

    ctx.restore();
  }

  private drawConstructPlatform(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    plat: Platform,
    time: number,
  ): void {
    const fade = plat.maxTtl > 0 ? Math.min(1, plat.ttl / Math.min(1.0, plat.maxTtl * 0.25)) : 1;
    const { x, y, w, h } = plat;
    const col = plat.color || '#2de64b';
    const rim = plat.rimColor || '#a6ffb4';

    ctx.save();
    ctx.globalAlpha = Math.max(0.18, fade);
    ctx.fillStyle = hexToRgba(col, 0.56);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();

    ctx.strokeStyle = hexToRgba(rim, 0.65);
    ctx.lineWidth = 1.4;
    for (let gx = x + 16; gx < x + w - 8; gx += 20) {
      ctx.beginPath();
      ctx.moveTo(gx, y + 2);
      ctx.lineTo(gx - 8, y + h - 2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#0d1117';
    ctx.lineWidth = 2.6 + Math.sin(time * 8) * 0.2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.stroke();

    if (emissiveCtx) {
      emissiveCtx.save();
      emissiveCtx.globalAlpha = Math.max(0.15, fade * 0.48);
      emissiveCtx.fillStyle = hexToRgba(col, 0.4);
      emissiveCtx.beginPath();
      emissiveCtx.roundRect(x - 2, y - 2, w + 4, h + 4, 6);
      emissiveCtx.fill();
      emissiveCtx.restore();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------
  // Vibrant Cartoon Hazards: Acid Ooze, Ocean Waves, Molten Lava
  // ---------------------------------------------------------
  private drawHazard(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    hz: HazardZone,
    script: ColorScript,
    time: number,
    isDomain: boolean,
  ): void {
    if (hz.type === 'void') {
      if (isDomain) {
        const g = ctx.createLinearGradient(0, hz.y - 80, 0, hz.y + hz.h);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, hexToRgba(script.skyTop, 0.68));
        ctx.fillStyle = g;
        ctx.fillRect(hz.x - 200, hz.y - 80, hz.w + 400, hz.h + 140);
      }
      return;
    }

    const phase = hz.wavePhase ?? time * 2.2;
    const pad = 260;
    const startX = hz.x - pad;
    const endX = hz.x + hz.w + pad;
    const step = 22;

    if (hz.type === 'acid') {
      this.drawAcidHazard(ctx, emissiveCtx, hz, startX, endX, step, phase, time, isDomain);
    } else if (hz.type === 'water') {
      this.drawWaterHazard(ctx, emissiveCtx, hz, startX, endX, step, phase, time, isDomain);
    } else {
      this.drawLavaHazard(ctx, emissiveCtx, hz, startX, endX, step, phase, time, isDomain);
    }
  }

  private drawAcidHazard(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    hz: HazardZone,
    startX: number,
    endX: number,
    step: number,
    phase: number,
    time: number,
    isDomain: boolean,
  ): void {
    const waveY = (wx: number, off = 0, amp = 7.5) =>
      hz.y +
      off +
      Math.sin(wx * 0.015 + phase * 1.15) * amp +
      Math.cos(wx * 0.028 - phase * 1.55) * (amp * 0.35);

    ctx.save();
    // Vibrant lime-green outer ooze crest ribbon.
    ctx.beginPath();
    ctx.moveTo(startX, hz.y + hz.h + 240);
    for (let wx = startX; wx <= endX; wx += step) ctx.lineTo(wx, waveY(wx, -6, 9));
    ctx.lineTo(endX, hz.y + hz.h + 240);
    ctx.closePath();
    ctx.fillStyle = '#5ee610';
    ctx.fill();

    // Inner thick wavy bright neon-green acid ribbon (Supreme Duelist layered slime waves!).
    ctx.beginPath();
    ctx.moveTo(startX, hz.y + hz.h + 240);
    for (let wx = startX; wx <= endX; wx += step) {
      const y =
        hz.y +
        10 +
        Math.sin(wx * 0.019 - phase * 1.3) * 8 +
        Math.cos(wx * 0.036 + phase * 1.8) * 3;
      ctx.lineTo(wx, y);
    }
    ctx.lineTo(endX, hz.y + hz.h + 240);
    ctx.closePath();
    const bodyGrad = ctx.createLinearGradient(0, hz.y, 0, hz.y + hz.h + 120);
    bodyGrad.addColorStop(0, '#2ee61c');
    bodyGrad.addColorStop(0.55, '#19cf12');
    bodyGrad.addColorStop(1, '#10a30a');
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Bubbling bright lime highlight blobs inside acid.
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 14; i += 1) {
      const bx = hz.x + ((i * 127 + time * 14) % Math.max(200, hz.w));
      const cycle = (time * (0.4 + (i % 3) * 0.14) + i * 0.31) % 1;
      const by = hz.y + 72 - cycle * 66;
      const br = 5 + (i % 4) * 3.2;
      ctx.fillStyle = hexToRgba('#91ff2e', (1 - cycle) * 0.85);
      ctx.beginPath();
      ctx.ellipse(bx, by, br * 1.3, br * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Crisp dark green outer lip behind the unbroken bright lime wavy crest ribbon.
    ctx.beginPath();
    for (let wx = startX; wx <= endX; wx += step) {
      const wy = waveY(wx, -6, 9);
      if (wx === startX) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.strokeStyle = '#1b6e0d';
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.strokeStyle = '#91ff2e';
    ctx.lineWidth = 4.2;
    ctx.stroke();

    if (emissiveCtx && isDomain) {
      emissiveCtx.strokeStyle = hexToRgba('#7aff24', 0.55);
      emissiveCtx.lineWidth = 9;
      emissiveCtx.beginPath();
      for (let wx = startX; wx <= endX; wx += step) {
        const wy = waveY(wx, -6, 9);
        if (wx === startX) emissiveCtx.moveTo(wx, wy);
        else emissiveCtx.lineTo(wx, wy);
      }
      emissiveCtx.stroke();
    }
    ctx.restore();
  }

  private drawWaterHazard(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    hz: HazardZone,
    startX: number,
    endX: number,
    step: number,
    phase: number,
    _time: number,
    isDomain: boolean,
  ): void {
    const waveY = (wx: number, off = 0, amp = 9, speedMul = 1) =>
      hz.y +
      off +
      Math.sin(wx * 0.017 + phase * 1.25 * speedMul) * amp +
      Math.cos(wx * 0.031 - phase * 1.4) * (amp * 0.25);

    ctx.save();

    // Outer white foam cap wave body!
    ctx.beginPath();
    ctx.moveTo(startX, hz.y + hz.h + 240);
    for (let wx = startX; wx <= endX; wx += step) ctx.lineTo(wx, waveY(wx, -5, 10, 1));
    ctx.lineTo(endX, hz.y + hz.h + 240);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Light blue mid wave band (#4aa8ff)
    ctx.beginPath();
    ctx.moveTo(startX, hz.y + hz.h + 240);
    for (let wx = startX; wx <= endX; wx += step) ctx.lineTo(wx, waveY(wx, 6, 9, 1.08));
    ctx.lineTo(endX, hz.y + hz.h + 240);
    ctx.closePath();
    ctx.fillStyle = '#4aa8ff';
    ctx.fill();

    // Deep vivid blue ocean body (#1c75e8)
    ctx.beginPath();
    ctx.moveTo(startX, hz.y + hz.h + 240);
    for (let wx = startX; wx <= endX; wx += step) ctx.lineTo(wx, waveY(wx, 22, 8, -0.9));
    ctx.lineTo(endX, hz.y + hz.h + 240);
    ctx.closePath();
    const oceanGrad = ctx.createLinearGradient(0, hz.y + 18, 0, hz.y + hz.h + 120);
    oceanGrad.addColorStop(0, '#1c75e8');
    oceanGrad.addColorStop(1, '#1054b8');
    ctx.fillStyle = oceanGrad;
    ctx.fill();

    // Bold secondary white swoosh accents inside mid water.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let wx = startX; wx <= endX; wx += 140) {
      const sy = waveY(wx, 34, 7, 0.8);
      ctx.moveTo(wx, sy);
      ctx.quadraticCurveTo(wx + 32, sy - 6, wx + 64, sy + 2);
    }
    ctx.stroke();

    // Crisp outline on top foam wave edge.
    ctx.strokeStyle = '#1652a3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let wx = startX; wx <= endX; wx += step) {
      const wy = waveY(wx, -5, 10, 1);
      if (wx === startX) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    if (emissiveCtx && isDomain) {
      emissiveCtx.strokeStyle = hexToRgba('#8ceeff', 0.42);
      emissiveCtx.lineWidth = 6;
      emissiveCtx.beginPath();
      for (let wx = startX; wx <= endX; wx += step) {
        const wy = waveY(wx, -5, 10, 1);
        if (wx === startX) emissiveCtx.moveTo(wx, wy);
        else emissiveCtx.lineTo(wx, wy);
      }
      emissiveCtx.stroke();
    }
    ctx.restore();
  }

  private drawLavaHazard(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    hz: HazardZone,
    startX: number,
    endX: number,
    step: number,
    phase: number,
    time: number,
    isDomain: boolean,
  ): void {
    const waveY = (wx: number, off = 0, amp = 7) =>
      hz.y +
      off +
      Math.sin(wx * 0.015 + phase * 1.1) * amp +
      Math.cos(wx * 0.03 - phase * 1.5) * (amp * 0.35);

    ctx.save();
    // Golden molten crest band.
    ctx.beginPath();
    ctx.moveTo(startX, hz.y + hz.h + 240);
    for (let wx = startX; wx <= endX; wx += step) ctx.lineTo(wx, waveY(wx, -5, 7.5));
    ctx.lineTo(endX, hz.y + hz.h + 240);
    ctx.closePath();
    ctx.fillStyle = '#ffd038';
    ctx.fill();

    // Bright orange-red molten lava body.
    ctx.beginPath();
    ctx.moveTo(startX, hz.y + hz.h + 240);
    for (let wx = startX; wx <= endX; wx += step) ctx.lineTo(wx, waveY(wx, 9, 6.5));
    ctx.lineTo(endX, hz.y + hz.h + 240);
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, hz.y + 6, 0, hz.y + hz.h + 120);
    lg.addColorStop(0, '#ff6218');
    lg.addColorStop(0.55, '#ff4818');
    lg.addColorStop(1, '#c92808');
    ctx.fillStyle = lg;
    ctx.fill();

    // Bubbling magma orbs.
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 12; i += 1) {
      const bx = hz.x + ((i * 137 + time * 12) % Math.max(200, hz.w));
      const cycle = (time * (0.42 + (i % 4) * 0.12) + i * 0.37) % 1;
      const by = hz.y + 68 - cycle * 64;
      const br = 4.5 + (i % 4) * 2.8;
      ctx.fillStyle = hexToRgba('#ffd038', (1 - cycle) * 0.85);
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#731808';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let wx = startX; wx <= endX; wx += step) {
      const wy = waveY(wx, -5, 7.5);
      if (wx === startX) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    if (emissiveCtx && isDomain) {
      emissiveCtx.strokeStyle = hexToRgba('#ff8822', 0.65);
      emissiveCtx.lineWidth = 10;
      emissiveCtx.beginPath();
      for (let wx = startX; wx <= endX; wx += step) {
        const wy = waveY(wx, -5, 7.5);
        if (wx === startX) emissiveCtx.moveTo(wx, wy);
        else emissiveCtx.lineTo(wx, wy);
      }
      emissiveCtx.stroke();
    }
    ctx.restore();
  }
}
