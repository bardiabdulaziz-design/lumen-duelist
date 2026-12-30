import type { GameState, MatchSettings } from '../types';

export interface HudCallbacks {
  onPause: () => void;
  onResume: () => void;
  onRestartRound: () => void;
  onNextRound: () => void;
  onRematch: () => void;
  onOpenSetup: () => void;
  onMainMenu: () => void;
  onTuningChange: (patch: Partial<MatchSettings>) => void;
  onResetTuning: () => void;
  onUiClick: () => void;
}

interface TuneSliderRef {
  input: HTMLInputElement;
  valEl: HTMLSpanElement;
  format: (raw: number) => string;
  readValue: (s: MatchSettings) => number;
}

function syncRangeCss(input: HTMLInputElement, valText: string): void {
  input.style.setProperty('--attr-min', input.min || '0');
  input.style.setProperty('--attr-max', input.max || '100');
  input.style.setProperty('--control-value', input.value);
  input.setAttribute('aria-valuetext', valText);
}

/**
 * Crisp arcade gameplay HUD: top-center scoreboard pills, Tune & Pause buttons,
 * non-pausing collapsible Movement & Health Settings Bar, countdown banner,
 * non-blocking Endless Round celebration banner, Pause modal, Round Over, and Match Victory screens.
 */
export class HudOverlay {
  private readonly layer: HTMLElement;
  private readonly callbacks: HudCallbacks;

  private readonly fpsChip: HTMLDivElement;
  private readonly scoreboard: HTMLDivElement;
  private readonly tuneBtn: HTMLButtonElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly tuneBar: HTMLDivElement;
  private readonly tuneSliders: TuneSliderRef[] = [];

  private readonly countdownWrap: HTMLDivElement;
  private readonly countdownText: HTMLSpanElement;

  private readonly endlessBanner: HTMLDivElement;
  private readonly endlessText: HTMLSpanElement;

  private readonly pauseOverlay: HTMLDivElement;
  private readonly roundOverlay: HTMLDivElement;
  private readonly roundTitle: HTMLHeadingElement;
  private readonly roundSub: HTMLParagraphElement;
  private readonly matchOverlay: HTMLDivElement;
  private readonly matchTitle: HTMLHeadingElement;
  private readonly matchSub: HTMLParagraphElement;
  private readonly statsBody: HTMLTableSectionElement;

  private tuneBarOpen = false;
  private lastScoreSig = '';
  private lastTuneSig = '';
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

