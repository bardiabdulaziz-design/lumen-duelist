import type { GameState } from '../types';

export interface HudCallbacks {
  onPause: () => void;
  onResume: () => void;
  onRestartRound: () => void;
  onNextRound: () => void;
  onRematch: () => void;
  onOpenSetup: () => void;
  onMainMenu: () => void;
  onUiClick: () => void;
}

/**
 * Minimal, non-intrusive gameplay HUD: top-center scoreboard pills, pause button,
 * FPS readout, countdown banner, Pause modal, Round Over banner, and Match Victory screen.
 */
export class HudOverlay {
  private readonly layer: HTMLElement;
  private readonly callbacks: HudCallbacks;

  private readonly fpsChip: HTMLDivElement;
  private readonly scoreboard: HTMLDivElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly countdownWrap: HTMLDivElement;
  private readonly countdownText: HTMLSpanElement;

  private readonly pauseOverlay: HTMLDivElement;
  private readonly roundOverlay: HTMLDivElement;
  private readonly roundTitle: HTMLHeadingElement;
  private readonly roundSub: HTMLParagraphElement;
  private readonly matchOverlay: HTMLDivElement;
  private readonly matchTitle: HTMLHeadingElement;
  private readonly matchSub: HTMLParagraphElement;
  private readonly statsBody: HTMLTableSectionElement;

  private lastScoreSig = '';
  private lastCountdownLabel = '';
  private lastRoundSig = '';
  private lastMatchSig = '';

