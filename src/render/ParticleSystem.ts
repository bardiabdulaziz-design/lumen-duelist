import type { GameState, Particle, ParticleKind } from '../types';
import { sampleWind } from './windField';

const POOL_SIZE = 1500;

function createEmptyParticle(): Particle {
  return {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 4,
    life: 0,
    maxLife: 1,
    color: '#ffffff',
    alpha: 1,
    kind: 'spore',
    drag: 0.96,
    gravityScale: 0,
    rotation: 0,
    vRot: 0,
    additive: true,
  };
}

function defaultOptionsForKind(kind: ParticleKind): {
  drag: number;
  gravityScale: number;
  additive: boolean;
  size: number;
  maxLife: number;
} {
  switch (kind) {
    case 'spark':
      return { drag: 0.92, gravityScale: 0.25, additive: true, size: 5, maxLife: 0.35 };
    case 'glow':
      return { drag: 0.95, gravityScale: -0.02, additive: true, size: 12, maxLife: 0.6 };
    case 'leaf':
      return { drag: 0.97, gravityScale: 0.08, additive: false, size: 7, maxLife: 3.4 };
    case 'spore':
      return { drag: 0.985, gravityScale: -0.02, additive: true, size: 3.2, maxLife: 4.0 };
    case 'ring':
      return { drag: 0.96, gravityScale: 0, additive: true, size: 18, maxLife: 0.38 };
    case 'shard':
      return { drag: 0.97, gravityScale: 0.85, additive: true, size: 7, maxLife: 0.55 };
    case 'smoke':
      return { drag: 0.93, gravityScale: -0.08, additive: false, size: 16, maxLife: 0.85 };
    case 'droplet':
      return { drag: 0.985, gravityScale: 0.72, additive: false, size: 4.5, maxLife: 0.75 };
    case 'card':
      return { drag: 0.96, gravityScale: 0.32, additive: true, size: 9, maxLife: 0.75 };
    case 'lightning':
      return { drag: 0.9, gravityScale: 0, additive: true, size: 18, maxLife: 0.16 };
    case 'ember':
      return { drag: 0.975, gravityScale: -0.14, additive: true, size: 3.6, maxLife: 1.5 };
    case 'confetti':
      return { drag: 0.95, gravityScale: 0.22, additive: false, size: 6, maxLife: 1.4 };
    case 'bubble':
      return { drag: 0.975, gravityScale: -0.07, additive: true, size: 8, maxLife: 1.9 };
  }
}

export class ParticleSystem {
  public readonly pool: Particle[];
  private cursor = 0;
  private ambientAccum = 0;
  private seed = 1337;

  constructor(size = POOL_SIZE) {
    this.pool = new Array<Particle>(size);
    for (let i = 0; i < size; i += 1) {
      this.pool[i] = createEmptyParticle();
    }
  }