    this.tuneBtn = document.createElement('button');
    this.tuneBtn.type = 'button';
    this.tuneBtn.className = 'ld-btn ld-btn-tune';
    this.tuneBtn.setAttribute('aria-label', 'Toggle movement and health settings bar');
    this.tuneBtn.setAttribute('aria-expanded', 'false');
    this.tuneBtn.setAttribute('aria-pressed', 'false');
    this.tuneBtn.setAttribute('aria-controls', 'ld-tune-bar');
    this.tuneBtn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2.5" fill="currentColor"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2.5" fill="currentColor"/></svg><span>Tune</span>';
    this.tuneBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setTuneBarOpen(!this.tuneBarOpen);
    });

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.type = 'button';
    this.pauseBtn.className = 'ld-btn ld-btn-icon';
    this.pauseBtn.setAttribute('aria-label', 'Pause match');
    this.pauseBtn.title = 'Pause';
    this.pauseBtn.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" rx="1.4"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.4"/></svg>';
    this.pauseBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onPause();
    });

    right.append(this.tuneBtn, this.pauseBtn);
    topbar.append(left, this.scoreboard, right);

    // Non-pausing collapsible Live Tuning Bar docked cleanly below topbar
    this.tuneBar = this.buildTuneBar();

    // Countdown banner
    this.countdownWrap = document.createElement('div');
    this.countdownWrap.className = 'ld-countdown';
    this.countdownText = document.createElement('span');
    this.countdownText.className = 'ld-countdown-text';
    this.countdownWrap.appendChild(this.countdownText);

    // Non-blocking Endless Round celebration banner
    this.endlessBanner = document.createElement('div');
    this.endlessBanner.className = 'ld-endless-banner';
    this.endlessBanner.setAttribute('role', 'status');
    this.endlessBanner.setAttribute('aria-live', 'polite');

    this.endlessText = document.createElement('span');
    this.endlessText.className = 'ld-endless-text';

    const endlessActions = document.createElement('div');
    endlessActions.className = 'ld-endless-actions';
    endlessActions.append(
      this.makeButton('Setup', 'ld-btn ld-btn-sm', () => this.callbacks.onOpenSetup()),
      this.makeButton('Stop', 'ld-btn ld-btn-danger ld-btn-sm', () => this.callbacks.onMainMenu()),
    );
    this.endlessBanner.append(this.endlessText, endlessActions);

    // Pause overlay
    this.pauseOverlay = document.createElement('div');
    this.pauseOverlay.className = 'ld-overlay-card';
    const pausePanel = document.createElement('div');
    pausePanel.className = 'ld-panel';
    pausePanel.innerHTML =
      '<h2 class="ld-panel-title">PAUSED</h2><p class="ld-panel-subtitle">Arena suspended</p>';
    const pauseActions = document.createElement('div');
    pauseActions.className = 'ld-panel-actions';
    pauseActions.append(
      this.makeButton('Resume', 'ld-btn ld-btn-duel ld-btn-sm-duel', () => this.callbacks.onResume()),
      this.makeButton('Tune Bar', 'ld-btn ld-btn-primary', () => {
        this.setTuneBarOpen(true);
        this.callbacks.onResume();
      }),
      this.makeButton('Restart Round', 'ld-btn', () => this.callbacks.onRestartRound()),
      this.makeButton('Match Setup', 'ld-btn', () => this.callbacks.onOpenSetup()),
      this.makeButton('Stop / Main Menu', 'ld-btn ld-btn-danger', () => this.callbacks.onMainMenu()),
    );
    pausePanel.appendChild(pauseActions);
    this.pauseOverlay.appendChild(pausePanel);

    // Classic Round Over overlay (used when bestOf > 0)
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
      this.makeButton('Stop', 'ld-btn ld-btn-danger', () => this.callbacks.onMainMenu()),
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
      this.tuneBar,
      this.countdownWrap,
      this.endlessBanner,
      this.pauseOverlay,
      this.roundOverlay,
      this.matchOverlay,
    );
  }

  private buildTuneBar(): HTMLDivElement {
    const bar = document.createElement('div');
    bar.id = 'ld-tune-bar';
    bar.className = 'ld-tune-bar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Movement and health settings');
    bar.setAttribute('aria-orientation', 'horizontal');
    bar.hidden = true;

    const addSlider = (
      id: string,
      label: string,
      min: number,
      max: number,
      step: number,
      format: (raw: number) => string,
      readValue: (s: MatchSettings) => number,
      onInputVal: (raw: number) => void,
      onChangeVal?: () => void,
    ): void => {
      const cell = document.createElement('label');
      cell.className = 'ld-tune-item';
      cell.htmlFor = id;

      const head = document.createElement('span');
      head.className = 'ld-tune-head';
      const lbl = document.createElement('span');
      lbl.className = 'ld-tune-label';
      lbl.textContent = label;
      const valEl = document.createElement('span');
      valEl.className = 'ld-tune-val';
      valEl.textContent = format(min);
      head.append(lbl, valEl);

      const input = document.createElement('input');
      input.type = 'range';
      input.id = id;
      input.className = 'ld-slider ld-tune-slider';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(min);
      syncRangeCss(input, format(min));

      input.addEventListener('input', () => {
        const raw = Number(input.value);
        const text = format(raw);
        valEl.textContent = text;
        syncRangeCss(input, text);
        onInputVal(raw);
      });
      if (onChangeVal) {
        input.addEventListener('change', onChangeVal);
      }

      cell.append(head, input);
      bar.appendChild(cell);
      this.tuneSliders.push({ input, valEl, format, readValue });
    };

    addSlider(
      'ld-tune-hp',
      'HP',
      50,
      300,
      10,
      (v) => `${Math.round(v)}`,
      (s) => s.maxHp ?? 100,
      (v) => this.callbacks.onTuningChange({ maxHp: Math.round(v) }),
    );
    addSlider(
      'ld-tune-speed',
      'Speed',
      0.5,
      2.0,
      0.1,
      (v) => `${v.toFixed(1)}×`,
      (s) => s.moveSpeedScale ?? 1.0,
      (v) => this.callbacks.onTuningChange({ moveSpeedScale: Number(v.toFixed(1)) }),
    );
    addSlider(
      'ld-tune-jump',
      'Jump',
      0.6,
      1.8,
      0.1,
      (v) => `${v.toFixed(1)}×`,
      (s) => s.jumpHeightScale ?? 1.0,
      (v) => this.callbacks.onTuningChange({ jumpHeightScale: Number(v.toFixed(1)) }),
    );
    addSlider(
      'ld-tune-fall',
      'Fall',
      0.4,
      1.6,
      0.1,
      (v) => `${v.toFixed(1)}×`,
      (s) => s.fallSpeedScale ?? 1.0,
      (v) => this.callbacks.onTuningChange({ fallSpeedScale: Number(v.toFixed(1)) }),
    );
    addSlider(
      'ld-tune-hold',
      'Hold',
      0.1,
      1.5,
      0.05,
      (v) => `${v.toFixed(2)}s`,
      (s) => s.jumpHoldTime ?? 0.85,
      (v) => this.callbacks.onTuningChange({ jumpHoldTime: Number(v.toFixed(2)) }),
    );
    addSlider(
      'ld-tune-knock',
      'Knock',
      0.5,
      2.0,
      0.1,
      (v) => `${v.toFixed(1)}×`,
      (s) => s.knockbackScale ?? 1.0,
      (v) => this.callbacks.onTuningChange({ knockbackScale: Number(v.toFixed(1)) }),
    );
    addSlider(
      'ld-tune-sfx',
      'SFX',
      0,
      100,
      5,
      (v) => `${Math.round(v)}%`,
      (s) => Math.round((s.sfxVolume ?? 0.7) * 100),
      (v) => this.callbacks.onTuningChange({ sfxVolume: Math.max(0, Math.min(1, v / 100)) }),
      () => this.callbacks.onUiClick(),
    );

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'ld-btn ld-btn-sm ld-tune-reset';
    resetBtn.textContent = 'Reset';
    resetBtn.setAttribute('aria-label', 'Reset movement, health, and hold settings to defaults');
    resetBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onResetTuning();
    });
    bar.appendChild(resetBtn);

    return bar;
  }

  setTuneBarOpen(open: boolean): void {
    this.tuneBarOpen = open;
    this.tuneBtn.setAttribute('aria-expanded', String(open));
    this.tuneBtn.setAttribute('aria-pressed', String(open));
    this.tuneBar.hidden = !open;
    this.tuneBar.classList.toggle('is-open', open);
  }

  isTuneBarOpen(): boolean {
    return this.tuneBarOpen;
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
      this.endlessBanner.classList.remove('is-visible');
      this.pauseOverlay.classList.remove('is-visible');
      this.roundOverlay.classList.remove('is-visible');
      this.matchOverlay.classList.remove('is-visible');
      this.tuneBar.hidden = true;
      this.tuneBar.classList.remove('is-open');
      return;
    }

    // FPS readout
    this.fpsChip.hidden = !state.settings.showFps;
    if (state.settings.showFps) {
      this.fpsChip.textContent = `${Math.round(fps)} FPS`;
    }

    // Top-right Tune & Pause visibility
    const showControls =
      state.phase === 'playing' || state.phase === 'countdown' || state.phase === 'round_over';
    this.pauseBtn.style.visibility =
      state.phase === 'playing' || state.phase === 'countdown' ? 'visible' : 'hidden';
    this.tuneBtn.style.visibility = showControls ? 'visible' : 'hidden';

    const showTuneBar = this.tuneBarOpen && showControls;
    this.tuneBar.hidden = !showTuneBar;
    this.tuneBar.classList.toggle('is-open', showTuneBar);
    this.tuneBtn.setAttribute('aria-expanded', String(this.tuneBarOpen));
    this.tuneBtn.setAttribute('aria-pressed', String(this.tuneBarOpen));

    // Sync tuning slider DOM only when values change externally (never fight active thumb drag)
    const s = state.settings;
    const tuneSig = `${s.maxHp}:${s.moveSpeedScale}:${s.jumpHeightScale}:${s.fallSpeedScale}:${s.jumpHoldTime}:${s.knockbackScale}:${Math.round((s.sfxVolume ?? 0.7) * 100)}`;
    if (tuneSig !== this.lastTuneSig) {
      this.lastTuneSig = tuneSig;
      const active = document.activeElement;
      for (const ref of this.tuneSliders) {
        if (ref.input === active) continue;
        const val = ref.readValue(s);
        ref.input.value = String(val);
        const text = ref.format(val);
        ref.valEl.textContent = text;
        syncRangeCss(ref.input, text);
      }
    }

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
        winsNeeded > 0 ? `R${state.roundNumber} · FT${winsNeeded}` : `R${state.roundNumber} · ENDLESS`;
      this.scoreboard.appendChild(roundBadge);

      if (isTeams) {
        for (const team of [0, 1]) {
          const members = state.players.filter((p) => p.team % 2 === team);
          const teamWins = members.reduce((max, p) => Math.max(max, p.roundsWon), 0);
          const anyAlive = members.some((p) => p.alive);
          const pill = document.createElement('div');
          pill.className = `ld-score-pill${anyAlive ? '' : ' is-ko'}`;
          pill.style.setProperty('--pill-color', team === 0 ? '#00e8ff' : '#ff3b4e');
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

    // Round Over: non-blocking sleek banner in Endless mode (bestOf === 0), classic modal otherwise
    const isRoundOver = state.phase === 'round_over';
    const isEndless = state.settings.bestOf === 0;
    this.endlessBanner.classList.toggle('is-visible', isRoundOver && isEndless);
    this.roundOverlay.classList.toggle('is-visible', isRoundOver && !isEndless);

    if (isRoundOver) {
      const sig = `${state.roundNumber}:${isEndless}:${state.roundWinnerId}:${state.roundWinnerTeam}`;
      if (sig !== this.lastRoundSig) {
        this.lastRoundSig = sig;
        let label = 'DRAW';
        let color = '#ffe600';
        if (state.settings.mode === '2v2' && state.roundWinnerTeam !== null) {
          const isA = state.roundWinnerTeam % 2 === 0;
          label = isA ? 'TEAM A WINS!' : 'TEAM B WINS!';
          color = isA ? '#00e8ff' : '#ff3b4e';
        } else {
          const winner = state.players.find((p) => p.id === state.roundWinnerId);
          label = winner ? `P${winner.id + 1} WINS!` : 'DRAW!';
          color = winner?.color ?? '#ffe600';
        }

        if (isEndless) {
          this.endlessText.textContent = `${label} · Next round...`;
          this.endlessBanner.style.setProperty('--winner-color', color);
        } else {
          this.roundTitle.textContent = label;
          this.roundTitle.style.setProperty('--winner-color', color);
          this.roundSub.textContent = `Round ${state.roundNumber} complete · Next round starting shortly`;
        }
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
          this.matchTitle.style.setProperty('--winner-color', isA ? '#00e8ff' : '#ff3b4e');
        } else {
          const champ = state.players.find((p) => p.id === state.matchWinnerId);
          this.matchTitle.textContent = champ
            ? `P${champ.id + 1} ${champ.name.toUpperCase()} WINS!`
            : 'MATCH COMPLETE';
          this.matchTitle.style.setProperty('--winner-color', champ?.color ?? '#ffe600');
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
