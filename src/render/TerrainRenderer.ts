import type { ColorScript, DynamicProp, GameState, HazardZone, Platform } from '../types';
import { hexToRgba } from './colorScripts';
import { sampleWind } from './windField';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seeded(seed: number, offset: number): number {
  const x = Math.sin(seed * 0.001 + offset * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export class TerrainRenderer {
  public renderTerrain(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    state: GameState,
    script: ColorScript,
    time: number,
  ): void {
    const storm = state.windMultiplier || 1;

    // 1. Runic wheel spokes & hub (drawn behind wheel segments).
    this.drawWheelAssembly(ctx, emissiveCtx, state, script, time);

    // 2. Environmental thermal updraft ribbons.
    for (let i = 0; i < state.props.length; i += 1) {
      const prop = state.props[i];
      if (!prop.active) continue;
      if (prop.kind === 'updraft') {
        this.drawUpdraft(ctx, emissiveCtx, prop, script, time);
      }
    }

    // 3. Platforms (solid, oneway, ice, crumble, raft, barge, wheel_segment, construct).
    for (let i = 0; i < state.platforms.length; i += 1) {
      const plat = state.platforms[i];
      if (!plat.active) {
        if (plat.kind === 'crumble' && plat.respawnTimer > 0) {
          this.drawCrumbleGhost(ctx, emissiveCtx, plat);
        }
        continue;
      }
      this.drawPlatform(ctx, emissiveCtx, plat, script, time, storm);
    }

    // 4. Hanging swinging spirit lanterns.
    for (let i = 0; i < state.props.length; i += 1) {
      const prop = state.props[i];
      if (!prop.active) continue;
      if (prop.kind === 'lantern') {
        this.drawLantern(ctx, emissiveCtx, prop, script, time);
      }
    }

    // 5. Hazard fluid planes (acid / water / lava / subtle void mist).
    for (let i = 0; i < state.hazards.length; i += 1) {
      this.drawHazard(ctx, emissiveCtx, state.hazards[i], script, time);
    }
  }

  private drawWheelAssembly(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    state: GameState,
    script: ColorScript,
    time: number,
  ): void {
    const hub = state.props.find((p) => p.active && p.kind === 'wheel_hub');
    const segments = state.platforms.filter((p) => p.active && p.kind === 'wheel_segment');
    if (!hub && segments.length === 0) return;

    const cx = hub ? hub.x : segments[0].wheelCenterX;
    const cy = hub ? hub.y : segments[0].wheelCenterY;
    const hubR = hub ? Math.max(28, hub.radius || 44) : 44;
    const glowHex = hub?.glowColor ?? script.biolumAccent;

    // Outer subtle orbital ring guiding octagon.
    const orbitR = segments[0]?.wheelRadius || 215;
    ctx.save();
    ctx.strokeStyle = hexToRgba(glowHex, 0.16);
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 14]);
    ctx.beginPath();
    ctx.arc(cx, cy, orbitR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Luminous radial spokes connecting hub to every active wheel segment.
    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      const sx = seg.x + seg.w * 0.5;
      const sy = seg.y + seg.h * 0.5;
      const grad = ctx.createLinearGradient(cx, cy, sx, sy);
      grad.addColorStop(0, hexToRgba(glowHex, 0.65));
      grad.addColorStop(1, hexToRgba(script.rimLight, 0.28));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      if (emissiveCtx) {
        emissiveCtx.strokeStyle = hexToRgba(glowHex, 0.36);
        emissiveCtx.lineWidth = 5;
        emissiveCtx.beginPath();
        emissiveCtx.moveTo(cx, cy);
        emissiveCtx.lineTo(sx, sy);
        emissiveCtx.stroke();
      }
    }

    // Runic core hub medallion.
    const pulse = 0.8 + 0.2 * Math.sin(time * 2.6);
    const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, hubR);
    coreGrad.addColorStop(0, '#091526');
    coreGrad.addColorStop(0.75, '#132845');
    coreGrad.addColorStop(1, hexToRgba(glowHex, 0.65));
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hexToRgba(glowHex, 0.85);
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Inner rotating rune diamond.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 0.65);
    const dr = hubR * 0.48;
    ctx.strokeStyle = hexToRgba(script.rimLight, 0.9);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -dr);
    ctx.lineTo(dr, 0);
    ctx.lineTo(0, dr);
    ctx.lineTo(-dr, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = hexToRgba(glowHex, 0.55 * pulse);
    ctx.fill();
    ctx.restore();

    if (emissiveCtx) {
      const eg = emissiveCtx.createRadialGradient(cx, cy, 2, cx, cy, hubR * 1.45);
      eg.addColorStop(0, hexToRgba(glowHex, 0.65 * pulse));
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      emissiveCtx.fillStyle = eg;
      emissiveCtx.beginPath();
      emissiveCtx.arc(cx, cy, hubR * 1.45, 0, Math.PI * 2);
      emissiveCtx.fill();
    }

    ctx.restore();
  }

  private drawUpdraft(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    prop: DynamicProp,
    script: ColorScript,
    time: number,
  ): void {
    const cx = prop.x;
    const leftX = cx - prop.w * 0.5;
    const topY = prop.y - prop.h * 0.5;
    const baseY = prop.y + prop.h * 0.5;
    const h = prop.h;
    const col = prop.glowColor ?? script.biolumAccent;

    ctx.save();
    // Subtle translucent column wash.
    const cg = ctx.createLinearGradient(0, baseY, 0, topY);
    cg.addColorStop(0, hexToRgba(col, 0.22));
    cg.addColorStop(0.55, hexToRgba(col, 0.08));
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(leftX, topY, prop.w, h);

    // Rising sinuous thermal wind ribbons.
    const ribbons = 4;
    for (let i = 0; i < ribbons; i += 1) {
      const offsetFrac = (time * 1.05 + i * 0.27 + (prop.phase ?? 0)) % 1;
      const ry = baseY - offsetFrac * h;
      const rxBase = cx + Math.sin(time * 2.1 + i * 1.9) * (prop.w * 0.28);
      const len = 58 + (i % 2) * 26;
      const alpha = Math.sin(offsetFrac * Math.PI) * 0.65;

      ctx.strokeStyle = hexToRgba(col, alpha);
      ctx.lineWidth = 2.4;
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

      if (emissiveCtx) {
        emissiveCtx.strokeStyle = hexToRgba(col, alpha * 0.68);
        emissiveCtx.lineWidth = 3.6;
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
    script: ColorScript,
    time: number,
    storm: number,
  ): void {
    const seed = hashString(plat.id);
    switch (plat.kind) {
      case 'ice':
      case 'crumble':
        this.drawIcePlatform(ctx, emissiveCtx, plat, script, time, seed);
        break;
      case 'raft':
        this.drawRaftPlatform(ctx, emissiveCtx, plat, script, time);
        break;
      case 'barge':
        this.drawBargePlatform(ctx, emissiveCtx, plat, script, time);
        break;
      case 'wheel_segment':
        this.drawWheelSegment(ctx, emissiveCtx, plat, script);
        break;
      case 'construct':
        this.drawConstructPlatform(ctx, emissiveCtx, plat, time);
        break;
      case 'oneway':
        this.drawOnewayPlatform(ctx, emissiveCtx, plat, script, time, storm, seed);
        break;
      default:
        this.drawSolidCliff(ctx, emissiveCtx, plat, script, time, storm, seed);
        break;
    }
  }

  private drawSolidCliff(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    plat: Platform,
    script: ColorScript,
    time: number,
    storm: number,
    seed: number,
  ): void {
    const { x, y, w, h } = plat;
    const rimHex = plat.rimColor || script.rimLight;
    const coreHex = plat.color || script.terrainCore;

    ctx.save();
    // Sculpted cliff polygon with slightly chiseled craggy bottom.
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 6);
    ctx.quadraticCurveTo(x, y, x + 8, y);
    ctx.lineTo(x + w - 8, y);
    ctx.quadraticCurveTo(x + w, y, x + w - 2, y + 6);
    ctx.lineTo(x + w - 4, y + h * 0.72);
    const crags = Math.max(3, Math.round(w / 52));
    for (let i = crags; i >= 0; i -= 1) {
      const u = i / crags;
      const cx = x + 6 + u * (w - 12);
      const drop = i === 0 || i === crags ? 0 : (seeded(seed, i + 7) - 0.15) * Math.min(26, h * 0.42);
      ctx.lineTo(cx, y + h + drop);
    }
    ctx.lineTo(x + 4, y + h * 0.72);
    ctx.closePath();

    const bodyGrad = ctx.createLinearGradient(0, y, 0, y + h + 16);
    bodyGrad.addColorStop(0, this.lightenHex(coreHex, 0.16));
    bodyGrad.addColorStop(0.28, coreHex);
    bodyGrad.addColorStop(1, '#04090f');
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Subtle painterly strata fissures & mineral veins.
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = hexToRgba(rimHex, 0.12);
    ctx.lineWidth = 1.6;
    const veins = Math.max(2, Math.floor(w / 90));
    for (let i = 0; i < veins; i += 1) {
      const vx = x + (i + 0.5) * (w / veins) + (seeded(seed, i + 31) - 0.5) * 28;
      const vy = y + 10 + seeded(seed, i + 53) * Math.min(22, h * 0.35);
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx + (seeded(seed, i + 71) - 0.5) * 32, vy + Math.min(44, h * 0.55));
      ctx.lineTo(vx + (seeded(seed, i + 97) - 0.5) * 20, vy + Math.min(72, h * 0.85));
      ctx.stroke();

      // Tiny glowing crystal shard nestled inside dark rock.
      if (h > 36 && i % 2 === 0) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 2.0 + seed + i);
        ctx.fillStyle = hexToRgba(script.biolumAccent, 0.42 * pulse);
        ctx.beginPath();
        ctx.moveTo(vx, vy + 10);
        ctx.lineTo(vx + 3.5, vy + 18);
        ctx.lineTo(vx, vy + 24);
        ctx.lineTo(vx - 3.5, vy + 18);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();

    // Dark outline bevel for crisp shape separation.
    ctx.strokeStyle = hexToRgba('#02070d', 0.85);
    ctx.lineWidth = 2;
    ctx.stroke();

    // Crisp zenith rim highlight along the playable top surface!
    ctx.strokeStyle = rimHex;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 1.5);
    ctx.lineTo(x + w - 6, y + 1.5);
    ctx.stroke();

    if (emissiveCtx) {
      emissiveCtx.strokeStyle = hexToRgba(rimHex, 0.65);
      emissiveCtx.lineWidth = 4.2;
      emissiveCtx.lineCap = 'round';
      emissiveCtx.beginPath();
      emissiveCtx.moveTo(x + 8, y + 1.5);
      emissiveCtx.lineTo(x + w - 8, y + 1.5);
      emissiveCtx.stroke();
    }

    // Living wind-blown bioluminescent moss & grass blades.
    this.drawSurfaceMoss(ctx, emissiveCtx, x + 10, y, w - 20, script.biolumAccent, rimHex, time, storm, seed);

    ctx.restore();
  }

  private drawOnewayPlatform(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    plat: Platform,
    script: ColorScript,
    time: number,
    storm: number,
    seed: number,
  ): void {
    const { x, y, w, h } = plat;
    const rimHex = plat.rimColor || script.rimLight;
    const coreHex = plat.color || script.terrainCore;
    const thick = Math.max(14, Math.min(24, h));

    ctx.save();
    // Sleek sculpted branch/stone bridge body.
    ctx.fillStyle = this.lightenHex(coreHex, 0.14);
    ctx.beginPath();
    ctx.moveTo(x, y + 4);
    ctx.quadraticCurveTo(x + 6, y, x + 12, y);
    ctx.lineTo(x + w - 12, y);
    ctx.quadraticCurveTo(x + w - 6, y, x + w, y + 4);
    ctx.quadraticCurveTo(x + w * 0.5, y + thick * 1.45, x, y + 4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = hexToRgba('#02070d', 0.72);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Hanging rootlets underneath.
    const roots = Math.max(2, Math.floor(w / 62));
    ctx.strokeStyle = hexToRgba(script.midFoliage, 0.7);
    ctx.lineWidth = 1.8;
    for (let i = 0; i < roots; i += 1) {
      const rx = x + 18 + (i + 0.5) * ((w - 36) / roots);
      const rLen = 14 + seeded(seed, i + 17) * 20;
      const wind = sampleWind(rx, y + 20, time, storm);
      ctx.beginPath();
      ctx.moveTo(rx, y + thick * 0.72);
      ctx.quadraticCurveTo(rx + wind.x * 6, y + thick + rLen * 0.5, rx + wind.x * 11, y + thick + rLen);
      ctx.stroke();
    }

    // Crisp luminous top edge.
    ctx.strokeStyle = rimHex;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 1.5);
    ctx.lineTo(x + w - 6, y + 1.5);
    ctx.stroke();

    if (emissiveCtx) {
      emissiveCtx.strokeStyle = hexToRgba(rimHex, 0.58);
      emissiveCtx.lineWidth = 3.6;
      emissiveCtx.beginPath();
      emissiveCtx.moveTo(x + 8, y + 1.5);
      emissiveCtx.lineTo(x + w - 8, y + 1.5);
      emissiveCtx.stroke();
    }

    this.drawSurfaceMoss(ctx, emissiveCtx, x + 12, y, w - 24, script.biolumAccent, rimHex, time, storm, seed + 5);
    ctx.restore();
  }

  private drawSurfaceMoss(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    startX: number,
    y: number,
    span: number,
    accentHex: string,
    rimHex: string,
    time: number,
    storm: number,
    seed: number,
  ): void {
    if (span <= 12) return;
    const step = 11;
    const count = Math.floor(span / step);

    for (let i = 0; i <= count; i += 1) {
      const bx = startX + i * step + (seeded(seed, i) - 0.5) * 4;
      const w = sampleWind(bx, y, time, storm);
      const bh = 6 + seeded(seed, i + 43) * 9;
      const tipX = bx + w.x * 7.5 + (seeded(seed, i + 11) - 0.5) * 2;
      const tipY = y - bh;
      const isGlowTip = i % 5 === 0;

      ctx.strokeStyle = isGlowTip ? rimHex : hexToRgba(accentHex, 0.72);
      ctx.lineWidth = isGlowTip ? 1.8 : 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, y + 1);
      ctx.quadraticCurveTo(bx + w.x * 3, y - bh * 0.55, tipX, tipY);
      ctx.stroke();

      if (isGlowTip) {
        ctx.fillStyle = rimHex;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 1.8, 0, Math.PI * 2);
        ctx.fill();
        if (emissiveCtx) {
          emissiveCtx.fillStyle = hexToRgba(accentHex, 0.6);
          emissiveCtx.beginPath();
          emissiveCtx.arc(tipX, tipY, 2.8, 0, Math.PI * 2);
          emissiveCtx.fill();
        }
      }
    }
  }

  private drawIcePlatform(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    plat: Platform,
    script: ColorScript,
    time: number,
    seed: number,
  ): void {
    const shakeX = plat.cracked ? Math.sin(time * 62 + seed) * 2.4 : 0;
    const shakeY = plat.cracked ? Math.cos(time * 54 + seed) * 1.1 : 0;
    const x = plat.x + shakeX;
    const y = plat.y + shakeY;
    const { w, h } = plat;

    ctx.save();
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, '#5ad6ff');
    grad.addColorStop(0.28, '#2375a3');
    grad.addColorStop(1, '#0d2e4c');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x + 4, y);
    ctx.lineTo(x + w - 4, y);
    ctx.lineTo(x + w, y + 7);
    ctx.lineTo(x + w - 8, y + h);
    ctx.lineTo(x + 8, y + h);
    ctx.lineTo(x, y + 7);
    ctx.closePath();
    ctx.fill();

    // Inner specular diagonal crystal facets.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(220, 252, 255, 0.16)';
    for (let i = 0; i < 3; i += 1) {
      const fx = x + w * (0.14 + i * 0.3);
      ctx.beginPath();
      ctx.moveTo(fx, y);
      ctx.lineTo(fx + 22, y);
      ctx.lineTo(fx - 4, y + h);
      ctx.lineTo(fx - 18, y + h);
      ctx.closePath();
      ctx.fill();
    }

    // Cracked luminous fractures (strong warning glow when crumbling!).
    if (plat.kind === 'crumble' || plat.cracked) {
      const fracHex = plat.cracked ? '#ffbe66' : '#aef8ff';
      const fracAlpha = plat.cracked ? 0.95 : 0.45;
      ctx.strokeStyle = hexToRgba(fracHex, fracAlpha);
      ctx.lineWidth = plat.cracked ? 2.4 : 1.4;
      const midX = x + w * 0.5;
      ctx.beginPath();
      ctx.moveTo(midX - w * 0.18, y);
      ctx.lineTo(midX - 6, y + h * 0.45);
      ctx.lineTo(midX + 8, y + h * 0.65);
      ctx.lineTo(midX + w * 0.16, y + h);
      ctx.moveTo(midX - 6, y + h * 0.45);
      ctx.lineTo(midX - w * 0.25, y + h * 0.78);
      ctx.stroke();

      if (emissiveCtx && plat.cracked) {
        emissiveCtx.strokeStyle = hexToRgba(fracHex, 0.85);
        emissiveCtx.lineWidth = 3.5;
        emissiveCtx.beginPath();
        emissiveCtx.moveTo(midX - w * 0.18, y);
        emissiveCtx.lineTo(midX - 6, y + h * 0.45);
        emissiveCtx.lineTo(midX + 8, y + h * 0.65);
        emissiveCtx.lineTo(midX + w * 0.16, y + h);
        emissiveCtx.moveTo(midX - 6, y + h * 0.45);
        emissiveCtx.lineTo(midX - w * 0.25, y + h * 0.78);
        emissiveCtx.stroke();
      }
    }
    ctx.restore();

    // Bright icy zenith top edge.
    const topCol = plat.cracked ? '#ffe099' : script.rimLight;
    ctx.strokeStyle = topCol;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 1.5);
    ctx.lineTo(x + w - 4, y + 1.5);
    ctx.stroke();

    if (emissiveCtx) {
      emissiveCtx.strokeStyle = hexToRgba(topCol, plat.cracked ? 0.9 : 0.52);
      emissiveCtx.lineWidth = 4;
      emissiveCtx.beginPath();
      emissiveCtx.moveTo(x + 4, y + 1.5);
      emissiveCtx.lineTo(x + w - 4, y + 1.5);
      emissiveCtx.stroke();
    }
    ctx.restore();
  }

  private drawCrumbleGhost(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    plat: Platform,
  ): void {
    const progress = 1 - Math.max(0, Math.min(1, plat.respawnTimer / 5.0));
    const alpha = 0.16 + progress * 0.36;
    ctx.save();
    ctx.strokeStyle = hexToRgba('#9ef7ff', alpha);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 7]);
    ctx.strokeRect(plat.x + 2, plat.y + 2, plat.w - 4, plat.h - 4);
    ctx.setLineDash([]);
    // Top fill bar indicating respawn completion.
    ctx.fillStyle = hexToRgba('#9ef7ff', 0.25 + progress * 0.35);
    ctx.fillRect(plat.x + 4, plat.y + 1, (plat.w - 8) * progress, 3);
    if (emissiveCtx && progress > 0.72) {
      emissiveCtx.strokeStyle = hexToRgba('#7ef9ff', (progress - 0.72) * 1.8);
      emissiveCtx.lineWidth = 2;
      emissiveCtx.strokeRect(plat.x + 2, plat.y + 2, plat.w - 4, plat.h - 4);
    }
    ctx.restore();
  }

  private drawRaftPlatform(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    plat: Platform,
    script: ColorScript,
    time: number,
  ): void {
    const cx = plat.x + plat.w * 0.5;
    const cy = plat.y + plat.h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plat.tiltAngle || plat.angle || 0);

    const hw = plat.w * 0.5;
    const hh = plat.h * 0.5;

    // Lantern post mounted on one edge of raft.
    const postX = hw - 14;
    ctx.strokeStyle = '#3a2a24';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(postX, -hh);
    ctx.lineTo(postX, -hh - 30);
    ctx.lineTo(postX - 9, -hh - 30);
    ctx.stroke();

    const lanternSwing = Math.sin(time * 2.4 + cx * 0.02) * 2.5;
    const lx = postX - 9 + lanternSwing;
    const ly = -hh - 21;
    ctx.fillStyle = '#ffe59c';
    ctx.beginPath();
    ctx.arc(lx, ly, 5.2, 0, Math.PI * 2);
    ctx.fill();
    if (emissiveCtx) {
      emissiveCtx.save();
      emissiveCtx.translate(cx, cy);
      emissiveCtx.rotate(plat.tiltAngle || plat.angle || 0);
      const lg = emissiveCtx.createRadialGradient(lx, ly, 1, lx, ly, 24);
      lg.addColorStop(0, 'rgba(255, 224, 128, 0.92)');
      lg.addColorStop(1, 'rgba(255, 190, 80, 0)');
      emissiveCtx.fillStyle = lg;
      emissiveCtx.beginPath();
      emissiveCtx.arc(lx, ly, 24, 0, Math.PI * 2);
      emissiveCtx.fill();
      emissiveCtx.restore();
    }

    // Spirit-wood plank crate body.
    const woodGrad = ctx.createLinearGradient(0, -hh, 0, hh);
    woodGrad.addColorStop(0, '#5a3d2e');
    woodGrad.addColorStop(0.5, '#3b261d');
    woodGrad.addColorStop(1, '#1e1310');
    ctx.fillStyle = woodGrad;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, plat.w, plat.h, 6);
    ctx.fill();

    // Horizontal & vertical plank seams.
    ctx.strokeStyle = 'rgba(10, 6, 4, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-hw + 3, -hh + 3, plat.w - 6, plat.h - 6);
    ctx.beginPath();
    ctx.moveTo(-hw + 4, 0);
    ctx.lineTo(hw - 4, 0);
    ctx.moveTo(-hw * 0.45, -hh + 3);
    ctx.lineTo(-hw * 0.45, hh - 3);
    ctx.moveTo(hw * 0.45, -hh + 3);
    ctx.lineTo(hw * 0.45, hh - 3);
    ctx.stroke();

    // Rope lashings.
    ctx.strokeStyle = '#9e805a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-hw + 14, -hh);
    ctx.lineTo(-hw + 14, hh);
    ctx.moveTo(hw - 14, -hh);
    ctx.lineTo(hw - 14, hh);
    ctx.stroke();

    // Moonlight top rim edge.
    ctx.strokeStyle = hexToRgba(script.rimLight, 0.72);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-hw + 6, -hh + 1.5);
    ctx.lineTo(hw - 6, -hh + 1.5);
    ctx.stroke();

    ctx.restore();
  }

  private drawBargePlatform(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    plat: Platform,
    script: ColorScript,
    time: number,
  ): void {
    const { x, y, w, h } = plat;
    const pulse = 0.72 + 0.28 * Math.sin(time * 9 + x * 0.03);
    const thrusterCol = '#58eaff';

    ctx.save();
    // Anti-gravity thruster plumes underneath barge.
    for (const frac of [0.22, 0.78]) {
      const tx = x + w * frac;
      const ty = y + h;
      const plumeH = (22 + pulse * 14);
      const pg = ctx.createLinearGradient(tx, ty, tx, ty + plumeH);
      pg.addColorStop(0, hexToRgba(thrusterCol, 0.85));
      pg.addColorStop(0.5, hexToRgba(script.biolumAccent, 0.35));
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(tx - 16, ty);
      ctx.lineTo(tx + 16, ty);
      ctx.lineTo(tx + 4, ty + plumeH);
      ctx.lineTo(tx - 4, ty + plumeH);
      ctx.closePath();
      ctx.fill();

      if (emissiveCtx) {
        emissiveCtx.fillStyle = hexToRgba(thrusterCol, 0.72);
        emissiveCtx.beginPath();
        emissiveCtx.ellipse(tx, ty + 6, 18, 8, 0, 0, Math.PI * 2);
        emissiveCtx.fill();
      }
    }

    // Sleek sculpted obsidian sky-barge hull with pointed prow/stern.
    const hullGrad = ctx.createLinearGradient(0, y, 0, y + h);
    hullGrad.addColorStop(0, '#273652');
    hullGrad.addColorStop(0.45, '#131d33');
    hullGrad.addColorStop(1, '#080e1c');
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 4);
    ctx.lineTo(x + 10, y);
    ctx.lineTo(x + w - 10, y);
    ctx.lineTo(x + w + 10, y + 4);
    ctx.lineTo(x + w - 10, y + h);
    ctx.lineTo(x + 10, y + h);
    ctx.closePath();
    ctx.fill();

    // Glowing deck trim & rune strips.
    ctx.strokeStyle = hexToRgba(script.rimLight, 0.9);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 1.5);
    ctx.lineTo(x + w - 8, y + 1.5);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(script.biolumAccent, 0.7);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 18, y + h * 0.56);
    ctx.lineTo(x + w - 18, y + h * 0.56);
    ctx.stroke();

    if (emissiveCtx) {
      emissiveCtx.strokeStyle = hexToRgba(script.biolumAccent, 0.65);
      emissiveCtx.lineWidth = 3;
      emissiveCtx.beginPath();
      emissiveCtx.moveTo(x + 14, y + 1.5);
      emissiveCtx.lineTo(x + w - 14, y + 1.5);
      emissiveCtx.moveTo(x + 22, y + h * 0.56);
      emissiveCtx.lineTo(x + w - 22, y + h * 0.56);
      emissiveCtx.stroke();
    }

    ctx.restore();
  }

  private drawWheelSegment(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    plat: Platform,
    script: ColorScript,
  ): void {
    const cx = plat.x + plat.w * 0.5;
    const cy = plat.y + plat.h * 0.5;
    const hw = plat.w * 0.5;
    const hh = plat.h * 0.5;
    const rim = plat.rimColor || script.rimLight;
    const rune = script.biolumAccent;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plat.angle || 0);

    const g = ctx.createLinearGradient(0, -hh, 0, hh);
    g.addColorStop(0, '#22365c');
    g.addColorStop(0.5, '#111b33');
    g.addColorStop(1, '#090e1c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, plat.w, plat.h, 6);
    ctx.fill();

    // Glowing runic glyph stripe across segment body.
    ctx.strokeStyle = hexToRgba(rune, 0.68);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-hw + 14, 0);
    ctx.lineTo(hw - 14, 0);
    ctx.stroke();

    // Crisp rim outline.
    ctx.strokeStyle = hexToRgba(rim, 0.9);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-hw + 6, -hh + 1.5);
    ctx.lineTo(hw - 6, -hh + 1.5);
    ctx.stroke();

    if (emissiveCtx) {
      emissiveCtx.save();
      emissiveCtx.translate(cx, cy);
      emissiveCtx.rotate(plat.angle || 0);
      emissiveCtx.strokeStyle = hexToRgba(rune, 0.55);
      emissiveCtx.lineWidth = 3.2;
      emissiveCtx.beginPath();
      emissiveCtx.moveTo(-hw + 10, -hh + 1.5);
      emissiveCtx.lineTo(hw - 10, -hh + 1.5);
      emissiveCtx.moveTo(-hw + 14, 0);
      emissiveCtx.lineTo(hw - 14, 0);
      emissiveCtx.stroke();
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
    const col = plat.color || '#22f08a';
    const rim = plat.rimColor || '#99ffd0';

    ctx.save();
    ctx.globalAlpha = Math.max(0.15, fade);
    ctx.fillStyle = hexToRgba(col, 0.34);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.fill();

    // Subtle hard-light hexagonal grid lines.
    ctx.strokeStyle = hexToRgba(rim, 0.38);
    ctx.lineWidth = 1;
    for (let gx = x + 16; gx < x + w - 8; gx += 20) {
      ctx.beginPath();
      ctx.moveTo(gx, y + 2);
      ctx.lineTo(gx - 8, y + h - 2);
      ctx.stroke();
    }

    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.6 + Math.sin(time * 8) * 0.35;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5);
    ctx.stroke();

    if (emissiveCtx) {
      emissiveCtx.save();
      emissiveCtx.globalAlpha = Math.max(0.15, fade * 0.85);
      emissiveCtx.fillStyle = hexToRgba(col, 0.42);
      emissiveCtx.beginPath();
      emissiveCtx.roundRect(x - 2, y - 2, w + 4, h + 4, 6);
      emissiveCtx.fill();
      emissiveCtx.restore();
    }
    ctx.restore();
  }

  private drawLantern(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    prop: DynamicProp,
    script: ColorScript,
    time: number,
  ): void {
    const swing = prop.angle || Math.sin(time * 1.8 + (prop.phase ?? prop.x * 0.01)) * 0.14;
    const cordLen = prop.h > 10 ? prop.h : 54;
    const col = prop.glowColor ?? prop.color ?? '#ffd978';

    ctx.save();
    ctx.translate(prop.x, prop.y);
    ctx.rotate(swing);

    // Cord/chain from ceiling anchor.
    ctx.strokeStyle = hexToRgba(script.rimLight, 0.36);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, cordLen);
    ctx.stroke();

    // Lantern cap & base.
    const r = Math.max(7, prop.radius || 9);
    ctx.fillStyle = '#182433';
    ctx.beginPath();
    ctx.moveTo(-r, cordLen + 2);
    ctx.lineTo(r, cordLen + 2);
    ctx.lineTo(r * 0.55, cordLen - 4);
    ctx.lineTo(-r * 0.55, cordLen - 4);
    ctx.closePath();
    ctx.fill();

    // Glowing lantern glass core.
    const lg = ctx.createRadialGradient(0, cordLen + r * 0.9, 1, 0, cordLen + r * 0.9, r * 1.15);
    lg.addColorStop(0, '#fffce6');
    lg.addColorStop(0.55, col);
    lg.addColorStop(1, hexToRgba(col, 0.15));
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(0, cordLen + r * 0.9, r * 0.92, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (emissiveCtx) {
      const worldX = prop.x - Math.sin(swing) * (cordLen + r * 0.9);
      const worldY = prop.y + Math.cos(swing) * (cordLen + r * 0.9);
      const eg = emissiveCtx.createRadialGradient(worldX, worldY, 2, worldX, worldY, r * 4.4);
      eg.addColorStop(0, hexToRgba(col, 0.72));
      eg.addColorStop(0.45, hexToRgba(col, 0.24));
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      emissiveCtx.fillStyle = eg;
      emissiveCtx.beginPath();
      emissiveCtx.arc(worldX, worldY, r * 4.4, 0, Math.PI * 2);
      emissiveCtx.fill();
    }
  }

  private drawHazard(
    ctx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D | null,
    hz: HazardZone,
    script: ColorScript,
    time: number,
  ): void {
    if (hz.type === 'void') {
      // Subtle abyssal horizon mist so void reads as a dramatic deep chasm.
      const g = ctx.createLinearGradient(0, hz.y - 80, 0, hz.y + hz.h);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, hexToRgba(script.skyTop, 0.72));
      ctx.fillStyle = g;
      ctx.fillRect(hz.x - 200, hz.y - 80, hz.w + 400, hz.h + 140);
      return;
    }

    const phase = hz.wavePhase ?? time * 2.2;
    const baseHex =
      hz.color ||
      (hz.type === 'acid' ? '#13b868' : hz.type === 'lava' ? '#d93818' : '#0f8db8');
    const glowHex =
      hz.glowColor ||
      (hz.type === 'acid' ? '#6aff98' : hz.type === 'lava' ? '#ffae3b' : '#6ef0ff');

    const pad = 260;
    const startX = hz.x - pad;
    const endX = hz.x + hz.w + pad;
    const step = 28;
    const amp = hz.type === 'water' ? 8.5 : hz.type === 'lava' ? 5.2 : 6.2;

    const waveY = (wx: number) =>
      hz.y +
      Math.sin(wx * 0.015 + phase * 1.15) * amp +
      Math.cos(wx * 0.032 - phase * 1.8) * (amp * 0.45);

    ctx.save();
    // Main fluid body.
    ctx.beginPath();
    ctx.moveTo(startX, hz.y + hz.h + 220);
    for (let wx = startX; wx <= endX; wx += step) {
      ctx.lineTo(wx, waveY(wx));
    }
    ctx.lineTo(endX, hz.y + hz.h + 220);
    ctx.closePath();

    const fg = ctx.createLinearGradient(0, hz.y - 10, 0, hz.y + hz.h + 120);
    fg.addColorStop(0, hexToRgba(glowHex, hz.type === 'water' ? 0.52 : 0.72));
    fg.addColorStop(0.28, hexToRgba(baseHex, hz.type === 'water' ? 0.68 : 0.88));
    fg.addColorStop(1, '#040a12');
    ctx.fillStyle = fg;
    ctx.fill();

    // Subsurface bubbles / caustics ribbons.
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 16; i += 1) {
      const bx = hz.x + ((i * 113 + time * 16) % Math.max(200, hz.w));
      const cycle = ((time * (0.45 + (i % 4) * 0.14) + i * 0.37) % 1);
      const by = hz.y + 85 - cycle * 88;
      const br = hz.type === 'water' ? 14 + (i % 3) * 8 : 4 + (i % 4) * 2.5;
      if (hz.type === 'water') {
        ctx.strokeStyle = hexToRgba('#b8faff', (1 - cycle) * 0.24);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(bx, by, br, br * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = hexToRgba(glowHex, (1 - cycle) * 0.65);
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Glowing foam / molten wave crest line.
    ctx.strokeStyle = hexToRgba(hz.type === 'water' ? '#e8ffff' : glowHex, 0.92);
    ctx.lineWidth = hz.type === 'water' ? 3.4 : 4.2;
    ctx.beginPath();
    for (let wx = startX; wx <= endX; wx += step) {
      const wy = waveY(wx);
      if (wx === startX) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    // Emissive fluid glow ribbon sent directly into BloomPipeline!
    if (emissiveCtx) {
      emissiveCtx.save();
      emissiveCtx.strokeStyle = hexToRgba(glowHex, hz.type === 'water' ? 0.52 : 0.85);
      emissiveCtx.lineWidth = hz.type === 'water' ? 7 : 11;
      emissiveCtx.beginPath();
      for (let wx = startX; wx <= endX; wx += step) {
        const wy = waveY(wx);
        if (wx === startX) emissiveCtx.moveTo(wx, wy);
        else emissiveCtx.lineTo(wx, wy);
      }
      emissiveCtx.stroke();

      const band = emissiveCtx.createLinearGradient(0, hz.y - 26, 0, hz.y + 42);
      band.addColorStop(0, 'rgba(0,0,0,0)');
      band.addColorStop(0.5, hexToRgba(glowHex, hz.type === 'water' ? 0.16 : 0.28));
      band.addColorStop(1, 'rgba(0,0,0,0)');
      emissiveCtx.fillStyle = band;
      emissiveCtx.fillRect(startX, hz.y - 26, endX - startX, 68);
      emissiveCtx.restore();
    }

    ctx.restore();
  }

  private lightenHex(hex: string, amount: number): string {
    const clean = hex.replace('#', '');
    const normalized = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const n = Number.parseInt(normalized, 16);
    if (Number.isNaN(n)) return '#183042';
    const r = Math.min(255, Math.round(((n >> 16) & 255) + 255 * amount));
    const g = Math.min(255, Math.round(((n >> 8) & 255) + 255 * amount));
    const b = Math.min(255, Math.round((n & 255) + 255 * amount));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
}
