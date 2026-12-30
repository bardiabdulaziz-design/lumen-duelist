import {
  DEFAULT_JUMP_HOLD_TIME,
  DOMAIN_MAX_CHARGE,
  FIXED_DT,
  HAWKEYE_ARROWS,
  INFINITY_STONES,
  JOYSTICK_CANCEL_RADIUS,
  JOYSTICK_DEADZONE,
  JOYSTICK_DOUBLE_TAP_MS,
  JOYSTICK_JUMP_MAG,
  JOYSTICK_JUMP_Y,
  JOYSTICK_OUTER_PRIME,
  LANTERN_CONSTRUCTS,
  UNO_COLOR_MAP,
} from '../constants';
import type {
  AbilityTriggerMode,
  GameState,
  PlayerState,
  Vec2,
} from '../types';
import { WEAPON_META } from '../weapons/weaponRegistry';

export interface JoystickSnapshot {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aimActive: boolean;
  aimMagnitude: number;
  jumpHeld: boolean;
  jumpPressed: boolean;
  jumpHoldProgress: number;
  primed: boolean;
  aimAngle: number;
}

export interface JoystickReleaseResult {
  abilityTriggered: boolean;
  cancelAim: boolean;
  aimAngle: number;
}

/**
 * Pure, DOM-free state machine for a single virtual corner joystick.
 * Safe to instantiate and stress-test with multiple concurrent pointerIds in Node/Vitest.
 */
export class JoystickController {
  activePointerId: number | null = null;
  origin: Vec2;
  pos: Vec2;
  radius: number;
  dx = 0;
  dy = 0;
  primed = false;
  lastReleaseTime = -Infinity;
  lastTapTime = -Infinity;
  lastAimAngle = 0;
  jumpHoldTimer = 0;
  jumpHoldProgress = 0;

  private jumpEdgePending = false;
  private downTime = -Infinity;
  private maxMagDuringHold = 0;

  constructor(radius = 56, origin: Vec2 = { x: 0, y: 0 }) {
    this.radius = Math.max(1, radius);
    this.origin = { x: origin.x, y: origin.y };
    this.pos = { x: origin.x, y: origin.y };
  }

  private getMagnitude(): number {
    return Math.min(1, Math.hypot(this.dx, this.dy));
  }

  pointerDown(
    id: number,
    x: number,
    y: number,
    nowMs: number,
    _mode: AbilityTriggerMode,
  ): boolean {
    if (this.activePointerId !== null) {
      return false;
    }
    this.activePointerId = id;
    this.origin = { x, y };
    this.pos = { x, y };
    this.dx = 0;
    this.dy = 0;
    this.primed = false;
    this.jumpHoldTimer = 0;
    this.jumpHoldProgress = 0;
    this.jumpEdgePending = false;
    this.downTime = nowMs;
    this.maxMagDuringHold = 0;
    return true;
  }

  pointerMove(id: number, x: number, y: number): boolean {
    if (this.activePointerId !== id) {
      return false;
    }

    const rawDx = x - this.origin.x;
    const rawDy = y - this.origin.y;
    const rawDist = Math.hypot(rawDx, rawDy);
    const mag = Math.min(1, rawDist / this.radius);

    if (rawDist > 0) {
      const nx = rawDx / rawDist;
      const ny = rawDy / rawDist;
      this.dx = nx * mag;
      this.dy = ny * mag;
      this.pos = {
        x: this.origin.x + nx * mag * this.radius,
        y: this.origin.y + ny * mag * this.radius,
      };
    } else {
      this.dx = 0;
      this.dy = 0;
      this.pos = { x: this.origin.x, y: this.origin.y };
    }

    if (mag > this.maxMagDuringHold) {
      this.maxMagDuringHold = mag;
    }

    if (mag >= JOYSTICK_DEADZONE) {
      this.lastAimAngle = Math.atan2(this.dy, this.dx);
    }

    if (mag >= JOYSTICK_OUTER_PRIME) {
      this.primed = true;
    }

    // Looking/aiming upward MUST NOT trigger an instant jump edge; jumps charge via tick().
    return true;
  }

