import './ui/styles.css';

import {
  ALL_MAP_IDS,
  ALL_WEAPON_IDS,
  DEFAULT_JUMP_HOLD_TIME,
  DOMAIN_MAX_CHARGE,
  MAX_FRAME_DT,
  PLAYER_MAX_HP,
} from './constants';
import {
  activateDomain,
  endActiveDomain,
  updateDomain,
} from './domains/domainRegistry';
import {
  GameLoop,
  createDefaultSettings,
  createInitialGameState,
} from './engine/GameLoop';
import { KeyboardInput } from './input/KeyboardInput';
import { TouchInput } from './input/TouchInput';
import { updateMapSimulation } from './maps/mapSimulation';
import { SoundEngine } from './audio/SoundEngine';
import { Renderer } from './render/Renderer';
import { HudOverlay } from './ui/HudOverlay';
import { MenuOverlay } from './ui/MenuOverlay';
import type {
  GameState,
  MapId,
  MatchPhase,
  MatchSettings,
  SlotConfig,
  WeaponId,
} from './types';
import {
  createWeaponState,
  onPlayerDamagedByWeapon,
  resetWeaponsForRound,
  updateWeapons,
} from './weapons/weaponRegistry';

export interface LumenDebugApi {
  getState: () => GameState;
  startQuickMatch: (playerCount: 1 | 2 | 3 | 4, mapId?: MapId | 'random') => void;
  setWeapon: (slotIndex: number, weaponId: WeaponId) => void;
  setPhase: (phase: MatchPhase) => void;
  chargeAndTriggerDomain: (slotIndex: number) => boolean;
  openWeaponPicker: (slotIndex?: number | null) => void;
  openSettings: () => void;
  closeDialogs: () => void;
}

declare global {
  interface Window {
    __LUMEN_GAME__?: LumenDebugApi;
  }
}

const STORAGE_KEY = 'lumen_duelist_settings_v2';

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function loadSavedSettings(): MatchSettings {
  const defaults = createDefaultSettings();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<MatchSettings>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const merged: MatchSettings = {
      ...defaults,
      mode:
        parsed.mode === 'ffa' || parsed.mode === '1v1' || parsed.mode === '2v2' || parsed.mode === 'training'
          ? parsed.mode
          : defaults.mode,
      bestOf: parsed.bestOf === 0 || parsed.bestOf === 3 || parsed.bestOf === 5 ? parsed.bestOf : defaults.bestOf,
      mapId:
        parsed.mapId === 'random' || (typeof parsed.mapId === 'string' && ALL_MAP_IDS.includes(parsed.mapId as MapId))
          ? parsed.mapId
          : defaults.mapId,
      abilityTriggerMode:
        parsed.abilityTriggerMode === 'both' ||
        parsed.abilityTriggerMode === 'release' ||
        parsed.abilityTriggerMode === 'double_tap'
          ? parsed.abilityTriggerMode
          : defaults.abilityTriggerMode,
      leftyMode: typeof parsed.leftyMode === 'boolean' ? parsed.leftyMode : defaults.leftyMode,
      sfxVolume: clampNum(parsed.sfxVolume, 0, 1, defaults.sfxVolume),
      ambientVolume: clampNum(parsed.ambientVolume, 0, 1, defaults.ambientVolume),
      reducedMotion:
        typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : defaults.reducedMotion,
      showAimArc: typeof parsed.showAimArc === 'boolean' ? parsed.showAimArc : defaults.showAimArc,
      showFps: typeof parsed.showFps === 'boolean' ? parsed.showFps : defaults.showFps,
      maxHp: Math.round(clampNum(parsed.maxHp, 50, 300, defaults.maxHp)),
      moveSpeedScale: clampNum(parsed.moveSpeedScale, 0.5, 2.0, defaults.moveSpeedScale),
      jumpHeightScale: clampNum(parsed.jumpHeightScale, 0.6, 1.8, defaults.jumpHeightScale),
      fallSpeedScale: clampNum(parsed.fallSpeedScale, 0.4, 1.6, defaults.fallSpeedScale),
      jumpHoldTime: clampNum(parsed.jumpHoldTime, 0.1, 1.5, defaults.jumpHoldTime),
      knockbackScale: clampNum(parsed.knockbackScale, 0.5, 2.0, defaults.knockbackScale),
      slots: defaults.slots,
    };

    if (Array.isArray(parsed.slots) && parsed.slots.length === 4) {
      merged.slots = [0, 1, 2, 3].map((idx) => {
        const def = defaults.slots[idx];
        const saved = parsed.slots?.[idx] as Partial<SlotConfig> | undefined;
        if (!saved || typeof saved !== 'object') return def;
        return {
          ...def,
          control:
            saved.control === 'human' ||
            saved.control === 'bot_easy' ||
            saved.control === 'bot_normal' ||
            saved.control === 'bot_hard' ||
            saved.control === 'off'
              ? saved.control
              : def.control,
          color: typeof saved.color === 'string' ? saved.color : def.color,
          rimColor: typeof saved.rimColor === 'string' ? saved.rimColor : def.rimColor,
          accessory: saved.accessory ?? def.accessory,
          weaponId:
            typeof saved.weaponId === 'string' && ALL_WEAPON_IDS.includes(saved.weaponId as WeaponId)
              ? (saved.weaponId as WeaponId)
              : def.weaponId,
          team: typeof saved.team === 'number' ? saved.team : def.team,
        };
      }) as [SlotConfig, SlotConfig, SlotConfig, SlotConfig];
    }

    return merged;
  } catch {
    return defaults;
  }
}

