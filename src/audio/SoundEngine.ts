import { WORLD_WIDTH } from '../constants';
import type { MapId, SoundEvent, SoundEventType } from '../types';

type AudioCtxCtor = typeof AudioContext;

interface AmbientPalette {
  droneFreqs: [number, number];
  scale: number[];
  intervalMin: number;
  intervalMax: number;
}

const AMBIENT_PALETTES: Record<MapId, AmbientPalette> = {
  nibel_canopy: {
    droneFreqs: [146.83, 220.0], // D3, A3
    scale: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25], // D minor/F pentatonic
    intervalMin: 1900,
    intervalMax: 3200,
  },
  moonlit_lagoon: {
    droneFreqs: [164.81, 246.94], // E3, B3
    scale: [329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99],
    intervalMin: 1700,
    intervalMax: 3000,
  },
  astral_sanctuary: {
    droneFreqs: [110.0, 164.81], // A2, E3
    scale: [440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5],
    intervalMin: 1800,
    intervalMax: 3300,
  },
  frostpeak_crossing: {
    droneFreqs: [185.0, 277.18], // F#3, C#4
    scale: [369.99, 440.0, 493.88, 554.37, 659.25, 739.99, 880.0],
    intervalMin: 2100,
    intervalMax: 3500,
  },
  skybridge_caravan: {
    droneFreqs: [196.0, 293.66], // G3, D4
    scale: [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0],
    intervalMin: 1650,
    intervalMax: 2900,
  },
  kuros_caldera: {
    droneFreqs: [130.81, 196.0], // C3, G3
    scale: [261.63, 311.13, 349.23, 392.0, 466.16, 523.25],
    intervalMin: 2200,
    intervalMax: 3600,
  },
};

const THROTTLE_MS: Partial<Record<SoundEventType, number>> = {
  water_spray: 45,
  water_splash: 75,
  burn: 90,
  hazard_hit: 95,
  hit_light: 28,
  hit_heavy: 35,
  card_flip: 30,
  land: 45,
};