  /**
   * Advances the hold-UP jump charge timer so aiming briefly upward never jumps
   * accidentally, while holding UP steadily queues jump #1, #2, #3 in sequence.
   */
  tick(dtSec: number, jumpHoldDurationSec = DEFAULT_JUMP_HOLD_TIME): void {
    const safeDt = Math.max(0, Number.isFinite(dtSec) ? dtSec : 0);
    const holdDur = Math.max(
      0.05,
      Number.isFinite(jumpHoldDurationSec) ? jumpHoldDurationSec : DEFAULT_JUMP_HOLD_TIME,
    );

    if (
      this.activePointerId !== null &&
      this.dy < JOYSTICK_JUMP_Y &&
      this.getMagnitude() > JOYSTICK_JUMP_MAG
    ) {
      this.jumpHoldTimer += safeDt;
      this.jumpHoldProgress = Math.min(1, this.jumpHoldTimer / holdDur);
      if (this.jumpHoldTimer >= holdDur) {
        this.jumpEdgePending = true;
        this.jumpHoldTimer = 0;
        this.jumpHoldProgress = 0;
      }
    } else {
      this.jumpHoldTimer = Math.max(0, this.jumpHoldTimer - safeDt * 3.5);
      this.jumpHoldProgress = Math.min(1, this.jumpHoldTimer / holdDur);
    }
  }

  pointerUp(
    id: number,
    x: number,
    y: number,
    nowMs: number,
    mode: AbilityTriggerMode,
  ): JoystickReleaseResult {
    if (this.activePointerId !== id) {
      return {
        abilityTriggered: false,
        cancelAim: false,
        aimAngle: this.lastAimAngle,
      };
    }

    // Apply final pointer coordinates bundled with the lift event.
    this.pointerMove(id, x, y);

    const releaseMag = this.getMagnitude();
    const wasPrimed = this.primed;
    const holdDuration = nowMs - this.downTime;
    const aimAngle = this.lastAimAngle;

    let abilityTriggered = false;
    let cancelAim = false;

    const releaseEnabled = mode === 'both' || mode === 'release';
    const doubleTapEnabled = mode === 'both' || mode === 'double_tap';

    if (wasPrimed) {
      if (releaseMag < JOYSTICK_CANCEL_RADIUS) {
        // Pulled back inside the cancel ring before lifting — abort cleanly.
        cancelAim = true;
      } else if (releaseEnabled) {
        abilityTriggered = true;
      }
    }

    // Quick-tap detection for double-tap casting (never triggers from a cancelled prime drag).
    const qualifiesAsTap =
      !wasPrimed &&
      this.maxMagDuringHold < JOYSTICK_OUTER_PRIME &&
      holdDuration <= JOYSTICK_DOUBLE_TAP_MS * 1.15;

    if (!abilityTriggered && !cancelAim && qualifiesAsTap) {
      const sinceLastTap = nowMs - this.lastTapTime;
      if (doubleTapEnabled && sinceLastTap >= 0 && sinceLastTap <= JOYSTICK_DOUBLE_TAP_MS) {
        abilityTriggered = true;
        this.lastTapTime = -Infinity;
      } else {
        this.lastTapTime = nowMs;
      }
    } else if (wasPrimed || abilityTriggered || cancelAim) {
      this.lastTapTime = -Infinity;
    }

    this.lastReleaseTime = nowMs;
    this.activePointerId = null;
    this.dx = 0;
    this.dy = 0;
    this.pos = { x: this.origin.x, y: this.origin.y };
    this.primed = false;
    this.jumpHoldTimer = 0;
    this.jumpHoldProgress = 0;
    this.jumpEdgePending = false;
    this.maxMagDuringHold = 0;

    return { abilityTriggered, cancelAim, aimAngle };
  }

  pointerCancel(id: number): void {
    if (this.activePointerId !== id) {
      return;
    }
    this.activePointerId = null;
    this.dx = 0;
    this.dy = 0;
    this.pos = { x: this.origin.x, y: this.origin.y };
    this.primed = false;
    this.jumpHoldTimer = 0;
    this.jumpHoldProgress = 0;
    this.jumpEdgePending = false;
    this.maxMagDuringHold = 0;
  }

  consumeJumpPressed(): boolean {
    if (!this.jumpEdgePending) {
      return false;
    }
    this.jumpEdgePending = false;
    return true;
  }