function saveSettings(settings: MatchSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode errors safely.
  }
}

function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const isLocal =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (window.location.protocol !== 'https:' && !isLocal) return;
  window.addEventListener(
    'load',
    () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Silently ignore in dev / preview environments without SW support.
      });
    },
    { once: true },
  );
}

function applyPlayerCountPreset(settings: MatchSettings, count: 1 | 2 | 3 | 4): MatchSettings['slots'] {
  const next = settings.slots.map((s) => ({ ...s })) as [
    SlotConfig,
    SlotConfig,
    SlotConfig,
    SlotConfig,
  ];
  if (count === 1) {
    next[0].control = 'human';
    next[1].control = 'bot_normal';
    next[2].control = 'off';
    next[3].control = 'off';
  } else if (count === 2) {
    next[0].control = 'human';
    next[1].control = 'human';
    next[2].control = 'off';
    next[3].control = 'off';
  } else if (count === 3) {
    next[0].control = 'human';
    next[1].control = 'human';
    next[2].control = 'human';
    next[3].control = 'off';
  } else {
    next[0].control = 'human';
    next[1].control = 'human';
    next[2].control = 'human';
    next[3].control = 'human';
  }
  return next;
}

function bootstrap(): void {
  const appEl = document.getElementById('app');
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const touchLayer = document.getElementById('touch-layer');
  const hudLayer = document.getElementById('hud-layer');
  const menuLayer = document.getElementById('menu-layer');

  if (!appEl || !canvas || !touchLayer || !hudLayer || !menuLayer) {
    throw new Error('Lumen Duelist failed to find required root DOM elements.');
  }

  registerServiceWorker();

  const initialSettings = loadSavedSettings();
  const initialState = createInitialGameState(initialSettings);

  const sound = new SoundEngine();
  sound.setVolumes(initialSettings.sfxVolume, initialSettings.ambientVolume);

  const renderer = new Renderer(canvas);
  const touchInput = new TouchInput(touchLayer);
  const keyboardInput = new KeyboardInput();
  keyboardInput.attach();

  let currentMapForAudio: MapId = initialState.currentMapId;
  let ambientStarted = false;

  const unlockAudio = (): void => {
    if (!sound.isRunning()) {
      sound.unlock();
    }
    if (!ambientStarted && sound.isRunning()) {
      ambientStarted = true;
      sound.startAmbient(gameLoop.getState().currentMapId);
    }
  };

  const audioUnlockEvents = [
    'touchstart',
    'touchend',
    'pointerdown',
    'pointerup',
    'click',
    'keydown',
  ] as const;
  const audioListenerOpts: AddEventListenerOptions = { capture: true, passive: true };
  for (const ev of audioUnlockEvents) {
    window.addEventListener(ev, unlockAudio, audioListenerOpts);
  }

  const syncReducedMotion = (reduced: boolean): void => {
    appEl.classList.toggle('reduced-motion', reduced);
  };
  syncReducedMotion(initialSettings.reducedMotion);

  const gameLoop = new GameLoop(initialState, {
    onUpdateMap: (state, dt) => updateMapSimulation(state, dt),
    onUpdateWeapons: (state, dt) =>
      updateWeapons(state, dt, (player) => gameLoop.createActionContext(player, dt)),
    onUpdateDomain: (state, dt) =>
      updateDomain(state, dt, (player) => gameLoop.createActionContext(player, dt)),
    onDamageModify: (victim, attacker, amount, _cause, ctx) =>
      onPlayerDamagedByWeapon(victim, amount, attacker, ctx),
    onActivateDomain: (ctx, caster) => activateDomain(ctx, caster),
    onEndDomain: (state) => endActiveDomain(state),
    onRoundReset: (state) => {
      resetWeaponsForRound(state);
      renderer.particles.clear();
    },
    onSound: (event) => sound.play(event),
    onSpawnParticle: (p) => renderer.particles.spawn(p),
    onSpawnBurst: (x, y, count, kind, color, speed) =>
      renderer.particles.spawnBurst(x, y, count, kind, color, speed),
    onStateChange: (state) => {
      if (state.currentMapId !== currentMapForAudio) {
        currentMapForAudio = state.currentMapId;
        if (sound.isRunning()) {
          ambientStarted = true;
          sound.startAmbient(currentMapForAudio);
        } else {
          ambientStarted = false;
        }
      }
      menuOverlay.render(state);
      hudOverlay.render(state, fps);
      touchInput.syncLayout(state);
    },
  });

  // Preserve full particle options when weapons/domains invoke spawnParticlesCallback directly.
  gameLoop.state.spawnParticlesCallback = (x, y, count, kind, color, options) => {
    renderer.particles.spawnBurst(x, y, count, kind, color, options);
  };

  const playUiClick = (): void => {
    unlockAudio();
    sound.play({ type: 'ui_click', volume: 0.6 });
  };

  const applySettingsPatch = (patch: Partial<MatchSettings>): void => {
    gameLoop.updateSettings(patch);
    const s = gameLoop.getState().settings;
    sound.setVolumes(s.sfxVolume, s.ambientVolume);
    syncReducedMotion(s.reducedMotion);
    saveSettings(s);
  };

  const resetTuningDefaults = (): void => {
    applySettingsPatch({
      maxHp: PLAYER_MAX_HP,
      moveSpeedScale: 1.0,
      jumpHeightScale: 1.0,
      fallSpeedScale: 1.0,
      jumpHoldTime: DEFAULT_JUMP_HOLD_TIME,
      knockbackScale: 1.0,
    });
  };

  const menuOverlay = new MenuOverlay(menuLayer, {
    onQuickSelectPlayers: (count) => {
      const state = gameLoop.getState();
      const nextSlots = applyPlayerCountPreset(state.settings, count);
      const nextMode = count === 2 ? '1v1' : state.settings.mode === '1v1' && count > 2 ? 'ffa' : state.settings.mode;
      gameLoop.updateSettings({ slots: nextSlots, mode: nextMode });
      saveSettings(gameLoop.getState().settings);
      gameLoop.setPhase('setup');
    },
    onLaunchMatch: () => {
      const state = gameLoop.getState();
      const activeCount = state.settings.slots.filter((s) => s.control !== 'off').length;
      if (activeCount < 2) {
        const nextSlots = applyPlayerCountPreset(state.settings, 1);
        gameLoop.updateSettings({ slots: nextSlots });
      }
      saveSettings(gameLoop.getState().settings);
      gameLoop.startMatch();
    },
    onBackToMenu: () => {
      gameLoop.setPhase('menu');
    },
    onSettingsChange: (patch) => {
      applySettingsPatch(patch);
    },
    onResetTuning: resetTuningDefaults,
    onSlotChange: (slotIndex, patch) => {
      const cur = gameLoop.getState().settings.slots;
      const next = cur.map((slot, idx) =>
        idx === slotIndex ? { ...slot, ...patch } : { ...slot },
      ) as [SlotConfig, SlotConfig, SlotConfig, SlotConfig];
      gameLoop.updateSettings({ slots: next });
      saveSettings(gameLoop.getState().settings);
    },
    onUiClick: playUiClick,
  });

  const hudOverlay = new HudOverlay(hudLayer, {
    onPause: () => gameLoop.setPhase('paused'),
    onResume: () => gameLoop.setPhase('playing'),
    onRestartRound: () => gameLoop.resetRound(),
    onNextRound: () => gameLoop.nextRound(),
    onRematch: () => gameLoop.startMatch(),
    onOpenSetup: () => gameLoop.setPhase('setup'),
    onMainMenu: () => gameLoop.setPhase('menu'),
    onTuningChange: (patch) => {
      applySettingsPatch(patch);
    },
    onResetTuning: resetTuningDefaults,
    onUiClick: playUiClick,
  });

  // Resize management
  const handleResize = (): void => {
    const w = window.visualViewport?.width ?? window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    renderer.resize(w, h);
  };
  handleResize();

  window.addEventListener('resize', handleResize);
  window.visualViewport?.addEventListener('resize', handleResize);

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
  resizeObserver?.observe(appEl);

  // Initial paint
  let fps = 60;
  let lastTs = 0;
  let rafId = 0;

  const handleVisibilityChange = (): void => {
    if (document.hidden) {
      lastTs = 0;
      keyboardInput.reset();
    } else if (document.visibilityState === 'visible') {
      sound.unlock();
      if (!sound.isRunning()) {
        ambientStarted = false;
      } else if (!ambientStarted) {
        ambientStarted = true;
        sound.startAmbient(gameLoop.getState().currentMapId);
      }
    }
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  menuOverlay.render(gameLoop.getState());
  hudOverlay.render(gameLoop.getState(), fps);
  touchInput.syncLayout(gameLoop.getState());

  const tick = (nowMs: number): void => {
    if (lastTs === 0) {
      lastTs = nowMs;
    }
    const rawDt = Math.max(0, (nowMs - lastTs) / 1000);
    lastTs = nowMs;
    const clampedDt = Math.min(MAX_FRAME_DT, rawDt);

    if (rawDt > 0.0005 && rawDt < 0.25) {
      const instFps = 1 / rawDt;
      fps = fps * 0.9 + instFps * 0.1;
    }

    const state = gameLoop.getState();

    // Sample multi-touch first (passing real clamped dt for hold-UP jump charging), then merge keyboard input.
    touchInput.applyToPlayers(state, clampedDt);
    keyboardInput.applyToPlayers(state);

    const alpha = gameLoop.update(clampedDt);

    touchInput.syncLayout(state);
    renderer.render(state, alpha);
    hudOverlay.render(state, fps);
    menuOverlay.render(state);

    rafId = window.requestAnimationFrame(tick);
  };

  rafId = window.requestAnimationFrame(tick);

  // Expose lightweight, strictly-typed inspection helper for Playwright visual QA.
  window.__LUMEN_GAME__ = {
    getState: () => gameLoop.getState(),
    startQuickMatch: (playerCount, mapId) => {
      const cur = gameLoop.getState().settings;
      const slots = applyPlayerCountPreset(cur, playerCount);
      const nextSettings: MatchSettings = {
        ...cur,
        slots,
        mode: playerCount === 2 ? '1v1' : 'ffa',
        mapId: mapId ?? cur.mapId,
      };
      menuOverlay.closeDialogs();
      saveSettings(nextSettings);
      gameLoop.startMatch(nextSettings);
      if (gameLoop.getState().phase === 'countdown') {
        gameLoop.setPhase('playing');
      }
      touchInput.syncLayout(gameLoop.getState());
      hudOverlay.render(gameLoop.getState(), fps);
      menuOverlay.render(gameLoop.getState());
    },
    setWeapon: (slotIndex, weaponId) => {
      const state = gameLoop.getState();
      if (slotIndex < 0 || slotIndex > 3) return;
      const nextSlots = state.settings.slots.map((s, idx) =>
        idx === slotIndex ? { ...s, weaponId } : { ...s },
      ) as [SlotConfig, SlotConfig, SlotConfig, SlotConfig];
      gameLoop.updateSettings({ slots: nextSlots });
      const activePlayer = state.players.find((p) => p.id === slotIndex);
      if (activePlayer) {
        createWeaponState(activePlayer, weaponId);
      }
      menuOverlay.render(state);
    },
    setPhase: (phase) => {
      menuOverlay.closeDialogs();
      gameLoop.setPhase(phase);
      touchInput.syncLayout(gameLoop.getState());
      hudOverlay.render(gameLoop.getState(), fps);
      menuOverlay.render(gameLoop.getState());
    },
    chargeAndTriggerDomain: (slotIndex) => {
      const state = gameLoop.getState();
      const player = state.players.find((p) => p.id === slotIndex) ?? state.players[slotIndex];
      if (!player || !player.alive) return false;
      player.domainCharge = DOMAIN_MAX_CHARGE;
      const ctx = gameLoop.createActionContext(player);
      const ok = activateDomain(ctx, player);
      touchInput.syncLayout(state);
      return ok;
    },
    openWeaponPicker: (slotIndex = 0) => {
      menuOverlay.openWeaponPicker(slotIndex);
    },
    openSettings: () => {
      menuOverlay.openSettings();
    },
    closeDialogs: () => {
      menuOverlay.closeDialogs();
    },
  };

  // Cleanup hook if hot-reloaded during Vite dev.
  const hot = (import.meta as ImportMeta & { hot?: { dispose: (cb: () => void) => void } }).hot;
  if (hot) {
    hot.dispose(() => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      for (const ev of audioUnlockEvents) {
        window.removeEventListener(ev, unlockAudio, audioListenerOpts);
      }
      touchInput.dispose();
      keyboardInput.dispose();
      menuOverlay.dispose();
      hudOverlay.dispose();
      sound.dispose();
    });
  }
}

bootstrap();
