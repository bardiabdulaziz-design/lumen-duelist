import type { GameState } from '../types';

interface SlotBinding {
  left: string[];
  right: string[];
  up: string[];
  down: string[];
  ability: string[];
  domain: string[];
}

const SLOT_BINDINGS: readonly SlotBinding[] = [
  {
    left: ['KeyA'],
    right: ['KeyD'],
    up: ['KeyW'],
    down: ['KeyS'],
    ability: ['Space', 'KeyF'],
    domain: ['KeyQ', 'KeyE'],
  },
  {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    up: ['ArrowUp'],
    down: ['ArrowDown'],
    ability: ['ShiftRight', 'Slash'],
    domain: ['Enter', 'Period'],
  },
] as const;

const GAME_PREVENT_DEFAULT_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

interface PendingSlotEdges {
  jumpPressed: boolean;
  abilityTriggered: boolean;
  domainTriggered: boolean;
  lastAimX: number;
  lastAimY: number;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest('dialog[open]'));
}

/**
 * Desktop keyboard fallback for up to 2 human players (WASD+Space/F+Q/E and Arrows+Shift/Slash+Enter/Period).
 * Only merges into player input when keys for that slot are actively held or queued, so it never fights touch input.
 */
export class KeyboardInput {
  private readonly held = new Set<string>();
  private readonly edges: PendingSlotEdges[] = [
    { jumpPressed: false, abilityTriggered: false, domainTriggered: false, lastAimX: 1, lastAimY: 0 },
    { jumpPressed: false, abilityTriggered: false, domainTriggered: false, lastAimX: -1, lastAimY: 0 },
  ];
  private activeGameplay = false;
  private readonly abort = new AbortController();

  attach(): void {
    const signal = this.abort.signal;
    window.addEventListener('keydown', this.handleKeyDown, { signal });
    window.addEventListener('keyup', this.handleKeyUp, { signal });
    window.addEventListener('blur', this.handleBlur, { signal });
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.activeGameplay || isEditableTarget(e.target)) {
      return;
    }

    if (GAME_PREVENT_DEFAULT_CODES.has(e.code)) {
      e.preventDefault();
    }

    const wasHeld = this.held.has(e.code);
    this.held.add(e.code);

    if (wasHeld || e.repeat) return;

    SLOT_BINDINGS.forEach((bind, idx) => {
      const edge = this.edges[idx];
      if (!edge) return;
      if (bind.up.includes(e.code)) {
        edge.jumpPressed = true;
      }
      if (bind.ability.includes(e.code)) {
        edge.abilityTriggered = true;
      }
      if (bind.domain.includes(e.code)) {
        edge.domainTriggered = true;
      }
    });
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  private readonly handleBlur = (): void => {
    this.reset();
  };

  private isAnyHeld(codes: readonly string[]): boolean {
    for (const code of codes) {
      if (this.held.has(code)) return true;
    }
    return false;
  }

  reset(): void {
    this.held.clear();
    for (const edge of this.edges) {
      edge.jumpPressed = false;
      edge.abilityTriggered = false;
      edge.domainTriggered = false;
    }
  }

  applyToPlayers(state: GameState): void {
    this.activeGameplay = state.phase === 'playing' || state.phase === 'countdown';
    if (!this.activeGameplay) {
      this.reset();
      return;
    }

    const humans = state.players.filter((p) => p.slot === 'human');
    for (let i = 0; i < Math.min(humans.length, SLOT_BINDINGS.length); i++) {
      const player = humans[i];
      const bind = SLOT_BINDINGS[i];
      const edge = this.edges[i];

      const left = this.isAnyHeld(bind.left);
      const right = this.isAnyHeld(bind.right);
      const up = this.isAnyHeld(bind.up);
      const down = this.isAnyHeld(bind.down);
      const abilityHeld = this.isAnyHeld(bind.ability);

      const moveX = (right ? 1 : 0) - (left ? 1 : 0);
      const moveY = (down ? 1 : 0) - (up ? 1 : 0);
      const hasDirection = moveX !== 0 || moveY !== 0;

      if (hasDirection) {
        const len = Math.hypot(moveX, moveY) || 1;
        edge.lastAimX = moveX / len;
        edge.lastAimY = moveY / len;
        player.input.moveX = moveX;
        player.input.moveY = moveY;
        player.input.aimX = edge.lastAimX;
        player.input.aimY = edge.lastAimY;
        player.input.aimActive = true;
        player.input.aimMagnitude = 1;
      }

      if (up) {
        player.input.jumpHeld = true;
      }
      if (down) {
        player.input.dropThrough = true;
      }
      if (abilityHeld) {
        player.input.attackHeld = true;
        if (!hasDirection && !player.input.aimActive) {
          player.input.aimX = player.facing;
          player.input.aimY = 0;
        }
      }

      if (edge.jumpPressed) {
        player.input.jumpPressed = true;
        edge.jumpPressed = false;
      }
      if (edge.abilityTriggered) {
        player.input.abilityTriggered = true;
        player.input.attackTriggered = true;
        if (!hasDirection && !player.input.aimActive) {
          player.input.aimX = player.facing;
          player.input.aimY = 0;
        }
        edge.abilityTriggered = false;
      }
      if (edge.domainTriggered) {
        player.input.domainTriggered = true;
        edge.domainTriggered = false;
      }
    }
  }

  dispose(): void {
    this.abort.abort();
    this.reset();
  }
}