  reset(): void {
    this.activePointerId = null;
    this.dx = 0;
    this.dy = 0;
    this.pos = { x: this.origin.x, y: this.origin.y };
    this.primed = false;
    this.jumpHoldTimer = 0;
    this.jumpHoldProgress = 0;
    this.jumpEdgePending = false;
    this.maxMagDuringHold = 0;
    this.lastTapTime = -Infinity;
    this.lastReleaseTime = -Infinity;
  }

  getInputSnapshot(): JoystickSnapshot {
    const mag = this.getMagnitude();
    const active = this.activePointerId !== null && mag >= JOYSTICK_DEADZONE;
    const jumpHeld =
      this.activePointerId !== null && this.dy < JOYSTICK_JUMP_Y && mag > JOYSTICK_JUMP_MAG;

    return {
      moveX: active ? this.dx : 0,
      moveY: active ? this.dy : 0,
      aimX: Math.cos(this.lastAimAngle),
      aimY: Math.sin(this.lastAimAngle),
      aimActive: active,
      aimMagnitude: active ? mag : 0,
      jumpHeld,
      jumpPressed: this.jumpEdgePending,
      jumpHoldProgress: this.jumpHoldProgress,
      primed: this.primed,
      aimAngle: this.lastAimAngle,
    };
  }
}

type CornerSlot = 'bottom-left' | 'top-left' | 'bottom-right' | 'top-right';

interface ClusterElements {
  playerId: number;
  corner: CornerSlot;
  root: HTMLDivElement;
  pad: HTMLDivElement;
  primeRing: HTMLDivElement;
  cooldownArc: SVGCircleElement;
  jumpHoldArc: SVGPathElement;
  thumb: HTMLDivElement;
  badge: HTMLDivElement;
  domainBtn: HTMLButtonElement;
  domainArc: SVGCircleElement;
  domainLabel: HTMLSpanElement;
  controller: JoystickController;
  pendingAbility: boolean;
  pendingCancel: boolean;
  pendingDomain: boolean;
  pendingAimAngle: number | null;
  domainPointerId: number | null;
  lastCooldownMax: number;
  lastWeaponId: string;
}

const PAD_CENTER = 62;
const COOLDOWN_RADIUS = 48;
const COOLDOWN_CIRCUMFERENCE = 2 * Math.PI * COOLDOWN_RADIUS;
const JUMP_ARC_RADIUS = 55;
const JUMP_ARC_SPAN_DEG = 120;
const JUMP_ARC_START_RAD = ((-90 - JUMP_ARC_SPAN_DEG / 2) * Math.PI) / 180;
const JUMP_ARC_END_RAD = ((-90 + JUMP_ARC_SPAN_DEG / 2) * Math.PI) / 180;
const JUMP_ARC_PATH = `M ${(PAD_CENTER + Math.cos(JUMP_ARC_START_RAD) * JUMP_ARC_RADIUS).toFixed(2)} ${(PAD_CENTER + Math.sin(JUMP_ARC_START_RAD) * JUMP_ARC_RADIUS).toFixed(2)} A ${JUMP_ARC_RADIUS} ${JUMP_ARC_RADIUS} 0 0 1 ${(PAD_CENTER + Math.cos(JUMP_ARC_END_RAD) * JUMP_ARC_RADIUS).toFixed(2)} ${(PAD_CENTER + Math.sin(JUMP_ARC_END_RAD) * JUMP_ARC_RADIUS).toFixed(2)}`;
const JUMP_ARC_LENGTH = JUMP_ARC_RADIUS * ((JUMP_ARC_SPAN_DEG * Math.PI) / 180);
const DOMAIN_CIRCUMFERENCE = 2 * Math.PI * 24;

function resolveCorner(index: number, totalHumans: number, leftyMode: boolean): CornerSlot {
  if (totalHumans <= 1) {
    return leftyMode ? 'bottom-right' : 'bottom-left';
  }
  if (totalHumans === 2) {
    return index === 0 ? 'bottom-left' : 'bottom-right';
  }
  if (totalHumans === 3) {
    if (index === 0) return 'bottom-left';
    if (index === 1) return 'top-left';
    return 'bottom-right';
  }
  const order: CornerSlot[] = ['bottom-left', 'top-left', 'bottom-right', 'top-right'];
  return order[index] ?? 'top-right';
}