  private rand(): number {
    // Fast deterministic-ish LCG to avoid heavy GC jitter; Math.random is fine too, LCG is super fast.
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  public clear(): void {
    for (let i = 0; i < this.pool.length; i += 1) {
      this.pool[i].active = false;
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.pool.length; i += 1) {
      if (this.pool[i].active) count += 1;
    }
    return count;
  }

  public spawn(input: Partial<Particle> & Pick<Particle, 'x' | 'y' | 'kind'>): Particle {
    const len = this.pool.length;
    let p: Particle | undefined;
    for (let i = 0; i < len; i += 1) {
      const idx = (this.cursor + i) % len;
      if (!this.pool[idx].active) {
        p = this.pool[idx];
        this.cursor = (idx + 1) % len;
        break;
      }
    }
    if (!p) {
      p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % len;
    }

    const defaults = defaultOptionsForKind(input.kind);
    const maxLife = input.maxLife ?? defaults.maxLife;
    p.active = true;
    p.x = input.x;
    p.y = input.y;
    p.vx = input.vx ?? 0;
    p.vy = input.vy ?? 0;
    p.size = input.size ?? defaults.size;
    p.life = input.life ?? maxLife;
    p.maxLife = Math.max(0.01, maxLife);
    p.color = input.color ?? '#84fbff';
    p.alpha = input.alpha ?? 1;
    p.kind = input.kind;
    p.drag = input.drag ?? defaults.drag;
    p.gravityScale = input.gravityScale ?? defaults.gravityScale;
    p.rotation = input.rotation ?? this.rand() * Math.PI * 2;
    p.vRot = input.vRot ?? (this.rand() - 0.5) * 6;
    p.additive = input.additive ?? defaults.additive;
    return p;
  }

  public spawnBurst(
    x: number,
    y: number,
    count: number,
    kind: ParticleKind,
    color: string,
    optionsOrSpeed?: number | Partial<Particle>,
  ): void {
    const opts = typeof optionsOrSpeed === 'number' ? undefined : optionsOrSpeed;
    const baseSpeed =
      typeof optionsOrSpeed === 'number'
        ? optionsOrSpeed
        : kind === 'ring'
          ? 0
          : kind === 'spore'
            ? 38
            : kind === 'smoke'
              ? 65
              : 180;

    const clampedCount = Math.min(Math.max(0, Math.round(count)), 120);
    for (let i = 0; i < clampedCount; i += 1) {
      const ang = this.rand() * Math.PI * 2;
      const spd = baseSpeed * (0.3 + this.rand() * 0.9);
      const lifeJitter = 0.72 + this.rand() * 0.56;
      const sizeJitter = 0.65 + this.rand() * 0.75;
      const defaults = defaultOptionsForKind(kind);

      const vx =
        opts?.vx !== undefined
          ? opts.vx + (this.rand() - 0.5) * baseSpeed * 0.75
          : Math.cos(ang) * spd;
      const vy =
        opts?.vy !== undefined
          ? opts.vy + (this.rand() - 0.5) * baseSpeed * 0.75
          : Math.sin(ang) * spd;

      this.spawn({
        x: x + (this.rand() - 0.5) * (kind === 'ring' ? 2 : 10),
        y: y + (this.rand() - 0.5) * (kind === 'ring' ? 2 : 10),
        vx,
        vy,
        size: (opts?.size ?? defaults.size) * sizeJitter,
        maxLife: (opts?.maxLife ?? defaults.maxLife) * lifeJitter,
        color,
        alpha: opts?.alpha ?? 1,
        kind,
        drag: opts?.drag ?? defaults.drag,
        gravityScale: opts?.gravityScale ?? defaults.gravityScale,
        rotation: opts?.rotation ?? (kind === 'spark' || kind === 'droplet' ? Math.atan2(vy, vx) : this.rand() * Math.PI * 2),
        vRot: opts?.vRot ?? (this.rand() - 0.5) * (kind === 'card' || kind === 'confetti' ? 11 : 4.5),
        additive: opts?.additive ?? defaults.additive,
      });
    }
  }

  public update(dt: number, time: number, state?: GameState): void {
    const safeDt = Math.max(0, Math.min(0.05, dt));
    if (safeDt === 0) return;

    const storm = state?.windMultiplier ?? 1;
    const gravity = 820;

    // Gentle continuous ambient biome spores / leaves / embers drifting across visible world.
    if (state?.map) {
      const reduced = state.settings.reducedMotion;
      const spawnRate = (reduced ? 5 : 14) * Math.min(2.2, 0.7 + storm * 0.3);
      this.ambientAccum += safeDt * spawnRate;
      const worldW = state.map.worldWidth || 1600;
      const worldH = state.map.worldHeight || 900;
      while (this.ambientAccum >= 1) {
        this.ambientAccum -= 1;
        const kind = state.map.ambientParticleKind;
        const isRising = kind === 'ember' || kind === 'glow';
        const px = this.rand() * (worldW + 240) - 120;
        const py = isRising
          ? worldH - 40 - this.rand() * 220
          : this.rand() * (worldH - 120);
        this.spawn({
          x: px,
          y: py,
          vx: (this.rand() - 0.3) * 28,
          vy: isRising ? -26 - this.rand() * 44 : 10 + (this.rand() - 0.5) * 24,
          size: kind === 'leaf' ? 5 + this.rand() * 4.5 : kind === 'droplet' ? 3 + this.rand() * 2 : 2 + this.rand() * 3,
          maxLife: 2.8 + this.rand() * 3.5,
          color: state.map.ambientParticleColor,
          alpha: 0.38 + this.rand() * 0.42,
          kind,
          drag: 0.992,
          gravityScale: kind === 'droplet' ? 0.35 : isRising ? -0.04 : kind === 'leaf' ? 0.03 : -0.01,
          additive: kind !== 'leaf',
        });
      }
    }

    const dragPow = safeDt * 60;
    for (let i = 0; i < this.pool.length; i += 1) {
      const p = this.pool[i];
      if (!p.active) continue;

      p.life -= safeDt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }

      // Wind coupling for light drifting particle types.
      if (
        p.kind === 'leaf' ||
        p.kind === 'spore' ||
        p.kind === 'bubble' ||
        p.kind === 'ember' ||
        p.kind === 'confetti' ||
        p.kind === 'smoke' ||
        p.kind === 'droplet'
      ) {
        const w = sampleWind(p.x, p.y, time, storm);
        const windScale =
          p.kind === 'leaf' ? 92 : p.kind === 'spore' ? 58 : p.kind === 'confetti' ? 78 : p.kind === 'bubble' ? 52 : p.kind === 'ember' ? 68 : 34;
        p.vx += w.x * windScale * safeDt;
        p.vy += w.y * windScale * safeDt;
      }

      p.vy += gravity * p.gravityScale * safeDt;

      const damp = p.drag ** dragPow;
      p.vx *= damp;
      p.vy *= damp;

      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.rotation += p.vRot * safeDt;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    emissiveCtx?: CanvasRenderingContext2D | null,
  ): void {
    for (let i = 0; i < this.pool.length; i += 1) {
      const p = this.pool[i];
      if (!p.active) continue;

      const lifeFrac = Math.max(0, Math.min(1, p.life / p.maxLife));
      const fadeIn = lifeFrac > 0.85 ? (1 - lifeFrac) / 0.15 : 1;
      const alpha = p.alpha * lifeFrac * fadeIn;
      if (alpha <= 0.01) continue;

      this.drawParticle(ctx, p, lifeFrac, alpha, false);
      if (emissiveCtx && p.additive && p.kind !== 'smoke') {
        this.drawParticle(emissiveCtx, p, lifeFrac, alpha * 0.88, true);
      }
    }
  }

  private drawParticle(
    ctx: CanvasRenderingContext2D,
    p: Particle,
    lifeFrac: number,
    alpha: number,
    emissive: boolean,
  ): void {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    if (p.additive && !emissive) {
      ctx.globalCompositeOperation = 'lighter';
    }

    switch (p.kind) {
      case 'spark': {
        const ang = Math.atan2(p.vy, p.vx);
        const speed = Math.hypot(p.vx, p.vy);
        const len = Math.max(p.size * 1.4, Math.min(34, p.size * 1.2 + speed * 0.045));
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.strokeStyle = p.color;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1.2, p.size * (0.45 + lifeFrac * 0.35));
        ctx.beginPath();
        ctx.moveTo(-len * 0.65, 0);
        ctx.lineTo(len * 0.35, 0);
        ctx.stroke();
        if (!emissive) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(0.8, p.size * 0.22);
          ctx.beginPath();
          ctx.moveTo(-len * 0.18, 0);
          ctx.lineTo(len * 0.35, 0);
          ctx.stroke();
        }
        break;
      }

      case 'glow': {
        const r = Math.max(1, p.size * (0.65 + (1 - lifeFrac) * 0.75));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, emissive ? p.color : '#ffffff');
        g.addColorStop(0.35, p.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'spore': {
        const r = Math.max(1, p.size);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * (emissive ? 1.85 : 1.0), 0, Math.PI * 2);
        ctx.fill();
        if (!emissive) {
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = Math.min(1, alpha * 0.9);
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'ember': {
        const r = Math.max(1, p.size * (0.6 + lifeFrac * 0.6));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * (emissive ? 1.9 : 1.0), 0, Math.PI * 2);
        ctx.fill();
        if (!emissive) {
          ctx.fillStyle = '#fff8dc';
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'leaf': {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const s = p.size;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(-s * 1.15, 0);
        ctx.quadraticCurveTo(0, -s * 0.72, s * 1.15, 0);
        ctx.quadraticCurveTo(0, s * 0.72, -s * 1.15, 0);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-s * 0.8, 0);
        ctx.lineTo(s * 0.8, 0);
        ctx.stroke();
        break;
      }

      case 'ring': {
        const r = p.size * (0.55 + (1 - lifeFrac) * 3.1);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, (emissive ? 4.5 : 3.2) * lifeFrac);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'shard': {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const s = p.size * (0.6 + lifeFrac * 0.5);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.35);
        ctx.lineTo(s * 0.65, 0);
        ctx.lineTo(0, s * 1.35);
        ctx.lineTo(-s * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        if (!emissive) {
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        break;
      }

      case 'smoke': {
        const r = Math.max(2, p.size * (0.9 + (1 - lifeFrac) * 1.35));
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, alpha * 0.45);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'droplet': {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        const s = p.size;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(s * 1.4, 0);
        ctx.quadraticCurveTo(0, s * 0.85, -s * 1.1, 0);
        ctx.quadraticCurveTo(0, -s * 0.85, s * 1.4, 0);
        ctx.fill();
        break;
      }

      case 'card': {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const w = p.size * 1.25;
        const h = p.size * 1.75;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 2.5);
        ctx.fill();
        if (!emissive) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath();
          ctx.ellipse(0, 0, w * 0.34, h * 0.28, -0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'lightning': {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const len = p.size * 2.1;
        ctx.strokeStyle = emissive ? p.color : '#e8fbff';
        ctx.lineWidth = emissive ? 4.2 : 2.2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-len * 0.5, 0);
        ctx.lineTo(-len * 0.16, -len * 0.18);
        ctx.lineTo(len * 0.08, len * 0.16);
        ctx.lineTo(len * 0.5, -len * 0.05);
        ctx.stroke();
        break;
      }

      case 'confetti': {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const flip = Math.max(0.2, Math.abs(Math.cos(p.rotation * 1.7)));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.9, -p.size * 0.42 * flip, p.size * 1.8, p.size * 0.84 * flip);
        break;
      }

      case 'bubble': {
        const r = Math.max(2, p.size * (0.85 + Math.sin(p.life * 8) * 0.08));
        ctx.strokeStyle = p.color;
        ctx.lineWidth = emissive ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
        if (!emissive) {
          ctx.fillStyle = 'rgba(200, 245, 255, 0.18)';
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
          ctx.beginPath();
          ctx.arc(p.x - r * 0.34, p.y - r * 0.34, Math.max(1, r * 0.24), 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
    }

    ctx.restore();
  }
}
