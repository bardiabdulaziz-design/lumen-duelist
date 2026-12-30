/**
 * Fast half/quarter-resolution offscreen additive emissive bloom pipeline.
 * Avoids expensive full-screen CSS `ctx.filter = blur(...)` which stalls iPadOS Safari WebKit.
 */
export class BloomPipeline {
  private emissiveCanvas: HTMLCanvasElement | null = null;
  private emissiveCtx: CanvasRenderingContext2D | null = null;
  private blurCanvasA: HTMLCanvasElement | null = null;
  private blurCtxA: CanvasRenderingContext2D | null = null;
  private blurCanvasB: HTMLCanvasElement | null = null;
  private blurCtxB: CanvasRenderingContext2D | null = null;

  private cssWidth = 1;
  private cssHeight = 1;
  private halfW = 1;
  private halfH = 1;
  private quarterW = 1;
  private quarterH = 1;
  private enabled = false;

  constructor(width = 1280, height = 720) {
    if (typeof document !== 'undefined') {
      this.emissiveCanvas = document.createElement('canvas');
      this.emissiveCtx = this.emissiveCanvas.getContext('2d');
      this.blurCanvasA = document.createElement('canvas');
      this.blurCtxA = this.blurCanvasA.getContext('2d');
      this.blurCanvasB = document.createElement('canvas');
      this.blurCtxB = this.blurCanvasB.getContext('2d');
      this.enabled = Boolean(this.emissiveCtx && this.blurCtxA && this.blurCtxB);
      this.resize(width, height);
    }
  }

  public resize(width: number, height: number): void {
    this.cssWidth = Math.max(1, Math.round(width));
    this.cssHeight = Math.max(1, Math.round(height));
    if (!this.enabled || !this.emissiveCanvas || !this.blurCanvasA || !this.blurCanvasB) {
      return;
    }

    // Half-res crisp emissive capture + quarter-res soft spread buffers.
    this.halfW = Math.max(1, Math.min(960, Math.round(this.cssWidth * 0.5)));
    this.halfH = Math.max(1, Math.min(540, Math.round(this.cssHeight * 0.5)));
    this.quarterW = Math.max(1, Math.min(480, Math.round(this.halfW * 0.5)));
    this.quarterH = Math.max(1, Math.min(270, Math.round(this.halfH * 0.5)));

    this.emissiveCanvas.width = this.halfW;
    this.emissiveCanvas.height = this.halfH;
    this.blurCanvasA.width = this.quarterW;
    this.blurCanvasA.height = this.quarterH;
    this.blurCanvasB.width = this.quarterW;
    this.blurCanvasB.height = this.quarterH;
  }

  public beginEmissiveFrame(): CanvasRenderingContext2D | null {
    if (!this.enabled || !this.emissiveCtx) return null;
    const ctx = this.emissiveCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.halfW, this.halfH);

    // Map logical CSS coordinates (cssWidth x cssHeight) directly onto half-res emissive buffer
    // so callers can share the exact same world transform math as the main canvas.
    ctx.setTransform(this.halfW / this.cssWidth, 0, 0, this.halfH / this.cssHeight, 0, 0);
    return ctx;
  }

  public getContext(): CanvasRenderingContext2D | null {
    return this.emissiveCtx;
  }

  public composite(
    targetCtx: CanvasRenderingContext2D,
    width: number,
    height: number,
    intensity = 0.85,
    reducedMotion = false,
  ): void {
    if (
      !this.enabled ||
      !this.emissiveCanvas ||
      !this.blurCanvasA ||
      !this.blurCtxA ||
      !this.blurCanvasB ||
      !this.blurCtxB
    ) {
      return;
    }

    const effective = reducedMotion ? Math.min(intensity, 0.42) : intensity;
    if (effective <= 0.01) return;

    const aCtx = this.blurCtxA;
    const bCtx = this.blurCtxB;
    const qw = this.quarterW;
    const qh = this.quarterH;

    // Pass 1: downsample half-res emissive canvas onto quarter-res A with bilinear smoothing.
    aCtx.setTransform(1, 0, 0, 1, 0, 0);
    aCtx.globalCompositeOperation = 'source-over';
    aCtx.globalAlpha = 1;
    aCtx.clearRect(0, 0, qw, qh);
    aCtx.imageSmoothingEnabled = true;
    aCtx.imageSmoothingQuality = 'high';
    aCtx.drawImage(this.emissiveCanvas, 0, 0, qw, qh);

    // Pass 2: 8-direction isotropic ring blur A -> B (prevents + cross bias on circular orbs).
    bCtx.setTransform(1, 0, 0, 1, 0, 0);
    bCtx.globalCompositeOperation = 'source-over';
    bCtx.globalAlpha = 1;
    bCtx.clearRect(0, 0, qw, qh);
    bCtx.imageSmoothingEnabled = true;
    bCtx.imageSmoothingQuality = 'high';
    bCtx.globalCompositeOperation = 'lighter';
    bCtx.globalAlpha = 0.175;
    const r1 = 2.1;
    const d1 = r1 * 0.7071;
    bCtx.drawImage(this.blurCanvasA, -r1, 0, qw, qh);
    bCtx.drawImage(this.blurCanvasA, r1, 0, qw, qh);
    bCtx.drawImage(this.blurCanvasA, 0, -r1, qw, qh);
    bCtx.drawImage(this.blurCanvasA, 0, r1, qw, qh);
    bCtx.drawImage(this.blurCanvasA, -d1, -d1, qw, qh);
    bCtx.drawImage(this.blurCanvasA, d1, -d1, qw, qh);
    bCtx.drawImage(this.blurCanvasA, -d1, d1, qw, qh);
    bCtx.drawImage(this.blurCanvasA, d1, d1, qw, qh);

    // Pass 3: wide 8-direction velvet halo B -> A.
    aCtx.globalCompositeOperation = 'lighter';
    aCtx.globalAlpha = 0.135;
    const r2 = 4.4;
    const d2 = r2 * 0.7071;
    aCtx.drawImage(this.blurCanvasB, -r2, 0, qw, qh);
    aCtx.drawImage(this.blurCanvasB, r2, 0, qw, qh);
    aCtx.drawImage(this.blurCanvasB, 0, -r2, qw, qh);
    aCtx.drawImage(this.blurCanvasB, 0, r2, qw, qh);
    aCtx.drawImage(this.blurCanvasB, -d2, -d2, qw, qh);
    aCtx.drawImage(this.blurCanvasB, d2, -d2, qw, qh);
    aCtx.drawImage(this.blurCanvasB, -d2, d2, qw, qh);
    aCtx.drawImage(this.blurCanvasB, d2, d2, qw, qh);

    // Final composite onto main canvas (assumed to be in screen CSS-pixel space).
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'lighter';
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.imageSmoothingQuality = 'high';

    // Tight radiant core glow from half-res emissive buffer.
    targetCtx.globalAlpha = Math.min(1, effective * 0.52);
    targetCtx.drawImage(this.emissiveCanvas, 0, 0, width, height);

    // Wide velvety bioluminescent halo from multi-pass quarter-res buffer.
    targetCtx.globalAlpha = Math.min(1, effective * 0.62);
    targetCtx.drawImage(this.blurCanvasA, 0, 0, width, height);

    targetCtx.restore();
  }
}