  constructor(layer: HTMLElement, callbacks: HudCallbacks) {
    this.layer = layer;
    this.callbacks = callbacks;
    this.layer.classList.add('ld-hud');

    // Top bar
    const topbar = document.createElement('div');
    topbar.className = 'ld-hud-topbar';

    const left = document.createElement('div');
    left.className = 'ld-hud-left';
    this.fpsChip = document.createElement('div');
    this.fpsChip.className = 'ld-fps-chip';
    this.fpsChip.hidden = true;
    this.fpsChip.textContent = '60 FPS';
    left.appendChild(this.fpsChip);

    this.scoreboard = document.createElement('div');
    this.scoreboard.className = 'ld-scoreboard';
    this.scoreboard.setAttribute('aria-live', 'polite');

    const right = document.createElement('div');
    right.className = 'ld-hud-right';
    this.pauseBtn = document.createElement('button');
    this.pauseBtn.type = 'button';
    this.pauseBtn.className = 'ld-btn ld-btn-icon';
    this.pauseBtn.setAttribute('aria-label', 'Pause match');
    this.pauseBtn.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1.2"/><rect x="14" y="4" width="4" height="16" rx="1.2"/></svg>';
    this.pauseBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onPause();
    });
    right.appendChild(this.pauseBtn);

    topbar.append(left, this.scoreboard, right);

    // Countdown banner
    this.countdownWrap = document.createElement('div');
    this.countdownWrap.className = 'ld-countdown';
    this.countdownText = document.createElement('span');
    this.countdownText.className = 'ld-countdown-text';
    this.countdownWrap.appendChild(this.countdownText);

    // Pause overlay
    this.pauseOverlay = document.createElement('div');
    this.pauseOverlay.className = 'ld-overlay-card';
    const pausePanel = document.createElement('div');
    pausePanel.className = 'ld-panel';
    pausePanel.innerHTML = '<h2 class="ld-panel-title">Paused</h2><p class="ld-panel-subtitle">Spirit energy suspended</p>';
    const pauseActions = document.createElement('div');
    pauseActions.className = 'ld-panel-actions';
    pauseActions.append(
      this.makeButton('Resume', 'ld-btn ld-btn-primary', () => this.callbacks.onResume()),
      this.makeButton('Restart Round', 'ld-btn', () => this.callbacks.onRestartRound()),
      this.makeButton('Match Setup', 'ld-btn', () => this.callbacks.onOpenSetup()),
      this.makeButton('Main Menu', 'ld-btn ld-btn-ghost', () => this.callbacks.onMainMenu()),
    );
    pausePanel.appendChild(pauseActions);
    this.pauseOverlay.appendChild(pausePanel);

    // Round Over overlay
    this.roundOverlay = document.createElement('div');
    this.roundOverlay.className = 'ld-overlay-card';
    const roundPanel = document.createElement('div');
    roundPanel.className = 'ld-panel';
    this.roundTitle = document.createElement('h2');
    this.roundTitle.className = 'ld-panel-title ld-panel-winner';
    this.roundSub = document.createElement('p');
    this.roundSub.className = 'ld-panel-subtitle';
    const roundActions = document.createElement('div');
    roundActions.className = 'ld-panel-actions';
    roundActions.append(
      this.makeButton('Next Round', 'ld-btn ld-btn-duel', () => this.callbacks.onNextRound()),
      this.makeButton('Match Setup', 'ld-btn', () => this.callbacks.onOpenSetup()),
    );
    roundPanel.append(this.roundTitle, this.roundSub, roundActions);
    this.roundOverlay.appendChild(roundPanel);

    // Match Victory overlay
    this.matchOverlay = document.createElement('div');
    this.matchOverlay.className = 'ld-overlay-card';
    const matchPanel = document.createElement('div');
    matchPanel.className = 'ld-panel';
    this.matchTitle = document.createElement('h2');
    this.matchTitle.className = 'ld-panel-title ld-panel-winner';
    this.matchSub = document.createElement('p');
    this.matchSub.className = 'ld-panel-subtitle';

    const table = document.createElement('table');
    table.className = 'ld-stats-table';
    table.innerHTML =
      '<thead><tr><th>Duelist</th><th class="num">Wins</th><th class="num">KOs</th><th class="num">DMG</th></tr></thead>';
    this.statsBody = document.createElement('tbody');
    table.appendChild(this.statsBody);

    const matchActions = document.createElement('div');
    matchActions.className = 'ld-panel-actions';
    matchActions.append(
      this.makeButton('Rematch', 'ld-btn ld-btn-duel', () => this.callbacks.onRematch()),
      this.makeButton('Match Setup', 'ld-btn ld-btn-primary', () => this.callbacks.onOpenSetup()),
      this.makeButton('Main Menu', 'ld-btn ld-btn-ghost', () => this.callbacks.onMainMenu()),
    );
    matchPanel.append(this.matchTitle, this.matchSub, table, matchActions);
    this.matchOverlay.appendChild(matchPanel);

    this.layer.append(
      topbar,
      this.countdownWrap,
      this.pauseOverlay,
      this.roundOverlay,
      this.matchOverlay,
    );
  }

  private makeButton(label: string, className: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = label;
    btn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      onClick();
    });
    return btn;
  }

  render(state: GameState, fps: number): void {
    const inGame =
      state.phase === 'countdown' ||
      state.phase === 'playing' ||
      state.phase === 'paused' ||
      state.phase === 'round_over' ||
      state.phase === 'match_over';

    this.layer.classList.toggle('is-visible', inGame);
    if (!inGame) {
      this.countdownWrap.classList.remove('is-visible');
      this.pauseOverlay.classList.remove('is-visible');
      this.roundOverlay.classList.remove('is-visible');
      this.matchOverlay.classList.remove('is-visible');
      return;
    }

    // FPS readout
    this.fpsChip.hidden = !state.settings.showFps;
    if (state.settings.showFps) {
      this.fpsChip.textContent = `${Math.round(fps)} FPS`;
    }

    // Pause button visibility
    this.pauseBtn.style.visibility =
      state.phase === 'playing' || state.phase === 'countdown' ? 'visible' : 'hidden';

    // Scoreboard pills
    const winsNeeded = state.settings.bestOf > 0 ? Math.ceil(state.settings.bestOf / 2) : 0;
    const isTeams = state.settings.mode === '2v2';
    const scoreSig = `${state.roundNumber}:${winsNeeded}:${isTeams}:${state.players
      .map((p) => `${p.id}:${p.roundsWon}:${p.alive}:${p.color}:${p.team}`)
      .join('|')}`;

    if (scoreSig !== this.lastScoreSig) {
      this.lastScoreSig = scoreSig;
      this.scoreboard.textContent = '';

      const roundBadge = document.createElement('span');
      roundBadge.className = 'ld-round-badge';
      roundBadge.textContent =
        winsNeeded > 0 ? `R${state.roundNumber} · FT${winsNeeded}` : `R${state.roundNumber}`;
      this.scoreboard.appendChild(roundBadge);

      if (isTeams) {
        for (const team of [0, 1]) {
          const members = state.players.filter((p) => p.team % 2 === team);
          const teamWins = members.reduce((max, p) => Math.max(max, p.roundsWon), 0);
          const anyAlive = members.some((p) => p.alive);
          const pill = document.createElement('div');
          pill.className = `ld-score-pill${anyAlive ? '' : ' is-ko'}`;
          pill.style.setProperty('--pill-color', team === 0 ? '#38f6ff' : '#ff5e7e');
          pill.innerHTML = `<span class="ld-score-dot"></span><span class="ld-score-name">${
            team === 0 ? 'Team A' : 'Team B'
          }</span><span class="ld-score-num">${teamWins}</span>`;
          this.scoreboard.appendChild(pill);
        }
      } else {
        for (const p of state.players) {
          const pill = document.createElement('div');
          pill.className = `ld-score-pill${p.alive ? '' : ' is-ko'}`;
          pill.style.setProperty('--pill-color', p.color);

          const dot = document.createElement('span');
          dot.className = 'ld-score-dot';
          const name = document.createElement('span');
          name.className = 'ld-score-name';
          name.textContent = `P${p.id + 1}`;
          pill.append(dot, name);

          if (winsNeeded > 0 && winsNeeded <= 5) {
            const pips = document.createElement('span');
            pips.className = 'ld-score-pips';
            for (let w = 0; w < winsNeeded; w++) {
              const pip = document.createElement('span');
              pip.className = `ld-win-pip${w < p.roundsWon ? ' is-won' : ''}`;
              pips.appendChild(pip);
            }
            pill.appendChild(pips);
          } else {
            const num = document.createElement('span');
            num.className = 'ld-score-num';
            num.textContent = String(p.roundsWon);
            pill.appendChild(num);
          }
          this.scoreboard.appendChild(pill);
        }
      }
    }

    // Countdown
    if (state.phase === 'countdown') {
      this.countdownWrap.classList.add('is-visible');
      const label = state.countdownTimer > 0.45 ? 'READY' : 'FIGHT!';
      if (label !== this.lastCountdownLabel) {
        this.lastCountdownLabel = label;
        this.countdownText.textContent = label;
        this.countdownText.classList.toggle('is-fight', label === 'FIGHT!');
        // Restart animation cleanly
        this.countdownText.style.animation = 'none';
        void this.countdownText.offsetWidth;
        this.countdownText.style.animation = '';
      }
    } else {
      this.lastCountdownLabel = '';
      this.countdownWrap.classList.remove('is-visible');
    }

    // Pause overlay
    this.pauseOverlay.classList.toggle('is-visible', state.phase === 'paused');

    // Round Over overlay
    const isRoundOver = state.phase === 'round_over';
    this.roundOverlay.classList.toggle('is-visible', isRoundOver);
    if (isRoundOver) {
      const sig = `${state.roundNumber}:${state.roundWinnerId}:${state.roundWinnerTeam}`;
      if (sig !== this.lastRoundSig) {
        this.lastRoundSig = sig;
        if (state.settings.mode === '2v2' && state.roundWinnerTeam !== null) {
          const isA = state.roundWinnerTeam % 2 === 0;
          this.roundTitle.textContent = isA ? 'TEAM A WINS' : 'TEAM B WINS';
          this.roundTitle.style.setProperty('--winner-color', isA ? '#38f6ff' : '#ff5e7e');
        } else {
          const winner = state.players.find((p) => p.id === state.roundWinnerId);
          this.roundTitle.textContent = winner
            ? `${winner.name.toUpperCase()} WINS`
            : 'DRAW ROUND';
          this.roundTitle.style.setProperty('--winner-color', winner?.color ?? '#ffd15c');
        }
        this.roundSub.textContent = `Round ${state.roundNumber} complete · Next round starting shortly`;
      }
    } else {
      this.lastRoundSig = '';
    }

    // Match Victory overlay
    const isMatchOver = state.phase === 'match_over';
    this.matchOverlay.classList.toggle('is-visible', isMatchOver);
    if (isMatchOver) {
      const sig = `${state.roundNumber}:${state.matchWinnerId}:${state.matchWinnerTeam}:${state.players
        .map((p) => `${p.roundsWon}:${p.kills}:${Math.round(p.damageDealt)}`)
        .join('|')}`;
      if (sig !== this.lastMatchSig) {
        this.lastMatchSig = sig;
        if (state.settings.mode === '2v2' && state.matchWinnerTeam !== null) {
          const isA = state.matchWinnerTeam % 2 === 0;
          this.matchTitle.textContent = isA ? 'TEAM A VICTORIOUS' : 'TEAM B VICTORIOUS';
          this.matchTitle.style.setProperty('--winner-color', isA ? '#38f6ff' : '#ff5e7e');
        } else {
          const champ = state.players.find((p) => p.id === state.matchWinnerId);
          this.matchTitle.textContent = champ
            ? `${champ.name.toUpperCase()} — CHAMPION`
            : 'MATCH COMPLETE';
          this.matchTitle.style.setProperty('--winner-color', champ?.color ?? '#ffd15c');
        }
        this.matchSub.textContent = `Final Results · ${state.map.name}`;

        const sorted = [...state.players].sort(
          (a, b) => b.roundsWon - a.roundsWon || b.kills - a.kills || b.damageDealt - a.damageDealt,
        );
        this.statsBody.textContent = '';
        for (const p of sorted) {
          const tr = document.createElement('tr');
          const nameCell = document.createElement('td');
          nameCell.innerHTML = `<span class="ld-score-dot" style="--pill-color:${p.color};display:inline-block;margin-right:0.45rem;vertical-align:middle;"></span>`;
          const nm = document.createElement('span');
          nm.textContent = `P${p.id + 1} ${p.name}`;
          nameCell.appendChild(nm);

          const winsCell = document.createElement('td');
          winsCell.className = 'num';
          winsCell.textContent = String(p.roundsWon);
          const kosCell = document.createElement('td');
          kosCell.className = 'num';
          kosCell.textContent = String(p.kills);
          const dmgCell = document.createElement('td');
          dmgCell.className = 'num';
          dmgCell.textContent = String(Math.round(p.damageDealt));

          tr.append(nameCell, winsCell, kosCell, dmgCell);
          this.statsBody.appendChild(tr);
        }
      }
    } else {
      this.lastMatchSig = '';
    }
  }

  dispose(): void {
    this.layer.textContent = '';
  }
}