function getWeaponBadgeStyle(player: PlayerState): {
  bg: string;
  glow: string;
  title: string;
  show: boolean;
} {
  if (player.weaponId === 'uno_deck') {
    const color = player.status.unoColor;
    const meta = UNO_COLOR_MAP[color];
    if (color === 'rainbow' || player.status.unoMode === 'rainbow') {
      return {
        bg: 'conic-gradient(#ff4f5e, #ffd93d, #38e878, #38b6ff, #c084fc, #ff4f5e)',
        glow: '#7ef9ff',
        title: 'Rainbow',
        show: true,
      };
    }
    return {
      bg: meta.hex,
      glow: meta.glow,
      title: meta.label,
      show: true,
    };
  }
  if (player.weaponId === 'infinity_gauntlet') {
    const stone = INFINITY_STONES[player.status.stoneIndex % INFINITY_STONES.length];
    return {
      bg: stone.color,
      glow: stone.glowColor,
      title: stone.name,
      show: true,
    };
  }
  if (player.weaponId === 'hawkeye_bow') {
    const arrow = HAWKEYE_ARROWS[player.status.arrowIndex % HAWKEYE_ARROWS.length];
    return {
      bg: arrow.color,
      glow: arrow.glowColor,
      title: arrow.name,
      show: true,
    };
  }
  if (player.weaponId === 'green_lantern_ring') {
    const c = LANTERN_CONSTRUCTS[player.status.constructIndex % LANTERN_CONSTRUCTS.length];
    return {
      bg: c.color,
      glow: c.glowColor,
      title: c.name,
      show: true,
    };
  }
  return { bg: 'transparent', glow: 'transparent', title: '', show: false };
}

/**
 * Multi-touch iPadOS-safe HUD input layer rendering one corner joystick
 * plus one inward Domain Expansion button for each active human duelist.
 */
export class TouchInput {
  private readonly layer: HTMLElement;
  private readonly clusters = new Map<number, ClusterElements>();
  private readonly pointerToPlayer = new Map<number, number>();
  private visible = false;
  private currentMode: AbilityTriggerMode = 'both';
  private layoutSignature = '';
  private readonly abort = new AbortController();

  constructor(layer: HTMLElement) {
    this.layer = layer;
    this.layer.classList.add('ld-touch-layer');
    this.layer.setAttribute('aria-hidden', 'true');

    const signal = this.abort.signal;

    // Prevent iPadOS scrolling, rubber-banding, text magnification, and gestures on the touch layer.
    const blockTouch = (e: Event): void => {
      if (this.visible) {
        e.preventDefault();
      }
    };
    this.layer.addEventListener('touchstart', blockTouch, { passive: false, signal });
    this.layer.addEventListener('touchmove', blockTouch, { passive: false, signal });
    this.layer.addEventListener('gesturestart', blockTouch, { passive: false, signal });
    this.layer.addEventListener('gesturechange', blockTouch, { passive: false, signal });
    this.layer.addEventListener('contextmenu', blockTouch, { passive: false, signal });

    // Window-level pointer fallback ensures lifts/moves are never dropped even if capture fails.
    window.addEventListener('pointermove', this.handleWindowPointerMove, { signal, passive: false });
    window.addEventListener('pointerup', this.handleWindowPointerUp, { signal, passive: false });
    window.addEventListener('pointercancel', this.handleWindowPointerCancel, {
      signal,
      passive: false,
    });
  }

  private readonly handleWindowPointerMove = (e: PointerEvent): void => {
    const pid = this.pointerToPlayer.get(e.pointerId);
    if (pid === undefined) return;
    const cluster = this.clusters.get(pid);
    if (!cluster) return;
    if (e.cancelable) e.preventDefault();
    cluster.controller.pointerMove(e.pointerId, e.clientX, e.clientY);
  };

  private readonly handleWindowPointerUp = (e: PointerEvent): void => {
    const pid = this.pointerToPlayer.get(e.pointerId);
    if (pid === undefined) return;
    this.pointerToPlayer.delete(e.pointerId);
    const cluster = this.clusters.get(pid);
    if (!cluster) return;

    if (cluster.domainPointerId === e.pointerId) {
      cluster.domainPointerId = null;
      cluster.domainBtn.classList.remove('is-pressed');
      return;
    }

    const res = cluster.controller.pointerUp(
      e.pointerId,
      e.clientX,
      e.clientY,
      performance.now(),
      this.currentMode,
    );
    if (res.abilityTriggered) {
      cluster.pendingAbility = true;
      cluster.pendingAimAngle = res.aimAngle;
    }
    if (res.cancelAim) {
      cluster.pendingCancel = true;
    }
  };