function getAudioContextConstructor(): AudioCtxCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: AudioCtxCtor;
    webkitAudioContext?: AudioCtxCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private htmlAudioUnlocked = false;
  private silentAudioEl: HTMLAudioElement | null = null;

  private sfxVolume = 0.7;
  private ambientVolume = 0.35;
  private lastPlayTimes = new Map<string, number>();

  private ambientActive = false;
  private ambientMapId: MapId = 'nibel_canopy';
  private ambientTimeout: ReturnType<typeof setTimeout> | null = null;
  private ambientDroneNodes: AudioNode[] = [];
  private ambientDroneGains: GainNode[] = [];
  private disposed = false;

  isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  private ensureAmbientStarted(): void {
    if (
      !this.disposed &&
      this.ambientActive &&
      this.ctx?.state === 'running' &&
      this.ambientDroneNodes.length === 0
    ) {
      this.buildAmbientBed(this.ambientMapId);
      this.scheduleAmbientNote();
    }
  }

  unlock(): void {
    if (this.disposed) return;

    // 1. iPadOS 17+ WebKit AudioSession playback routing (bypasses Silent Switch)
    if (typeof navigator !== 'undefined') {
      const nav = navigator as unknown as { audioSession?: { type?: string } };
      if (nav.audioSession) {
        try {
          nav.audioSession.type = 'playback';
        } catch {
          /* ignore */
        }
      }
    }

    // 2. Unlock iPad/iOS WebKit hardware audio path via a silent inline WAV element
    if (!this.htmlAudioUnlocked && typeof Audio !== 'undefined') {
      try {
        if (!this.silentAudioEl) {
          const el = new Audio(SILENT_WAV_DATA_URI);
          el.setAttribute('playsinline', 'true');
          (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
          el.preload = 'auto';
          el.volume = 0.01;
          this.silentAudioEl = el;
        }
        const p = this.silentAudioEl.play();
        if (p && typeof p.then === 'function') {
          void p
            .then(() => {
              this.htmlAudioUnlocked = true;
            })
            .catch(() => {});
        }
      } catch {
        // Ignore if environment forbids HTMLAudioElement playback
      }
    }

    // 3. Create AudioContext / webkitAudioContext if missing and wire statechange listener
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return;

    if (!this.ctx) {
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }

      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 18;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.14;
      limiter.connect(this.ctx.destination);
      this.masterLimiter = limiter;

      const sfxGain = this.ctx.createGain();
      sfxGain.gain.value = this.sfxVolume;
      sfxGain.connect(limiter);
      this.sfxGain = sfxGain;

      const ambientGain = this.ctx.createGain();
      ambientGain.gain.value = this.ambientVolume * 0.45;
      ambientGain.connect(limiter);
      this.ambientGain = ambientGain;

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);

      const onStateChange = () => {
        this.ensureAmbientStarted();
      };
      try {
        if (typeof this.ctx.addEventListener === 'function') {
          this.ctx.addEventListener('statechange', onStateChange);
        } else {
          this.ctx.onstatechange = onStateChange;
        }
      } catch {
        // Ignore if statechange listener registration is unsupported
      }
    }

    // 4. Resume both 'suspended' and iPadOS 'interrupted' states
    if (this.ctx.state !== 'running') {
      void this.ctx
        .resume()
        .then(() => {
          this.ensureAmbientStarted();
        })
        .catch(() => {});
    }

    // 5. Play a 1-sample silent buffer to reliably unlock audio output on iOS/iPadOS Safari
    try {
      const silent = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = silent;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // Ignore if environment forbids immediate buffer playback
    }

    // 6. Start ambient bed immediately if already running and needed
    this.ensureAmbientStarted();
  }

  setVolumes(sfx: number, ambient: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, Number.isFinite(sfx) ? sfx : 0.7));
    this.ambientVolume = Math.max(0, Math.min(1, Number.isFinite(ambient) ? ambient : 0.35));

    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
    }
    if (this.ctx && this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(this.ambientVolume * 0.45, this.ctx.currentTime, 0.08);
    }
  }

  play(event: SoundEvent): void {
    if (this.disposed || this.sfxVolume <= 0.001) return;
    if (!this.ctx || !this.sfxGain) return;
    if (this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
      return;
    }

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minGap = THROTTLE_MS[event.type] ?? 18;
    const prevMs = this.lastPlayTimes.get(event.type) ?? -Infinity;
    if (nowMs - prevMs < minGap) return;
    this.lastPlayTimes.set(event.type, nowMs);

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const vol = Math.max(0.01, Math.min(1.8, event.volume ?? 1));
    const basePitch = Math.max(0.35, Math.min(2.8, event.pitch ?? 1));
    const out = this.createEventBus(ctx, event.x, vol);

    try {
      switch (event.type) {
        case 'jump':
          this.synthJump(ctx, out, now, basePitch, false);
          break;
        case 'double_jump':
          this.synthJump(ctx, out, now, basePitch, true);
          break;
        case 'land':
          this.synthLand(ctx, out, now, basePitch);
          break;
        case 'hit_light':
          this.synthHitLight(ctx, out, now, basePitch);
          break;
        case 'hit_heavy':
          this.synthHitHeavy(ctx, out, now, basePitch);
          break;
        case 'ko':
          this.synthKO(ctx, out, now, basePitch);
          break;
        case 'swing':
          this.synthNoiseSweep(ctx, out, now, 380 * basePitch, 1380 * basePitch, 0.14, 0.24, 1.8);
          break;
        case 'throw':
          this.synthNoiseSweep(ctx, out, now, 680 * basePitch, 2100 * basePitch, 0.12, 0.2, 2.2);
          break;
        case 'bow_release':
          this.synthBowRelease(ctx, out, now, basePitch);
          break;
        case 'shield_clang':
          this.synthShieldClang(ctx, out, now, basePitch);
          break;
        case 'lightning':
          this.synthLightning(ctx, out, now, basePitch);
          break;
        case 'thunder':
          this.synthThunder(ctx, out, now, basePitch);
          break;
        case 'explosion':
          this.synthExplosion(ctx, out, now, basePitch);
          break;
        case 'portal':
          this.synthPortal(ctx, out, now, basePitch);
          break;
        case 'water_splash':
          this.synthWaterSplash(ctx, out, now, basePitch);
          break;
        case 'water_spray':
          this.synthNoiseSweep(ctx, out, now, 1600 * basePitch, 2900 * basePitch, 0.08, 0.1, 1.2);
          break;
        case 'ice_freeze':
          this.synthIceFreeze(ctx, out, now, basePitch);
          break;
        case 'burn':
          this.synthBurn(ctx, out, now, basePitch, false);
          break;
        case 'hazard_hit':
          this.synthBurn(ctx, out, now, basePitch, true);
          break;
        case 'card_flip':
          this.synthCardFlip(ctx, out, now, basePitch);
          break;
        case 'laser':
          this.synthLaser(ctx, out, now, basePitch);
          break;
        case 'ring_chime':
          this.synthRingChime(ctx, out, now, basePitch);
          break;
        case 'construct':
          this.synthConstruct(ctx, out, now, basePitch);
          break;
        case 'domain_expand':
          this.synthDomainExpand(ctx, out, now, basePitch);
          break;
        case 'domain_clash':
          this.synthDomainClash(ctx, out, now, basePitch);
          break;
        case 'domain_end':
          this.synthDomainEnd(ctx, out, now, basePitch);
          break;
        case 'snap':
          this.synthSnap(ctx, out, now, basePitch);
          break;
        case 'countdown_tick':
          this.synthBell(ctx, out, now, 587.33 * basePitch, 0.24, 0.18);
          break;
        case 'round_start':
          this.synthChord(
            ctx,
            out,
            now,
            [523.25 * basePitch, 783.99 * basePitch, 1046.5 * basePitch],
            0.055,
            0.65,
            0.2,
            'triangle'
          );
          break;
        case 'victory':
          this.synthChord(
            ctx,
            out,
            now,
            [
              523.25 * basePitch,
              659.25 * basePitch,
              783.99 * basePitch,
              987.77 * basePitch,
              1174.66 * basePitch,
              1567.98 * basePitch,
            ],
            0.075,
            1.45,
            0.18,
            'triangle'
          );
          break;
        case 'ui_click':
          this.synthTone(ctx, out, now, 680 * basePitch, 940 * basePitch, 0.048, 0.12, 'sine');
          break;
        default:
          this.synthTone(ctx, out, now, 480 * basePitch, 620 * basePitch, 0.08, 0.1, 'triangle');
          break;
      }
    } catch {
      // Never allow Web Audio scheduling quirks to interrupt gameplay
    }
  }

  startAmbient(mapId: MapId = 'nibel_canopy'): void {
    if (this.disposed) return;
    const changedMap = this.ambientMapId !== mapId;
    this.ambientMapId = mapId;
    this.ambientActive = true;

    if (!this.ctx || !this.ambientGain) return;
    if (this.ctx.state !== 'running') {
      if (changedMap) {
        this.teardownAmbientNodes();
      }
      return;
    }
    if (changedMap || this.ambientDroneNodes.length === 0) {
      this.teardownAmbientNodes();
      this.buildAmbientBed(mapId);
    }
    this.clearAmbientTimer();
    this.scheduleAmbientNote();
  }

  stopAmbient(): void {
    this.ambientActive = false;
    this.clearAmbientTimer();
    this.teardownAmbientNodes();
  }

  dispose(): void {
    this.disposed = true;
    this.stopAmbient();
    if (this.silentAudioEl) {
      try {
        this.silentAudioEl.pause();
      } catch {
        // Ignore
      }
      this.silentAudioEl = null;
      this.htmlAudioUnlocked = false;
    }
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.sfxGain = null;
      this.ambientGain = null;
      this.masterLimiter = null;
      this.noiseBuffer = null;
      void ctx.close().catch(() => {});
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createEventBus(ctx: AudioContext, worldX: number | undefined, volume: number): AudioNode {
    const gain = ctx.createGain();
    gain.gain.value = volume;

    if (
      typeof worldX === 'number' &&
      Number.isFinite(worldX) &&
      typeof ctx.createStereoPanner === 'function'
    ) {
      try {
        const panner = ctx.createStereoPanner();
        const norm = (worldX / WORLD_WIDTH) * 2 - 1;
        panner.pan.value = Math.max(-0.65, Math.min(0.65, norm * 0.65));
        gain.connect(panner);
        panner.connect(this.sfxGain!);
      } catch {
        gain.connect(this.sfxGain!);
      }
    } else {
      gain.connect(this.sfxGain!);
    }
    return gain;
  }

  private jitter(spread = 0.045): number {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  private synthTone(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    startFreq: number,
    endFreq: number,
    dur: number,
    peak: number,
    type: OscillatorType
  ): void {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + Math.min(0.008, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private synthNoiseSweep(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    startFreq: number,
    endFreq: number,
    dur: number,
    peak: number,
    q: number,
    filterType: BiquadFilterType = 'bandpass'
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, startFreq), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + Math.min(0.014, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.45, dur + 0.03);
    src.stop(now + dur + 0.04);
  }

  private synthBell(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    freq: number,
    dur: number,
    peak: number
  ): void {
    this.synthTone(ctx, out, now, freq, freq * 0.996, dur, peak, 'sine');
    this.synthTone(ctx, out, now, freq * 2.0, freq * 1.99, dur * 0.55, peak * 0.32, 'triangle');
  }

  private synthChord(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    freqs: number[],
    stagger: number,
    dur: number,
    peak: number,
    type: OscillatorType
  ): void {
    freqs.forEach((f, i) => {
      const start = now + i * stagger;
      this.synthTone(ctx, out, start, f, f * 0.998, dur, peak, type);
      this.synthTone(ctx, out, start, f * 2, f * 1.995, dur * 0.5, peak * 0.22, 'sine');
    });
  }

  private synthJump(ctx: AudioContext, out: AudioNode, now: number, p: number, isDouble: boolean): void {
    const j = this.jitter(0.04) * p;
    if (isDouble) {
      this.synthTone(ctx, out, now, 440 * j, 960 * j, 0.16, 0.16, 'triangle');
      this.synthTone(ctx, out, now, 660 * j, 1320 * j, 0.18, 0.09, 'sine');
      this.synthNoiseSweep(ctx, out, now, 1100 * j, 2800 * j, 0.12, 0.1, 1.5, 'highpass');
    } else {
      this.synthTone(ctx, out, now, 250 * j, 580 * j, 0.13, 0.15, 'sine');
      this.synthNoiseSweep(ctx, out, now, 550 * j, 1500 * j, 0.09, 0.08, 1.6);
    }
  }

  private synthLand(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.06) * p;
    this.synthTone(ctx, out, now, 130 * j, 46 * j, 0.11, 0.22, 'sine');
    this.synthNoiseSweep(ctx, out, now, 280 * j, 120 * j, 0.06, 0.09, 1.0, 'lowpass');
  }

  private synthHitLight(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.07) * p;
    this.synthTone(ctx, out, now, 240 * j, 85 * j, 0.09, 0.26, 'triangle');
    this.synthNoiseSweep(ctx, out, now, 1500 * j, 420 * j, 0.065, 0.24, 1.4);
  }

  private synthHitHeavy(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.05) * p;
    this.synthTone(ctx, out, now, 170 * j, 40 * j, 0.24, 0.42, 'sine');
    this.synthTone(ctx, out, now, 320 * j, 95 * j, 0.16, 0.2, 'sawtooth');
    this.synthNoiseSweep(ctx, out, now, 1200 * j, 220 * j, 0.16, 0.34, 1.1);
  }

  private synthKO(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    this.synthTone(ctx, out, now, 135 * p, 30 * p, 0.65, 0.5, 'sine');
    this.synthNoiseSweep(ctx, out, now, 950 * p, 140 * p, 0.45, 0.32, 0.8, 'lowpass');
    this.synthBell(ctx, out, now, 587.33 * p, 0.75, 0.18);
    this.synthBell(ctx, out, now + 0.08, 440.0 * p, 0.85, 0.18);
    this.synthBell(ctx, out, now + 0.18, 293.66 * p, 1.1, 0.2);
  }

  private synthBowRelease(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.04) * p;
    this.synthTone(ctx, out, now, 330 * j, 155 * j, 0.12, 0.18, 'triangle');
    this.synthNoiseSweep(ctx, out, now, 1800 * j, 3400 * j, 0.08, 0.14, 2.0, 'bandpass');
  }

  private synthShieldClang(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.03) * p;
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const g = ctx.createGain();

    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(860 * j, now);
    carrier.frequency.exponentialRampToValueAtTime(815 * j, now + 0.58);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(1320 * j, now);
    modGain.gain.setValueAtTime(480 * j, now);
    modGain.gain.exponentialRampToValueAtTime(18, now + 0.38);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(g);
    g.connect(out);
    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 0.64);
    mod.stop(now + 0.64);

    // Shimmering vibranium overtone ring
    this.synthTone(ctx, out, now, 2110 * j, 2060 * j, 0.45, 0.11, 'sine');
    this.synthNoiseSweep(ctx, out, now, 2400 * j, 950 * j, 0.06, 0.18, 2.5);
  }

  private synthLightning(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.06) * p;
    this.synthNoiseSweep(ctx, out, now, 3200 * j, 700 * j, 0.18, 0.28, 1.5, 'bandpass');
    this.synthTone(ctx, out, now, 2200 * j, 420 * j, 0.14, 0.16, 'sawtooth');
    this.synthTone(ctx, out, now, 110 * j, 48 * j, 0.2, 0.24, 'sine');
  }

  private synthThunder(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    this.synthNoiseSweep(ctx, out, now, 260 * p, 62 * p, 1.15, 0.42, 0.7, 'lowpass');
    this.synthTone(ctx, out, now, 92 * p, 34 * p, 0.9, 0.36, 'sine');
  }

  private synthExplosion(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.05) * p;
    this.synthTone(ctx, out, now, 125 * j, 30 * j, 0.45, 0.48, 'sine');
    this.synthNoiseSweep(ctx, out, now, 1180 * j, 120 * j, 0.52, 0.38, 0.9, 'lowpass');
  }

  private synthPortal(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const freqs = [329.63, 493.88, 659.25, 739.99];
    freqs.forEach((f, idx) => {
      this.synthTone(
        ctx,
        out,
        now + idx * 0.02,
        f * 0.78 * p,
        f * 1.15 * p,
        0.42,
        0.09,
        idx % 2 === 0 ? 'sine' : 'triangle'
      );
    });
    this.synthNoiseSweep(ctx, out, now, 620 * p, 2200 * p, 0.34, 0.1, 2.4);
  }

  private synthWaterSplash(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.08) * p;
    this.synthNoiseSweep(ctx, out, now, 420 * j, 1850 * j, 0.24, 0.22, 1.3);
    this.synthTone(ctx, out, now, 320 * j, 740 * j, 0.09, 0.08, 'sine');
    this.synthTone(ctx, out, now + 0.05, 480 * j, 960 * j, 0.08, 0.07, 'sine');
  }

  private synthIceFreeze(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    this.synthChord(
      ctx,
      out,
      now,
      [1318.5 * p, 1760 * p, 2093 * p, 2637 * p],
      0.024,
      0.34,
      0.09,
      'triangle'
    );
    this.synthNoiseSweep(ctx, out, now, 2800 * p, 4800 * p, 0.12, 0.09, 3.0, 'highpass');
  }

  private synthBurn(ctx: AudioContext, out: AudioNode, now: number, p: number, heavy: boolean): void {
    const j = this.jitter(0.08) * p;
    this.synthNoiseSweep(ctx, out, now, 1800 * j, 3600 * j, heavy ? 0.18 : 0.12, heavy ? 0.22 : 0.14, 1.4, 'highpass');
    if (heavy) {
      this.synthTone(ctx, out, now, 185 * j, 78 * j, 0.18, 0.24, 'sawtooth');
    }
  }

  private synthCardFlip(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.07) * p;
    this.synthNoiseSweep(ctx, out, now, 2400 * j, 4200 * j, 0.044, 0.22, 2.2, 'highpass');
    this.synthTone(ctx, out, now, 780 * j, 1280 * j, 0.048, 0.08, 'triangle');
  }

  private synthLaser(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.04) * p;
    this.synthTone(ctx, out, now, 1480 * j, 280 * j, 0.2, 0.18, 'sawtooth');
    this.synthTone(ctx, out, now, 740 * j, 140 * j, 0.2, 0.14, 'sine');
    this.synthNoiseSweep(ctx, out, now, 1900 * j, 620 * j, 0.12, 0.09, 2.2);
  }

  private synthRingChime(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    const j = this.jitter(0.03) * p;
    this.synthTone(ctx, out, now, 1046.5 * j, 1042 * j, 0.48, 0.14, 'sine');
    this.synthTone(ctx, out, now, 1567.98 * j, 1560 * j, 0.42, 0.1, 'triangle');
    this.synthTone(ctx, out, now, 2637 * j, 2625 * j, 0.28, 0.055, 'sine');
  }

  private synthConstruct(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    this.synthChord(
      ctx,
      out,
      now,
      [523.25 * p, 783.99 * p, 1174.66 * p],
      0.018,
      0.42,
      0.11,
      'triangle'
    );
    this.synthNoiseSweep(ctx, out, now, 900 * p, 2600 * p, 0.18, 0.08, 3.0);
  }

  private synthDomainExpand(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    // Deep JJK-inspired sub-bass drop
    this.synthTone(ctx, out, now, 118 * p, 29 * p, 1.35, 0.56, 'sine');
    this.synthTone(ctx, out, now, 236 * p, 58 * p, 0.9, 0.22, 'triangle');
    // Resonant bronze gong overtone cluster
    const gongFreqs = [110, 165, 224, 338, 512];
    gongFreqs.forEach((f, idx) => {
      this.synthTone(
        ctx,
        out,
        now + 0.03,
        f * p,
        f * 0.985 * p,
        1.55 - idx * 0.14,
        0.13 / (1 + idx * 0.35),
        idx % 2 === 0 ? 'sine' : 'triangle'
      );
    });
    // Rising-falling airy domain barrier swell
    this.synthNoiseSweep(ctx, out, now, 220 * p, 1450 * p, 0.42, 0.24, 1.2);
    this.synthNoiseSweep(ctx, out, now + 0.28, 1200 * p, 140 * p, 1.0, 0.2, 0.9, 'lowpass');
  }

  private synthDomainClash(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    this.synthTone(ctx, out, now, 140 * p, 32 * p, 0.75, 0.5, 'sine');
    this.synthShieldClang(ctx, out, now, 0.72 * p);
    this.synthShieldClang(ctx, out, now + 0.025, 1.08 * p);
    this.synthNoiseSweep(ctx, out, now, 2400 * p, 280 * p, 0.45, 0.3, 1.1);
  }

  private synthDomainEnd(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    this.synthChord(
      ctx,
      out,
      now,
      [1046.5 * p, 783.99 * p, 523.25 * p, 392.0 * p],
      0.06,
      0.85,
      0.09,
      'sine'
    );
    this.synthNoiseSweep(ctx, out, now, 1600 * p, 300 * p, 0.5, 0.09, 1.4, 'lowpass');
  }

  private synthSnap(ctx: AudioContext, out: AudioNode, now: number, p: number): void {
    // Razor-crisp finger snap transient
    this.synthNoiseSweep(ctx, out, now, 2200 * p, 1750 * p, 0.024, 0.55, 3.8);
    this.synthTone(ctx, out, now, 1180 * p, 420 * p, 0.032, 0.34, 'triangle');
    // Sub-bass vacuum suction right after the snap
    this.synthTone(ctx, out, now + 0.035, 36 * p, 108 * p, 0.24, 0.38, 'sine');
    this.synthTone(ctx, out, now + 0.28, 120 * p, 26 * p, 0.9, 0.44, 'sine');
    this.synthBell(ctx, out, now + 0.28, 880 * p, 1.1, 0.14);
  }

  private buildAmbientBed(mapId: MapId): void {
    if (!this.ctx || !this.ambientGain) return;
    const ctx = this.ctx;
    const pal = AMBIENT_PALETTES[mapId] ?? AMBIENT_PALETTES.nibel_canopy;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.7;

    const bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    bedGain.gain.linearRampToValueAtTime(0.22, ctx.currentTime + 2.2);

    filter.connect(bedGain);
    bedGain.connect(this.ambientGain);

    this.ambientDroneNodes.push(filter, bedGain);
    this.ambientDroneGains.push(bedGain);

    pal.droneFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = idx === 0 ? -4 : 4;

      const og = ctx.createGain();
      og.gain.value = idx === 0 ? 0.55 : 0.28;

      osc.connect(og);
      og.connect(filter);
      osc.start();
      this.ambientDroneNodes.push(osc, og);
    });
  }

  private scheduleAmbientNote(): void {
    this.clearAmbientTimer();
    if (!this.ambientActive || this.disposed) return;

    const pal = AMBIENT_PALETTES[this.ambientMapId] ?? AMBIENT_PALETTES.nibel_canopy;
    const delay =
      pal.intervalMin + Math.random() * (pal.intervalMax - pal.intervalMin);

    this.ambientTimeout = setTimeout(() => {
      if (!this.ambientActive || this.disposed) return;
      if (this.ctx && this.ambientGain && this.ctx.state === 'running' && this.ambientVolume > 0.01) {
        const noteFreq = pal.scale[Math.floor(Math.random() * pal.scale.length)];
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const lp = this.ctx.createBiquadFilter();

        osc.type = Math.random() > 0.45 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(noteFreq, now);
        lp.type = 'lowpass';
        lp.frequency.value = 1400;

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.14);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

        osc.connect(lp);
        lp.connect(g);
        g.connect(this.ambientGain);
        osc.start(now);
        osc.stop(now + 2.7);
      }
      this.scheduleAmbientNote();
    }, delay);
  }

  private clearAmbientTimer(): void {
    if (this.ambientTimeout !== null) {
      clearTimeout(this.ambientTimeout);
      this.ambientTimeout = null;
    }
  }

  private teardownAmbientNodes(): void {
    const ctx = this.ctx;
    const gains = this.ambientDroneGains;
    const nodes = this.ambientDroneNodes;
    this.ambientDroneGains = [];
    this.ambientDroneNodes = [];

    if (!ctx) return;
    const now = ctx.currentTime;
    for (const g of gains) {
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0.0001, now, 0.15);
      } catch {
        // Ignore stopped nodes
      }
    }

    if (nodes.length > 0) {
      setTimeout(() => {
        for (const n of nodes) {
          try {
            if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
              (n as OscillatorNode).stop();
            }
            n.disconnect();
          } catch {
            // Already stopped or disconnected
          }
        }
      }, 600);
    }
  }
}
