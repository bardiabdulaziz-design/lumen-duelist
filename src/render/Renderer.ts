import { WORLD_HEIGHT, WORLD_WIDTH } from '../constants';
import { renderDomainBack, renderDomainCutIn, renderDomainFront } from '../domains/domainRenderer';
import type { CameraState, GameState, Vec2 } from '../types';
import { renderMeleeArc, renderProjectile } from '../weapons/weaponRenderer';
import { BackgroundRenderer } from './BackgroundRenderer';
import { BloomPipeline } from './BloomPipeline';
import { getActiveColorScript, hexToRgba } from './colorScripts';
import { ParticleSystem } from './ParticleSystem';
import { StickmanRenderer } from './StickmanRenderer';
import { TerrainRenderer } from './TerrainRenderer';

export interface WorldTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export class Renderer {
  public readonly particles: ParticleSystem;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly background: BackgroundRenderer;
  private readonly terrain: TerrainRenderer;
  private readonly stickman: StickmanRenderer;
  private readonly bloom: BloomPipeline;

  private cssWidth = 1280;
  private cssHeight = 720;
  private dpr = 1;
  private lastRenderMs = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context for Renderer.');
    }
    this.ctx = context;
    this.particles = new ParticleSystem(1500);
    this.background = new BackgroundRenderer();
    this.terrain = new TerrainRenderer();
    this.stickman = new StickmanRenderer();
    this.bloom = new BloomPipeline(this.cssWidth, this.cssHeight);

    const rect = canvas.getBoundingClientRect();
    this.resize(rect.width || window.innerWidth || 1280, rect.height || window.innerHeight || 720);
  }

  public resize(w: number, h: number, dpr?: number): void {
    const safeW = Math.max(1, Math.round(w));
    const safeH = Math.max(1, Math.round(h));
    // Cap DPR at 2 for silky 60fps iPadOS Safari performance.
    const nextDpr = Math.max(1, Math.min(2, dpr ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)));

    this.cssWidth = safeW;
    this.cssHeight = safeH;
    this.dpr = nextDpr;

    this.canvas.width = Math.round(safeW * nextDpr);
    this.canvas.height = Math.round(safeH * nextDpr);
    this.canvas.style.width = `${safeW}px`;
    this.canvas.style.height = `${safeH}px`;

    this.bloom.resize(safeW, safeH);
  }

  public getWorldTransform(state: GameState): WorldTransform {
    const worldW = state.map?.worldWidth || WORLD_WIDTH;
    const worldH = state.map?.worldHeight || WORLD_HEIGHT;
    const baseFit = Math.min(this.cssWidth / worldW, this.cssHeight / worldH);
    const scale = baseFit * Math.max(0.5, state.camera.zoom || 1);
    const offsetX = this.cssWidth * 0.5 + (state.camera.shakeX || 0) - state.camera.x * scale;
    const offsetY = this.cssHeight * 0.5 + (state.camera.shakeY || 0) - state.camera.y * scale;
    return {
      scale,
      offsetX,
      offsetY,
      width: this.cssWidth,
      height: this.cssHeight,
    };
  }

  public screenToWorld(clientX: number, clientY: number, camera: CameraState): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const baseFit = Math.min(this.cssWidth / WORLD_WIDTH, this.cssHeight / WORLD_HEIGHT);
    const scale = Math.max(0.0001, baseFit * Math.max(0.5, camera.zoom || 1));
    return {
      x: camera.x + (localX - this.cssWidth * 0.5 - (camera.shakeX || 0)) / scale,
      y: camera.y + (localY - this.cssHeight * 0.5 - (camera.shakeY || 0)) / scale,
    };
  }

  public render(state: GameState, _alpha = 1): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rawDt = this.lastRenderMs === 0 ? 1 / 60 : (nowMs - this.lastRenderMs) / 1000;
    this.lastRenderMs = nowMs;
    const frameDt = Math.max(0, Math.min(0.05, rawDt));

    // Smoothly auto-frame alive fighters (or drift gently during menu/setup).
    this.updateCamera(state, frameDt);

    // Advance particle pool smoothly (freeze on pause, micro-slow during hitstop).
    if (state.phase !== 'paused') {
      const pDt = state.hitstopTimer > 0 ? frameDt * 0.16 : frameDt;
      this.particles.update(pDt, state.time, state);
    }

    const ctx = this.ctx;
    const w = this.cssWidth;
    const h = this.cssHeight;
    const script = getActiveColorScript(state);

    // Begin frame in CSS-pixel coordinate space.
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);

    const emissiveCtx = this.bloom.beginEmissiveFrame();

    // 1. L0–L3 Parallax Background & volumetric God Rays.
    this.background.renderBackground(ctx, emissiveCtx, state, script, w, h, state.camera, state.time);

    // Synchronize identical world camera transform onto main & emissive contexts.
    const tf = this.getWorldTransform(state);
    ctx.save();
    ctx.translate(tf.offsetX, tf.offsetY);
    ctx.scale(tf.scale, tf.scale);

    if (emissiveCtx) {
      emissiveCtx.save();
      emissiveCtx.translate(tf.offsetX, tf.offsetY);
      emissiveCtx.scale(tf.scale, tf.scale);
    }

    // 2. Domain Expansion backdrop layer (barrier dome, monoliths, storm sky).
    renderDomainBack(ctx, state, false);
    if (emissiveCtx) renderDomainBack(emissiveCtx, state, true);

    // 3. L4 Terrain, platforms, rotating cage wheel, updrafts, animated fluids.
    this.terrain.renderTerrain(ctx, emissiveCtx, state, script, state.time);

    // 4. Active melee arcs & projectiles.
    for (let i = 0; i < state.meleeArcs.length; i += 1) {
      const arc = state.meleeArcs[i];
      renderMeleeArc(ctx, arc, state.time, false);
      if (emissiveCtx) renderMeleeArc(emissiveCtx, arc, state.time, true);
    }
    for (let i = 0; i < state.projectiles.length; i += 1) {
      const proj = state.projectiles[i];
      renderProjectile(ctx, proj, state.time, false);
      if (emissiveCtx) renderProjectile(emissiveCtx, proj, state.time, true);
    }

    // 5. Stickmen, Verlet scarves, accessories, weapons, status VFX & HP pills.
    this.stickman.renderPlayers(ctx, emissiveCtx, state, state.time);

    // 6. Wind-coupled particles (spores, sparks, cards, droplets, shards, rings, bubbles).
    this.particles.render(ctx, emissiveCtx);

    // 7. Domain Expansion foreground effects (dragons, drones, sharks, lightning pillars).
    renderDomainFront(ctx, state, false);
    if (emissiveCtx) renderDomainFront(emissiveCtx, state, true);

    // Restore world transforms back to screen space.
    ctx.restore();
    if (emissiveCtx) emissiveCtx.restore();

    // 8. L5 Foreground framing silhouettes (Domain Expansion only for clean daytime clarity).
    this.background.renderForeground(
      ctx,
      script,
      w,
      h,
      state.camera,
      state.time,
      state.windMultiplier || 1,
      state.activeDomain !== null,
    );

    // 9. Crisp minimal accent bloom in normal play; dramatic radiant bloom during Domains!
    const bloomIntensity = state.activeDomain ? 0.92 : 0.18;
    this.bloom.composite(ctx, w, h, bloomIntensity, state.settings.reducedMotion);

    // 10. Dramatic radial vignette only during Domain Expansion + crisp activation flash.
    this.drawVignetteAndFlash(ctx, w, h, script.skyTop, state);

    // 11. JJK crisp screen-space Domain Expansion cut-in banner (kept razor sharp, un-bloomed!).
    renderDomainCutIn(ctx, state, w, h);
  }

  private updateCamera(state: GameState, dt: number): void {
    const cam = state.camera;
    const worldW = state.map?.worldWidth || WORLD_WIDTH;
    const worldH = state.map?.worldHeight || WORLD_HEIGHT;

    if (state.phase === 'menu' || state.phase === 'setup') {
      // Gentle scenic breathing drift over the living Ori arena behind menus.
      const driftX = state.settings.reducedMotion ? 0 : Math.sin(state.time * 0.28) * 52;
      const driftY = state.settings.reducedMotion ? 0 : Math.cos(state.time * 0.21) * 18;
      cam.targetX = worldW * 0.5 + driftX;
      cam.targetY = worldH * 0.48 + driftY;
      cam.targetZoom = 1.04;
    } else {
      const alive = state.players.filter((p) => p.alive);
      if (alive.length > 0) {
        let minX = alive[0].x;
        let maxX = alive[0].x;
        let minY = alive[0].y;
        let maxY = alive[0].y;
        for (let i = 1; i < alive.length; i += 1) {
          const p = alive[i];
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }

        const spanX = maxX - minX + 440;
        const spanY = maxY - minY + 340;
        const fitX = worldW / Math.max(400, spanX);
        const fitY = worldH / Math.max(260, spanY);
        const clampedZoom = Math.max(0.68, Math.min(1.18, Math.min(fitX, fitY)));

        cam.targetZoom = clampedZoom;
        cam.targetX = (minX + maxX) * 0.5;
        cam.targetY = (minY + maxY) * 0.5 - 24;

        // Soft clamp target inside world bounds so camera never frames empty abyss needlessly.
        const maxOffsetX = worldW * 0.26;
        const maxOffsetY = worldH * 0.22;
        cam.targetX = Math.max(worldW * 0.5 - maxOffsetX, Math.min(worldW * 0.5 + maxOffsetX, cam.targetX));
        cam.targetY = Math.max(worldH * 0.48 - maxOffsetY, Math.min(worldH * 0.54 + maxOffsetY, cam.targetY));
      } else {
        cam.targetX = worldW * 0.5;
        cam.targetY = worldH * 0.5;
        cam.targetZoom = 1.0;
      }
    }

    const smooth = 1 - Math.exp(-Math.max(0, dt) * 6.5);
    cam.x += (cam.targetX - cam.x) * smooth;
    cam.y += (cam.targetY - cam.y) * smooth;
    cam.zoom += (cam.targetZoom - cam.zoom) * smooth;

    // Gentle clamp guard.
    if (!Number.isFinite(cam.x)) cam.x = worldW * 0.5;
    if (!Number.isFinite(cam.y)) cam.y = worldH * 0.5;
    if (!Number.isFinite(cam.zoom) || cam.zoom < 0.5) cam.zoom = 1.0;
  }

  private drawVignetteAndFlash(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    skyTop: string,
    state: GameState,
  ): void {
    if (state.activeDomain) {
      const outerR = Math.hypot(w, h) * 0.56;
      const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, outerR * 0.42, w * 0.5, h * 0.5, outerR);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, hexToRgba(skyTop, 0.48));
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
    }

    if (state.prevDomainFlash > 0.01) {
      const flashAlpha = Math.min(
        state.settings.reducedMotion ? 0.22 : 0.48,
        state.prevDomainFlash * (state.settings.reducedMotion ? 0.35 : 0.65),
      );
      ctx.fillStyle = hexToRgba('#e8fbff', flashAlpha);
      ctx.fillRect(0, 0, w, h);
    }
  }
}