  private readonly handleWindowPointerCancel = (e: PointerEvent): void => {
    const pid = this.pointerToPlayer.get(e.pointerId);
    if (pid === undefined) return;
    this.pointerToPlayer.delete(e.pointerId);
    const cluster = this.clusters.get(pid);
    if (!cluster) return;

    if (cluster.domainPointerId === e.pointerId) {
      cluster.domainPointerId = null;
      cluster.domainBtn.classList.remove('is-pressed');
      return;
    }
    cluster.controller.pointerCancel(e.pointerId);
  };

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    this.layer.classList.toggle('is-visible', visible);
    this.layer.setAttribute('aria-hidden', visible ? 'false' : 'true');
    if (!visible) {
      this.resetAllPointers();
    }
  }

  private resetAllPointers(): void {
    this.pointerToPlayer.clear();
    for (const cluster of this.clusters.values()) {
      cluster.controller.reset();
      cluster.pendingAbility = false;
      cluster.pendingCancel = false;
      cluster.pendingDomain = false;
      cluster.pendingAimAngle = null;
      cluster.domainPointerId = null;
      cluster.domainBtn.classList.remove('is-pressed');
      cluster.root.classList.remove('is-primed', 'is-dragging', 'is-charging-jump');
      cluster.jumpHoldArc.setAttribute('stroke-dashoffset', JUMP_ARC_LENGTH.toFixed(2));
      cluster.thumb.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  }

  private buildCluster(player: PlayerState, corner: CornerSlot): ClusterElements {
    const root = document.createElement('div');
    root.className = `ld-touch-cluster ld-corner-${corner}`;
    root.dataset.playerId = String(player.id);
    root.style.setProperty('--player-color', player.color);
    root.style.setProperty('--player-rim', player.rimColor);

    const pad = document.createElement('div');
    pad.className = 'ld-joystick';
    pad.setAttribute('role', 'application');
    pad.setAttribute('aria-label', `${player.name} movement and aim joystick`);

    const primeRing = document.createElement('div');
    primeRing.className = 'ld-joystick-prime-ring';

    const svgNS = 'http://www.w3.org/2000/svg';
    const ringSvg = document.createElementNS(svgNS, 'svg');
    ringSvg.setAttribute('viewBox', '0 0 124 124');
    ringSvg.setAttribute('class', 'ld-joystick-svg');
    ringSvg.setAttribute('aria-hidden', 'true');

    // Outer cooldown track & arc (rotated -90deg around center so 0% starts at 12 o'clock)
    const track = document.createElementNS(svgNS, 'circle');
    track.setAttribute('cx', String(PAD_CENTER));
    track.setAttribute('cy', String(PAD_CENTER));
    track.setAttribute('r', String(COOLDOWN_RADIUS));
    track.setAttribute('class', 'ld-joystick-track');
    ringSvg.appendChild(track);

    const cooldownArc = document.createElementNS(svgNS, 'circle');
    cooldownArc.setAttribute('cx', String(PAD_CENTER));
    cooldownArc.setAttribute('cy', String(PAD_CENTER));
    cooldownArc.setAttribute('r', String(COOLDOWN_RADIUS));
    cooldownArc.setAttribute('transform', `rotate(-90 ${PAD_CENTER} ${PAD_CENTER})`);
    cooldownArc.setAttribute('class', 'ld-joystick-cooldown-arc');
    cooldownArc.setAttribute('stroke-dasharray', String(COOLDOWN_CIRCUMFERENCE));
    cooldownArc.setAttribute('stroke-dashoffset', '0');
    ringSvg.appendChild(cooldownArc);

    // Deadzone / cancel inner guide ring
    const cancelGuide = document.createElementNS(svgNS, 'circle');
    cancelGuide.setAttribute('cx', String(PAD_CENTER));
    cancelGuide.setAttribute('cy', String(PAD_CENTER));
    cancelGuide.setAttribute('r', '18');
    cancelGuide.setAttribute('class', 'ld-joystick-cancel-guide');
    ringSvg.appendChild(cancelGuide);

    // Supreme Duelist style crisp 4-way directional arrows
    const arrowUp = document.createElementNS(svgNS, 'path');
    arrowUp.setAttribute('d', 'M62 19 L70 30 L64.5 30 L64.5 34 L59.5 34 L59.5 30 L54 30 Z');
    arrowUp.setAttribute('class', 'ld-joystick-arrow ld-joystick-arrow-up');
    ringSvg.appendChild(arrowUp);

    const otherArrows = document.createElementNS(svgNS, 'path');
    otherArrows.setAttribute(
      'd',
      'M62 105 L54 94 L59.5 94 L59.5 90 L64.5 90 L64.5 94 L70 94 Z M19 62 L30 54 L30 59.5 L34 59.5 L34 64.5 L30 64.5 L30 70 Z M105 62 L94 70 L94 64.5 L90 64.5 L90 59.5 L94 59.5 L94 54 Z',
    );
    otherArrows.setAttribute('class', 'ld-joystick-arrow');
    ringSvg.appendChild(otherArrows);

    // Top-hemisphere Jump-Hold Charge Arc (track + smooth filling bright white/gold progress arc)
    const jumpTrack = document.createElementNS(svgNS, 'path');
    jumpTrack.setAttribute('d', JUMP_ARC_PATH);
    jumpTrack.setAttribute('class', 'ld-joystick-jump-track');
    ringSvg.appendChild(jumpTrack);

    const jumpHoldArc = document.createElementNS(svgNS, 'path');
    jumpHoldArc.setAttribute('d', JUMP_ARC_PATH);
    jumpHoldArc.setAttribute('class', 'ld-joystick-jump-arc');
    jumpHoldArc.setAttribute('stroke-dasharray', JUMP_ARC_LENGTH.toFixed(2));
    jumpHoldArc.setAttribute('stroke-dashoffset', JUMP_ARC_LENGTH.toFixed(2));
    ringSvg.appendChild(jumpHoldArc);

    const thumb = document.createElement('div');
    thumb.className = 'ld-joystick-thumb';

    const badge = document.createElement('div');
    badge.className = 'ld-joystick-pip';
    badge.hidden = true;

    const tag = document.createElement('span');
    tag.className = 'ld-joystick-tag';
    tag.textContent = `P${player.id + 1}`;
    tag.setAttribute('aria-hidden', 'true');

    pad.append(primeRing, ringSvg, thumb, badge, tag);

    // Inward-positioned Domain Expansion button (>=52px touch target!)
    const domainBtn = document.createElement('button');
    domainBtn.type = 'button';
    domainBtn.className = 'ld-domain-btn';
    domainBtn.setAttribute('aria-label', `Activate Domain Expansion for ${player.name}`);

    const domainSvg = document.createElementNS(svgNS, 'svg');
    domainSvg.setAttribute('viewBox', '0 0 56 56');
    domainSvg.setAttribute('class', 'ld-domain-svg');
    domainSvg.setAttribute('aria-hidden', 'true');

    const dTrack = document.createElementNS(svgNS, 'circle');
    dTrack.setAttribute('cx', '28');
    dTrack.setAttribute('cy', '28');
    dTrack.setAttribute('r', '24');
    dTrack.setAttribute('class', 'ld-domain-track');
    domainSvg.appendChild(dTrack);

    const domainArc = document.createElementNS(svgNS, 'circle');
    domainArc.setAttribute('cx', '28');
    domainArc.setAttribute('cy', '28');
    domainArc.setAttribute('r', '24');
    domainArc.setAttribute('class', 'ld-domain-arc');
    domainArc.setAttribute('stroke-dasharray', String(DOMAIN_CIRCUMFERENCE));
    domainArc.setAttribute('stroke-dashoffset', String(DOMAIN_CIRCUMFERENCE));
    domainSvg.appendChild(domainArc);

    const domainLabel = document.createElement('span');
    domainLabel.className = 'ld-domain-label';
    domainLabel.textContent = '0%';

    domainBtn.append(domainSvg, domainLabel);
    root.append(pad, domainBtn);

    const controller = new JoystickController(50);

    const cluster: ClusterElements = {
      playerId: player.id,
      corner,
      root,
      pad,
      primeRing,
      cooldownArc,
      jumpHoldArc,
      thumb,
      badge,
      domainBtn,
      domainArc,
      domainLabel,
      controller,
      pendingAbility: false,
      pendingCancel: false,
      pendingDomain: false,
      pendingAimAngle: null,
      domainPointerId: null,
      lastCooldownMax: Math.max(0.25, WEAPON_META[player.weaponId]?.cooldown ?? 0.5),
      lastWeaponId: player.weaponId,
    };

    pad.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = pad.getBoundingClientRect();
      controller.radius = Math.max(38, Math.min(rect.width, rect.height) * 0.44);
      const claimed = controller.pointerDown(
        e.pointerId,
        e.clientX,
        e.clientY,
        performance.now(),
        this.currentMode,
      );
      if (!claimed) return;
      this.pointerToPlayer.set(e.pointerId, player.id);
      try {
        pad.setPointerCapture(e.pointerId);
      } catch {
        // Fallback window listeners handle environments that reject pointer capture.
      }
    });

    domainBtn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (domainBtn.disabled) return;
      cluster.domainPointerId = e.pointerId;
      cluster.pendingDomain = true;
      cluster.domainBtn.classList.add('is-pressed');
      this.pointerToPlayer.set(e.pointerId, player.id);
      try {
        domainBtn.setPointerCapture(e.pointerId);
      } catch {
        // Safe ignore
      }
    });

    return cluster;
  }

  syncLayout(state: GameState): void {
    this.currentMode = state.settings.abilityTriggerMode;
    const isCombatVisible = state.phase === 'playing' || state.phase === 'countdown';
    this.setVisible(isCombatVisible);

    const humans = state.players.filter((p) => p.slot === 'human');
    const sig = `${state.settings.leftyMode}:${humans
      .map((p) => `${p.id}:${p.color}:${p.rimColor}:${p.name}`)
      .join('|')}`;

    if (sig !== this.layoutSignature) {
      this.layoutSignature = sig;
      this.pointerToPlayer.clear();
      this.clusters.clear();
      this.layer.textContent = '';

      humans.forEach((player, idx) => {
        const corner = resolveCorner(idx, humans.length, state.settings.leftyMode);
        const cluster = this.buildCluster(player, corner);
        this.clusters.set(player.id, cluster);
        this.layer.appendChild(cluster.root);
      });
    }

    // Update live visuals every frame (thumb offset, prime glow, jump-hold arc, cooldown arc, domain charge, pips).
    for (const player of humans) {
      const cluster = this.clusters.get(player.id);
      if (!cluster) continue;

      const snap = cluster.controller.getInputSnapshot();
      const dragging = cluster.controller.activePointerId !== null;
      cluster.root.classList.toggle('is-dragging', dragging);
      cluster.root.classList.toggle('is-primed', dragging && snap.primed);
      cluster.root.classList.toggle('is-dead', !player.alive);

      const holdProg = Math.max(0, Math.min(1, snap.jumpHoldProgress));
      cluster.jumpHoldArc.setAttribute(
        'stroke-dashoffset',
        (JUMP_ARC_LENGTH * (1 - holdProg)).toFixed(2),
      );
      cluster.root.classList.toggle('is-charging-jump', holdProg > 0.01);

      const rectWidth = cluster.controller.radius || 50;
      const offsetX = cluster.controller.dx * Math.min(rectWidth * 0.72, 38);
      const offsetY = cluster.controller.dy * Math.min(rectWidth * 0.72, 38);
      cluster.thumb.style.transform = `translate3d(${offsetX.toFixed(1)}px, ${offsetY.toFixed(1)}px, 0px)`;

      // Weapon cooldown radial arc
      if (cluster.lastWeaponId !== player.weaponId) {
        cluster.lastWeaponId = player.weaponId;
        cluster.lastCooldownMax = Math.max(0.25, WEAPON_META[player.weaponId]?.cooldown ?? 0.5);
      }
      if (player.abilityCooldown > cluster.lastCooldownMax) {
        cluster.lastCooldownMax = player.abilityCooldown;
      }
      const cdFrac =
        player.abilityCooldown > 0
          ? Math.min(1, player.abilityCooldown / Math.max(0.01, cluster.lastCooldownMax))
          : 0;
      cluster.cooldownArc.setAttribute(
        'stroke-dashoffset',
        (cdFrac * COOLDOWN_CIRCUMFERENCE).toFixed(2),
      );
      cluster.root.classList.toggle('is-on-cooldown', cdFrac > 0.01);

      // Weapon mode pip (UNO color / Infinity Stone / Hawkeye Arrow / Lantern Construct)
      const pipStyle = getWeaponBadgeStyle(player);
      if (pipStyle.show) {
        cluster.badge.hidden = false;
        cluster.badge.style.background = pipStyle.bg;
        cluster.badge.style.boxShadow = `0 0 10px ${pipStyle.glow}`;
        cluster.badge.title = pipStyle.title;
      } else {
        cluster.badge.hidden = true;
      }

      // Domain charge ring
      const chargePct = Math.max(0, Math.min(100, (player.domainCharge / DOMAIN_MAX_CHARGE) * 100));
      const dashOffset = DOMAIN_CIRCUMFERENCE * (1 - chargePct / 100);
      cluster.domainArc.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));
      const isReady = chargePct >= 100;
      const isActiveCaster =
        state.activeDomain !== null && state.activeDomain.casterId === player.id;
      cluster.domainBtn.classList.toggle('is-ready', isReady);
      cluster.domainBtn.classList.toggle('is-active', isActiveCaster);
      cluster.domainBtn.disabled = !player.alive && !isActiveCaster;
      cluster.domainLabel.textContent = isActiveCaster ? '✦' : isReady ? 'DOM' : `${Math.floor(chargePct)}%`;
    }
  }

  applyToPlayers(state: GameState, dtSec = FIXED_DT): void {
    const tickDt = state.phase === 'playing' ? dtSec : 0;
    const holdDur = state.settings.jumpHoldTime ?? DEFAULT_JUMP_HOLD_TIME;

    for (const player of state.players) {
      if (player.slot !== 'human') continue;

      // Reset frame-edge flags cleanly before sampling touch + keyboard inputs.
      player.input.jumpPressed = false;
      player.input.attackTriggered = false;
      player.input.abilityTriggered = false;
      player.input.domainTriggered = false;
      player.input.cancelAim = false;
      player.input.dropThrough = false;

      const cluster = this.clusters.get(player.id);
      if (!cluster) {
        player.input.moveX = 0;
        player.input.moveY = 0;
        player.input.aimActive = false;
        player.input.aimMagnitude = 0;
        player.input.jumpHeld = false;
        player.input.jumpHoldProgress = 0;
        player.input.attackHeld = false;
        continue;
      }

      cluster.controller.tick(tickDt, holdDur);
      const snap = cluster.controller.getInputSnapshot();
      const jumpPressed = cluster.controller.consumeJumpPressed();

      player.input.moveX = snap.moveX;
      player.input.moveY = snap.moveY;
      player.input.aimX = snap.aimX;
      player.input.aimY = snap.aimY;
      player.input.aimActive = snap.aimActive;
      player.input.aimMagnitude = snap.aimMagnitude;
      player.input.jumpHeld = snap.jumpHeld;
      player.input.jumpPressed = jumpPressed;
      player.input.jumpHoldProgress = snap.jumpHoldProgress;
      player.input.dropThrough = snap.moveY > 0.72 && snap.aimMagnitude > 0.78;
      player.input.attackHeld = snap.aimActive && snap.aimMagnitude >= JOYSTICK_OUTER_PRIME;

      if (cluster.pendingAbility) {
        const angle = cluster.pendingAimAngle ?? snap.aimAngle;
        player.input.aimX = Math.cos(angle);
        player.input.aimY = Math.sin(angle);
        player.input.abilityTriggered = true;
        player.input.attackTriggered = true;
        cluster.pendingAbility = false;
        cluster.pendingAimAngle = null;
      }

      if (cluster.pendingCancel) {
        player.input.cancelAim = true;
        cluster.pendingCancel = false;
      }

      if (cluster.pendingDomain) {
        player.input.domainTriggered = true;
        cluster.pendingDomain = false;
      }
    }
  }

  dispose(): void {
    this.abort.abort();
    this.pointerToPlayer.clear();
    this.clusters.clear();
    this.layer.textContent = '';
  }
}
