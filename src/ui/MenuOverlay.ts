import {
  ALL_WEAPON_IDS,
  DEFAULT_JUMP_HOLD_TIME,
  HEAD_ACCESSORIES,
  PLAYER_MAX_HP,
  PLAYER_PRESETS,
} from '../constants';
import { MAP_LIST } from '../maps/mapRegistry';
import type {
  AbilityTriggerMode,
  ControlSlot,
  GameMode,
  GameState,
  HeadAccessory,
  MapId,
  MatchSettings,
  WeaponCategory,
  WeaponId,
  WeaponMeta,
} from '../types';
import { WEAPON_LIST, WEAPON_META } from '../weapons/weaponRegistry';

export interface MenuCallbacks {
  onQuickSelectPlayers: (count: 1 | 2 | 3 | 4) => void;
  onLaunchMatch: () => void;
  onBackToMenu: () => void;
  onSettingsChange: (patch: Partial<MatchSettings>, rebuildPreview?: boolean) => void;
  onSlotChange: (slotIndex: number, patch: Partial<MatchSettings['slots'][number]>) => void;
  onResetTuning?: () => void;
  onUiClick: () => void;
}

const SPIRIT_SWATCHES: readonly { color: string; rim: string; name: string }[] = [
  { color: '#00e8ff', rim: '#99f8ff', name: 'Cyan' },
  { color: '#ffe600', rim: '#fff699', name: 'Yellow' },
  { color: '#2de64b', rim: '#a6ffb4', name: 'Green' },
  { color: '#ff3b4e', rim: '#ff9ea8', name: 'Red' },
  { color: '#b77cff', rim: '#e1c6ff', name: 'Violet' },
  { color: '#2b95ff', rim: '#9dd0ff', name: 'Cobalt' },
  { color: '#ff8a3d', rim: '#ffc99f', name: 'Orange' },
  { color: '#f4faff', rim: '#ffffff', name: 'White' },
];

const CONTROL_CYCLE: readonly ControlSlot[] = [
  'human',
  'bot_easy',
  'bot_normal',
  'bot_hard',
  'off',
];

const CONTROL_LABELS: Record<ControlSlot, string> = {
  human: 'Human',
  bot_easy: 'CPU · Easy',
  bot_normal: 'CPU · Med',
  bot_hard: 'CPU · Hard',
  off: 'Off',
};

const ACCESSORY_LABELS: Record<HeadAccessory, string> = {
  none: 'None',
  spirit_ears: 'Spirit Ears',
  halo: 'Halo',
  crown: 'Crown',
  horns: 'Horns',
  leaf_crest: 'Leaf Crest',
};

type WeaponFilter = 'all' | WeaponCategory;

const FILTER_TABS: readonly { id: WeaponFilter; label: string }[] = [
  { id: 'all', label: 'All (18)' },
  { id: 'signature', label: 'UNO' },
  { id: 'marvel', label: 'MCU (10)' },
  { id: 'dc', label: 'DC (3)' },
  { id: 'water', label: 'Water' },
  { id: 'fantasy', label: 'Fantasy' },
];

function accessorySvg(acc: HeadAccessory): string {
  const base = 'width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  switch (acc) {
    case 'spirit_ears':
      return `<svg ${base}><circle cx="12" cy="14" r="5"/><path d="M9 10 C6 5 4 4 4 3 C7 4 9 7 10 9"/><path d="M15 10 C18 5 20 4 20 3 C17 4 15 7 14 9"/></svg>`;
    case 'halo':
      return `<svg ${base}><circle cx="12" cy="15" r="5"/><ellipse cx="12" cy="6.5" rx="6" ry="2"/></svg>`;
    case 'crown':
      return `<svg ${base}><path d="M5 17 L6 8 L10 12 L12 6 L14 12 L18 8 L19 17 Z"/></svg>`;
    case 'horns':
      return `<svg ${base}><circle cx="12" cy="14" r="5"/><path d="M8.5 10 Q5 6 7 3"/><path d="M15.5 10 Q19 6 17 3"/></svg>`;
    case 'leaf_crest':
      return `<svg ${base}><circle cx="12" cy="15" r="4.5"/><path d="M12 10.5 Q12 4 18 4 Q16 9 12 10.5 Z"/></svg>`;
    default:
      return `<svg ${base}><circle cx="12" cy="12" r="5"/></svg>`;
  }
}

function attachLightDismissFallback(dialog: HTMLDialogElement): void {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const isOutside = (e: PointerEvent): boolean => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  dialog.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e);
  });
  dialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e)) {
      dialog.close();
    }
    pressedOutside = false;
  });
}

function randomWeaponId(exclude?: WeaponId): WeaponId {
  const pool =
    exclude && ALL_WEAPON_IDS.length > 1
      ? ALL_WEAPON_IDS.filter((id) => id !== exclude)
      : ALL_WEAPON_IDS;
  return pool[Math.floor(Math.random() * pool.length)] ?? 'uno_deck';
}

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.matchMedia?.('(display-mode: fullscreen)').matches === true
  );
}

/**
 * Ori-inspired glassmorphic Title Screen, 4-slot Match Setup, 18-Weapon Picker modal,
 * and Settings modal built with native accessible `<dialog>`, `<input type="range">`, and switches.
 */
export class MenuOverlay {
  private readonly layer: HTMLElement;
  private readonly callbacks: MenuCallbacks;

  private readonly titleEl: HTMLDivElement;
  private readonly setupEl: HTMLDivElement;
  private readonly rotateBanner: HTMLDivElement;
  private readonly weaponDialog: HTMLDialogElement;
  private readonly settingsDialog: HTMLDialogElement;

  private readonly fightersGrid: HTMLDivElement;
  private readonly mapsStrip: HTMLDivElement;
  private readonly modeSegmented: HTMLDivElement;
  private readonly bestOfSegmented: HTMLDivElement;

  private readonly weaponTitleEl: HTMLHeadingElement;
  private readonly weaponTabsEl: HTMLDivElement;
  private readonly weaponGridEl: HTMLDivElement;
  private readonly weaponRandomBtn: HTMLButtonElement;

  private readonly settingsBodyEl: HTMLDivElement;

  private weaponPickerSlot: number | null = null;
  private weaponFilter: WeaponFilter = 'all';
  private lastState: GameState | null = null;
  private tipDismissed = false;
  private lastSetupSig = '';
  private lastPhase = '';

  constructor(layer: HTMLElement, callbacks: MenuCallbacks) {
    this.layer = layer;
    this.callbacks = callbacks;
    this.layer.classList.add('ld-menu');

    // Non-blocking portrait helper banner
    this.rotateBanner = document.createElement('div');
    this.rotateBanner.className = 'ld-rotate-banner';
    this.rotateBanner.setAttribute('role', 'status');
    this.rotateBanner.innerHTML =
      '<span>Rotate to landscape for the best multi-touch arena view</span>';
    const dismissRotate = document.createElement('button');
    dismissRotate.type = 'button';
    dismissRotate.className = 'ld-tip-dismiss';
    dismissRotate.setAttribute('aria-label', 'Dismiss orientation tip');
    dismissRotate.textContent = '×';
    dismissRotate.addEventListener('click', () => {
      this.rotateBanner.classList.add('is-dismissed');
    });
    this.rotateBanner.appendChild(dismissRotate);

    // Title screen
    this.titleEl = this.buildTitleScreen();

    // Match setup screen
    const setupBuilt = this.buildSetupScreen();
    this.setupEl = setupBuilt.root;
    this.fightersGrid = setupBuilt.fightersGrid;
    this.mapsStrip = setupBuilt.mapsStrip;
    this.modeSegmented = setupBuilt.modeSegmented;
    this.bestOfSegmented = setupBuilt.bestOfSegmented;

    // 18-Weapon Picker native <dialog>
    const wp = this.buildWeaponDialog();
    this.weaponDialog = wp.dialog;
    this.weaponTitleEl = wp.title;
    this.weaponTabsEl = wp.tabs;
    this.weaponGridEl = wp.grid;
    this.weaponRandomBtn = wp.randomBtn;

    // Settings native <dialog>
    const sd = this.buildSettingsDialog();
    this.settingsDialog = sd.dialog;
    this.settingsBodyEl = sd.body;

    this.layer.append(
      this.rotateBanner,
      this.titleEl,
      this.setupEl,
      this.weaponDialog,
      this.settingsDialog,
    );
  }

  private buildTitleScreen(): HTMLDivElement {
    const root = document.createElement('div');
    root.className = 'ld-title-screen';

    const emblem = document.createElement('div');
    emblem.className = 'ld-emblem';

    const kicker = document.createElement('span');
    kicker.className = 'ld-emblem-kicker';
    kicker.textContent = '1–4 Player Touch Arena';

    const title = document.createElement('h1');
    title.className = 'ld-title';
    title.textContent = 'LUMEN DUELIST';

    const divider = document.createElement('div');
    divider.className = 'ld-rune-divider';
    divider.setAttribute('aria-hidden', 'true');
    const diamond = document.createElement('span');
    diamond.className = 'ld-rune-diamond';
    divider.appendChild(diamond);

    const tagline = document.createElement('p');
    tagline.className = 'ld-tagline';
    tagline.textContent = '18 mythic relics · 6 arenas · Domain Expansions';

    emblem.append(kicker, title, divider, tagline);

    const launchGrid = document.createElement('div');
    launchGrid.className = 'ld-player-launch-grid';

    const counts: Array<{ count: 1 | 2 | 3 | 4; label: string; sub: string }> = [
      { count: 1, label: '1 Player', sub: 'Solo vs CPU' },
      { count: 2, label: '2 Players', sub: 'Corner Duel' },
      { count: 3, label: '3 Players', sub: 'Triple Brawl' },
      { count: 4, label: '4 Players', sub: '4-Corner Chaos' },
    ];

    for (const item of counts) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ld-launch-card ld-launch-p${item.count}`;

      const orbs = document.createElement('div');
      orbs.className = 'ld-launch-orbs';
      orbs.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < item.count; i++) {
        const orb = document.createElement('span');
        orb.className = 'ld-launch-orb';
        const c = PLAYER_PRESETS[i]?.color ?? '#00e8ff';
        orb.style.background = c;
        orb.style.color = c;
        orbs.appendChild(orb);
      }

      const label = document.createElement('span');
      label.className = 'ld-launch-label';
      label.textContent = item.label;

      const sub = document.createElement('span');
      sub.className = 'ld-launch-sub';
      sub.textContent = item.sub;

      btn.append(orbs, label, sub);
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onQuickSelectPlayers(item.count);
      });
      launchGrid.appendChild(btn);
    }

    const actions = document.createElement('div');
    actions.className = 'ld-title-secondary-actions';

    const arsenalBtn = document.createElement('button');
    arsenalBtn.type = 'button';
    arsenalBtn.className = 'ld-btn ld-btn-primary';
    arsenalBtn.textContent = 'Arsenal · 18 Weapons';
    arsenalBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.openWeaponPicker(null);
    });

    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'ld-btn';
    settingsBtn.textContent = 'Settings';
    settingsBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.openSettings();
    });

    actions.append(arsenalBtn, settingsBtn);
    root.append(emblem, launchGrid, actions);

    // Subtle dismissible iPad PWA install tip when not running standalone.
    if (!isStandalonePwa() && !this.tipDismissed) {
      const tip = document.createElement('div');
      tip.className = 'ld-tip-pill';
      const tipText = document.createElement('span');
      tipText.textContent = 'iPad tip: Share → Add to Home Screen for fullscreen play';
      const tipClose = document.createElement('button');
      tipClose.type = 'button';
      tipClose.className = 'ld-tip-dismiss';
      tipClose.setAttribute('aria-label', 'Dismiss Home Screen tip');
      tipClose.textContent = '×';
      tipClose.addEventListener('click', () => {
        this.tipDismissed = true;
        tip.remove();
      });
      tip.append(tipText, tipClose);
      root.appendChild(tip);
    }

    return root;
  }

  private buildSetupScreen(): {
    root: HTMLDivElement;
    fightersGrid: HTMLDivElement;
    mapsStrip: HTMLDivElement;
    modeSegmented: HTMLDivElement;
    bestOfSegmented: HTMLDivElement;
  } {
    const root = document.createElement('div');
    root.className = 'ld-setup-screen';

    const header = document.createElement('div');
    header.className = 'ld-setup-header';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'ld-btn ld-btn-ghost';
    backBtn.textContent = '← Title';
    backBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onBackToMenu();
    });

    const heading = document.createElement('h1');
    heading.className = 'ld-setup-heading';
    heading.textContent = 'Match Setup';

    const headerRight = document.createElement('div');
    headerRight.className = 'ld-setup-toggles';

    const arsenalBtn = document.createElement('button');
    arsenalBtn.type = 'button';
    arsenalBtn.className = 'ld-btn ld-btn-sm';
    arsenalBtn.textContent = 'Arsenal';
    arsenalBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.openWeaponPicker(null);
    });

    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'ld-btn ld-btn-sm';
    settingsBtn.textContent = 'Settings';
    settingsBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.openSettings();
    });

    headerRight.append(arsenalBtn, settingsBtn);
    header.append(backBtn, heading, headerRight);

    const fightersGrid = document.createElement('div');
    fightersGrid.className = 'ld-fighters-grid';

    const mapSection = document.createElement('div');
    mapSection.className = 'ld-map-section';
    const mapLabel = document.createElement('span');
    mapLabel.className = 'ld-section-label';
    mapLabel.textContent = 'Arena Sanctuary';
    const mapsStrip = document.createElement('div');
    mapsStrip.className = 'ld-maps-strip';
    mapsStrip.setAttribute('role', 'region');
    mapsStrip.setAttribute('aria-label', 'Arena map selector');
    mapsStrip.tabIndex = 0;
    mapSection.append(mapLabel, mapsStrip);

    const footer = document.createElement('div');
    footer.className = 'ld-setup-footer';

    const leftGroup = document.createElement('div');
    leftGroup.className = 'ld-setup-toggles';

    const modeSegmented = document.createElement('div');
    modeSegmented.className = 'ld-segmented';
    modeSegmented.setAttribute('role', 'group');
    modeSegmented.setAttribute('aria-label', 'Game mode');

    const bestOfSegmented = document.createElement('div');
    bestOfSegmented.className = 'ld-segmented';
    bestOfSegmented.setAttribute('role', 'group');
    bestOfSegmented.setAttribute('aria-label', 'Series length');

    leftGroup.append(modeSegmented, bestOfSegmented);

    const duelBtn = document.createElement('button');
    duelBtn.type = 'button';
    duelBtn.className = 'ld-btn ld-btn-duel';
    duelBtn.textContent = 'DUEL!';
    duelBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onLaunchMatch();
    });

    footer.append(leftGroup, duelBtn);
    root.append(header, fightersGrid, mapSection, footer);

    return { root, fightersGrid, mapsStrip, modeSegmented, bestOfSegmented };
  }

  private buildWeaponDialog(): {
    dialog: HTMLDialogElement;
    title: HTMLHeadingElement;
    tabs: HTMLDivElement;
    grid: HTMLDivElement;
    randomBtn: HTMLButtonElement;
  } {
    const dialog = document.createElement('dialog');
    dialog.className = 'ld-dialog';
    dialog.setAttribute('closedby', 'any');
    dialog.setAttribute('aria-labelledby', 'ld-weapon-dialog-title');

    const header = document.createElement('div');
    header.className = 'ld-dialog-header';

    const title = document.createElement('h1');
    title.id = 'ld-weapon-dialog-title';
    title.className = 'ld-dialog-title';
    title.textContent = 'Arsenal · 18 Mythic Weapons';

    const headActions = document.createElement('div');
    headActions.className = 'ld-setup-toggles';

    const randomBtn = document.createElement('button');
    randomBtn.type = 'button';
    randomBtn.className = 'ld-btn ld-btn-primary ld-btn-sm';
    randomBtn.textContent = '🎲 Random Weapon';
    randomBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      if (this.weaponPickerSlot !== null && this.lastState) {
        const current = this.lastState.settings.slots[this.weaponPickerSlot]?.weaponId;
        this.callbacks.onSlotChange(this.weaponPickerSlot, { weaponId: randomWeaponId(current) });
        dialog.close();
      }
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ld-btn ld-btn-sm';
    closeBtn.setAttribute('autofocus', '');
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      dialog.close();
    });

    headActions.append(randomBtn, closeBtn);
    header.append(title, headActions);

    const body = document.createElement('div');
    body.className = 'ld-dialog-body';

    const tabs = document.createElement('div');
    tabs.className = 'ld-filter-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Weapon categories');

    const grid = document.createElement('div');
    grid.className = 'ld-weapon-grid';

    body.append(tabs, grid);
    dialog.append(header, body);

    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
    });
    attachLightDismissFallback(dialog);

    return { dialog, title, tabs, grid, randomBtn };
  }

  private buildSettingsDialog(): { dialog: HTMLDialogElement; body: HTMLDivElement } {
    const dialog = document.createElement('dialog');
    dialog.className = 'ld-dialog ld-dialog-compact';
    dialog.setAttribute('closedby', 'any');
    dialog.setAttribute('aria-labelledby', 'ld-settings-dialog-title');

    const header = document.createElement('div');
    header.className = 'ld-dialog-header';

    const title = document.createElement('h1');
    title.id = 'ld-settings-dialog-title';
    title.className = 'ld-dialog-title';
    title.textContent = 'Settings';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ld-btn ld-btn-sm';
    closeBtn.setAttribute('autofocus', '');
    closeBtn.textContent = 'Done';
    closeBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      dialog.close();
    });

    header.append(title, closeBtn);

    const body = document.createElement('div');
    body.className = 'ld-dialog-body';
    if (typeof HTMLInputElement !== 'undefined' && !('switch' in HTMLInputElement.prototype)) {
      body.classList.add('ld-switch-fallback');
    }

    dialog.append(header, body);
    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
    });
    attachLightDismissFallback(dialog);

    return { dialog, body };
  }

  private renderSetupContent(state: GameState): void {
    const settings = state.settings;
    const sig = JSON.stringify({
      mode: settings.mode,
      bestOf: settings.bestOf,
      mapId: settings.mapId,
      slots: settings.slots,
    });
    if (sig === this.lastSetupSig) return;
    this.lastSetupSig = sig;

    // 4 Fighter Cards
    this.fightersGrid.textContent = '';
    settings.slots.forEach((slotCfg, idx) => {
      const card = document.createElement('section');
      card.className = 'ld-fighter-card';
      if (slotCfg.control === 'off') card.classList.add('is-off');
      card.style.setProperty('--slot-color', slotCfg.color);
      card.setAttribute('aria-label', `Stick ${idx + 1} ${slotCfg.name}`);

      const top = document.createElement('div');
      top.className = 'ld-fighter-top';

      const idGroup = document.createElement('div');
      idGroup.className = 'ld-fighter-id';
      const orb = document.createElement('span');
      orb.className = 'ld-fighter-orb';
      orb.setAttribute('aria-hidden', 'true');
      const name = document.createElement('h2');
      name.className = 'ld-fighter-name';
      name.textContent = `Stick ${idx + 1} · ${slotCfg.name}`;
      idGroup.append(orb, name);
      top.appendChild(idGroup);

      if (settings.mode === '2v2') {
        const teamBtn = document.createElement('button');
        teamBtn.type = 'button';
        const team = slotCfg.team % 2;
        teamBtn.className = `ld-team-badge ld-team-${team}`;
        teamBtn.textContent = team === 0 ? 'Team A' : 'Team B';
        teamBtn.setAttribute('aria-label', `Toggle team for Stick ${idx + 1}`);
        teamBtn.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.callbacks.onSlotChange(idx, { team: team === 0 ? 1 : 0 });
        });
        top.appendChild(teamBtn);
      }

      // Control cycle button (Human / CPU Easy / CPU Med / CPU Hard / Off)
      const controlBtn = document.createElement('button');
      controlBtn.type = 'button';
      controlBtn.className = 'ld-btn ld-slot-control-btn';
      const cLabel = document.createElement('span');
      cLabel.textContent = CONTROL_LABELS[slotCfg.control];
      const cArrow = document.createElement('span');
      cArrow.setAttribute('aria-hidden', 'true');
      cArrow.textContent = '↻';
      controlBtn.append(cLabel, cArrow);
      controlBtn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        const curIdx = CONTROL_CYCLE.indexOf(slotCfg.control);
        const next = CONTROL_CYCLE[(curIdx + 1) % CONTROL_CYCLE.length] ?? 'human';
        this.callbacks.onSlotChange(idx, { control: next });
      });

      // Swatches
      const swatches = document.createElement('div');
      swatches.className = 'ld-swatches';
      for (const sw of SPIRIT_SWATCHES) {
        const swBtn = document.createElement('button');
        swBtn.type = 'button';
        swBtn.className = 'ld-swatch';
        if (slotCfg.color.toLowerCase() === sw.color.toLowerCase()) {
          swBtn.classList.add('is-selected');
        }
        swBtn.style.background = sw.color;
        swBtn.style.color = sw.color;
        swBtn.setAttribute('aria-label', `${sw.name} color for Stick ${idx + 1}`);
        swBtn.setAttribute('aria-pressed', String(slotCfg.color.toLowerCase() === sw.color.toLowerCase()));
        swBtn.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.callbacks.onSlotChange(idx, { color: sw.color, rimColor: sw.rim });
        });
        swatches.appendChild(swBtn);
      }

      // Head accessories
      const accRow = document.createElement('div');
      accRow.className = 'ld-accessory-row';
      for (const acc of HEAD_ACCESSORIES) {
        const accBtn = document.createElement('button');
        accBtn.type = 'button';
        accBtn.className = 'ld-acc-btn';
        if (slotCfg.accessory === acc) accBtn.classList.add('is-selected');
        accBtn.innerHTML = accessorySvg(acc);
        accBtn.title = ACCESSORY_LABELS[acc];
        accBtn.setAttribute('aria-label', `${ACCESSORY_LABELS[acc]} accessory for Stick ${idx + 1}`);
        accBtn.setAttribute('aria-pressed', String(slotCfg.accessory === acc));
        accBtn.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.callbacks.onSlotChange(idx, { accessory: acc });
        });
        accRow.appendChild(accBtn);
      }

      // Weapon pill + Random dice button
      const weaponRow = document.createElement('div');
      weaponRow.className = 'ld-weapon-row';
      const wMeta: WeaponMeta | undefined = WEAPON_META[slotCfg.weaponId];

      const wPill = document.createElement('button');
      wPill.type = 'button';
      wPill.className = 'ld-weapon-pill';
      wPill.style.setProperty('--weapon-color', wMeta?.color ?? '#38f6ff');
      const wName = document.createElement('span');
      wName.className = 'ld-weapon-pill-name';
      wName.textContent = wMeta?.name ?? slotCfg.weaponId;
      const wSub = document.createElement('span');
      wSub.className = 'ld-weapon-pill-sub';
      wSub.textContent = wMeta ? `${wMeta.abilityName} · ${wMeta.domainName}` : 'Choose weapon';
      wPill.append(wName, wSub);
      wPill.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.openWeaponPicker(idx);
      });

      const diceBtn = document.createElement('button');
      diceBtn.type = 'button';
      diceBtn.className = 'ld-btn ld-dice-btn';
      diceBtn.textContent = '🎲';
      diceBtn.setAttribute('aria-label', `Random weapon for Stick ${idx + 1}`);
      diceBtn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onSlotChange(idx, { weaponId: randomWeaponId(slotCfg.weaponId) });
      });

      weaponRow.append(wPill, diceBtn);
      card.append(top, controlBtn, swatches, accRow, weaponRow);
      this.fightersGrid.appendChild(card);
    });

    // 6-Map Selector Bar + Random
    this.mapsStrip.textContent = '';
    const mapEntries: Array<{
      id: MapId | 'random';
      name: string;
      subtitle: string;
      bg: string;
    }> = [
      ...MAP_LIST.map((m) => ({
        id: m.id,
        name: m.name,
        subtitle: m.subtitle,
        bg: `linear-gradient(155deg, ${m.colorScript.skyTop} 0%, ${m.colorScript.skyHorizon} 55%, ${m.colorScript.biolumAccent} 82%, ${m.colorScript.hazardGlow} 100%)`,
      })),
      {
        id: 'random' as const,
        name: 'Random Arena',
        subtitle: 'Shuffle each match',
        bg: 'conic-gradient(from 140deg, #0d3a4b, #38f6ff, #ffd15c, #ff5e7e, #3df59b, #0d3a4b)',
      },
    ];

    for (const entry of mapEntries) {
      const mBtn = document.createElement('button');
      mBtn.type = 'button';
      mBtn.className = 'ld-map-card';
      const selected = settings.mapId === entry.id;
      if (selected) mBtn.classList.add('is-selected');
      mBtn.style.setProperty('--map-bg', entry.bg);
      mBtn.setAttribute('aria-pressed', String(selected));

      const mName = document.createElement('span');
      mName.className = 'ld-map-card-name';
      mName.textContent = entry.name;
      const mSub = document.createElement('span');
      mSub.className = 'ld-map-card-sub';
      mSub.textContent = entry.subtitle;
      mBtn.append(mName, mSub);
      mBtn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onSettingsChange({ mapId: entry.id }, true);
      });
      this.mapsStrip.appendChild(mBtn);
    }

    // Mode toggle (FFA / 1v1 / 2v2)
    this.modeSegmented.textContent = '';
    const modes: Array<{ id: GameMode; label: string }> = [
      { id: 'ffa', label: 'FFA' },
      { id: '1v1', label: '1v1' },
      { id: '2v2', label: '2v2' },
    ];
    for (const mode of modes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ld-seg-btn';
      if (settings.mode === mode.id) btn.classList.add('is-active');
      btn.textContent = mode.label;
      btn.setAttribute('aria-pressed', String(settings.mode === mode.id));
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onSettingsChange({ mode: mode.id });
      });
      this.modeSegmented.appendChild(btn);
    }

    // Best-of toggle (Endless primary default / Bo3 / Bo5)
    this.bestOfSegmented.textContent = '';
    const series: Array<{ value: number; label: string }> = [
      { value: 0, label: 'Endless' },
      { value: 3, label: 'Bo3' },
      { value: 5, label: 'Bo5' },
    ];
    for (const opt of series) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ld-seg-btn';
      if (settings.bestOf === opt.value) btn.classList.add('is-active');
      btn.textContent = opt.label;
      btn.setAttribute('aria-pressed', String(settings.bestOf === opt.value));
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onSettingsChange({ bestOf: opt.value });
      });
      this.bestOfSegmented.appendChild(btn);
    }
  }

  private renderWeaponPickerContent(): void {
    const slotCfg =
      this.weaponPickerSlot !== null ? this.lastState?.settings.slots[this.weaponPickerSlot] : null;
    this.weaponTitleEl.textContent =
      slotCfg !== null && slotCfg !== undefined
        ? `Choose Weapon · Stick ${slotCfg.slotIndex + 1} (${slotCfg.name})`
        : 'Arsenal · 18 Mythic Weapons';
    this.weaponRandomBtn.hidden = this.weaponPickerSlot === null;

    this.weaponTabsEl.textContent = '';
    for (const tab of FILTER_TABS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = 'ld-btn ld-btn-sm';
      const active = this.weaponFilter === tab.id;
      if (active) btn.classList.add('ld-pill-active');
      btn.setAttribute('aria-selected', String(active));
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.weaponFilter = tab.id;
        this.renderWeaponPickerContent();
      });
      this.weaponTabsEl.appendChild(btn);
    }

    const filtered =
      this.weaponFilter === 'all'
        ? WEAPON_LIST
        : WEAPON_LIST.filter((w) => w.category === this.weaponFilter);

    this.weaponGridEl.textContent = '';
    for (const w of filtered) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'ld-weapon-card';
      if (slotCfg && slotCfg.weaponId === w.id) {
        card.classList.add('is-selected');
      }
      card.style.setProperty('--w-color', w.color);
      card.style.setProperty('--w-glow', w.glowColor);

      const head = document.createElement('div');
      head.className = 'ld-weapon-card-head';
      const wName = document.createElement('span');
      wName.className = 'ld-weapon-card-name';
      wName.textContent = w.name;
      const cat = document.createElement('span');
      cat.className = 'ld-weapon-cat';
      cat.textContent = w.category === 'signature' ? 'UNO' : w.category.toUpperCase();
      head.append(wName, cat);

      const desc = document.createElement('p');
      desc.className = 'ld-weapon-desc';
      desc.textContent = `${w.abilityName} — ${w.description}`;

      const dom = document.createElement('div');
      dom.className = 'ld-weapon-domain';
      const domLabel = document.createElement('span');
      domLabel.className = 'ld-weapon-domain-label';
      domLabel.textContent = w.isFullDomain ? 'Domain Expansion' : 'Spirit Overdrive';
      const domName = document.createElement('span');
      domName.className = 'ld-weapon-domain-name';
      domName.textContent = w.domainName;
      const domSub = document.createElement('span');
      domSub.className = 'ld-weapon-domain-sub';
      domSub.textContent = w.domainSubtitle;
      dom.append(domLabel, domName, domSub);

      card.append(head, desc, dom);
      card.addEventListener('click', () => {
        this.callbacks.onUiClick();
        if (this.weaponPickerSlot !== null) {
          this.callbacks.onSlotChange(this.weaponPickerSlot, { weaponId: w.id });
          this.weaponDialog.close();
        }
      });

      this.weaponGridEl.appendChild(card);
    }
  }

  private renderSettingsContent(settings: MatchSettings): void {
    this.settingsBodyEl.textContent = '';

    // 1. Ability Trigger Mode
    const trigRow = document.createElement('div');
    trigRow.className = 'ld-setting-row';
    const trigLabel = document.createElement('div');
    trigLabel.className = 'ld-setting-label-group';
    trigLabel.innerHTML =
      '<span class="ld-setting-title">Ability Trigger Mode</span><span class="ld-setting-hint">How thumbsticks unleash signature weapon abilities</span>';
    const trigSeg = document.createElement('div');
    trigSeg.className = 'ld-segmented';
    const trigModes: Array<{ id: AbilityTriggerMode; label: string }> = [
      { id: 'both', label: 'Both (Release + 2×)' },
      { id: 'release', label: 'Release Only' },
      { id: 'double_tap', label: 'Double-Tap' },
    ];
    for (const tm of trigModes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ld-seg-btn';
      if (settings.abilityTriggerMode === tm.id) btn.classList.add('is-active');
      btn.textContent = tm.label;
      btn.setAttribute('aria-pressed', String(settings.abilityTriggerMode === tm.id));
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.callbacks.onSettingsChange({ abilityTriggerMode: tm.id });
        if (this.lastState) this.renderSettingsContent(this.lastState.settings);
      });
      trigSeg.appendChild(btn);
    }
    trigRow.append(trigLabel, trigSeg);
    this.settingsBodyEl.appendChild(trigRow);

    // 2. Range Sliders helper (supports custom min/max/step/format + optional release chime)
    const addSliderRow = (opts: {
      id: string;
      title: string;
      hint: string;
      min: number;
      max: number;
      step: number;
      value: number;
      format: (raw: number) => string;
      onInput: (raw: number) => void;
      onChange?: () => void;
    }): void => {
      const row = document.createElement('div');
      row.className = 'ld-setting-row';
      const labelGrp = document.createElement('label');
      labelGrp.htmlFor = opts.id;
      labelGrp.className = 'ld-setting-label-group';
      labelGrp.innerHTML = `<span class="ld-setting-title">${opts.title}</span><span class="ld-setting-hint">${opts.hint}</span>`;

      const wrap = document.createElement('div');
      wrap.className = 'ld-slider-wrap';

      const input = document.createElement('input');
      input.type = 'range';
      input.id = opts.id;
      input.className = 'ld-slider';
      input.min = String(opts.min);
      input.max = String(opts.max);
      input.step = String(opts.step);
      const clamped = Math.max(opts.min, Math.min(opts.max, opts.value));
      input.value = String(clamped);

      const valLabel = document.createElement('span');
      valLabel.className = 'ld-slider-val';

      const syncSlider = (): void => {
        const text = opts.format(Number(input.value));
        input.style.setProperty('--attr-min', input.min);
        input.style.setProperty('--attr-max', input.max);
        input.style.setProperty('--control-value', input.value);
        input.setAttribute('aria-valuetext', text);
        valLabel.textContent = text;
      };
      syncSlider();
      input.addEventListener('input', () => {
        syncSlider();
        opts.onInput(Number(input.value));
      });
      if (opts.onChange) {
        input.addEventListener('change', opts.onChange);
      }

      wrap.append(input, valLabel);
      row.append(labelGrp, wrap);
      this.settingsBodyEl.appendChild(row);
    };

    const tuningHeading = document.createElement('div');
    tuningHeading.className = 'ld-settings-section-head';
    const tuningTitle = document.createElement('span');
    tuningTitle.className = 'ld-section-label';
    tuningTitle.textContent = 'Movement & Health Tuning';
    const resetTuningBtn = document.createElement('button');
    resetTuningBtn.type = 'button';
    resetTuningBtn.className = 'ld-btn ld-btn-sm';
    resetTuningBtn.textContent = 'Reset Defaults';
    resetTuningBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      if (this.callbacks.onResetTuning) {
        this.callbacks.onResetTuning();
      } else {
        this.callbacks.onSettingsChange({
          maxHp: PLAYER_MAX_HP,
          moveSpeedScale: 1.0,
          jumpHeightScale: 1.0,
          fallSpeedScale: 1.0,
          jumpHoldTime: DEFAULT_JUMP_HOLD_TIME,
          knockbackScale: 1.0,
        });
      }
      if (this.lastState) this.renderSettingsContent(this.lastState.settings);
    });
    tuningHeading.append(tuningTitle, resetTuningBtn);
    this.settingsBodyEl.appendChild(tuningHeading);

    addSliderRow({
      id: 'ld-tune-dlg-hp',
      title: 'Fighter HP',
      hint: 'Starting & max health for every duelist (50–300)',
      min: 50,
      max: 300,
      step: 10,
      value: settings.maxHp ?? PLAYER_MAX_HP,
      format: (v) => `${Math.round(v)} HP`,
      onInput: (v) => this.callbacks.onSettingsChange({ maxHp: Math.round(v) }),
    });
    addSliderRow({
      id: 'ld-tune-dlg-speed',
      title: 'Move Speed',
      hint: 'Ground & air run responsiveness multiplier',
      min: 0.5,
      max: 2.0,
      step: 0.1,
      value: settings.moveSpeedScale ?? 1.0,
      format: (v) => `${v.toFixed(1)}×`,
      onInput: (v) => this.callbacks.onSettingsChange({ moveSpeedScale: Number(v.toFixed(1)) }),
    });
    addSliderRow({
      id: 'ld-tune-dlg-jump',
      title: 'Jump Height',
      hint: 'Impulse height for ground & air triple jumps',
      min: 0.6,
      max: 1.8,
      step: 0.1,
      value: settings.jumpHeightScale ?? 1.0,
      format: (v) => `${v.toFixed(1)}×`,
      onInput: (v) => this.callbacks.onSettingsChange({ jumpHeightScale: Number(v.toFixed(1)) }),
    });
    addSliderRow({
      id: 'ld-tune-dlg-fall',
      title: 'Fall Gravity',
      hint: 'Lower values feel floatier in mid-air',
      min: 0.4,
      max: 1.6,
      step: 0.1,
      value: settings.fallSpeedScale ?? 1.0,
      format: (v) => `${v.toFixed(1)}×`,
      onInput: (v) => this.callbacks.onSettingsChange({ fallSpeedScale: Number(v.toFixed(1)) }),
    });
    addSliderRow({
      id: 'ld-tune-dlg-hold',
      title: 'Jump Hold Time',
      hint: 'How long holding UP on touch stick triggers a jump',
      min: 0.1,
      max: 1.5,
      step: 0.05,
      value: settings.jumpHoldTime ?? DEFAULT_JUMP_HOLD_TIME,
      format: (v) => `${v.toFixed(2)}s`,
      onInput: (v) => this.callbacks.onSettingsChange({ jumpHoldTime: Number(v.toFixed(2)) }),
    });
    addSliderRow({
      id: 'ld-tune-dlg-knock',
      title: 'Knockback',
      hint: 'Hit launch force multiplier for chaotic brawls',
      min: 0.5,
      max: 2.0,
      step: 0.1,
      value: settings.knockbackScale ?? 1.0,
      format: (v) => `${v.toFixed(1)}×`,
      onInput: (v) => this.callbacks.onSettingsChange({ knockbackScale: Number(v.toFixed(1)) }),
    });

    const audioHeading = document.createElement('div');
    audioHeading.className = 'ld-settings-section-head';
    audioHeading.innerHTML = '<span class="ld-section-label">Audio & Controls</span>';
    this.settingsBodyEl.appendChild(audioHeading);

    addSliderRow({
      id: 'ld-sfx-vol',
      title: 'SFX Volume',
      hint: 'Release slider to play a test chime on iPad',
      min: 0,
      max: 100,
      step: 5,
      value: Math.round((settings.sfxVolume ?? 0.7) * 100),
      format: (v) => `${Math.round(v)}%`,
      onInput: (v) => this.callbacks.onSettingsChange({ sfxVolume: Math.max(0, Math.min(1, v / 100)) }),
      onChange: () => this.callbacks.onUiClick(),
    });
    addSliderRow({
      id: 'ld-amb-vol',
      title: 'Ambient Music',
      hint: 'Soft arena chimes and background bed',
      min: 0,
      max: 100,
      step: 5,
      value: Math.round((settings.ambientVolume ?? 0.35) * 100),
      format: (v) => `${Math.round(v)}%`,
      onInput: (v) => this.callbacks.onSettingsChange({ ambientVolume: Math.max(0, Math.min(1, v / 100)) }),
    });

    // 3. Switch toggles helper
    const hasNativeSwitch =
      typeof HTMLInputElement !== 'undefined' && 'switch' in HTMLInputElement.prototype;

    const addSwitchRow = (
      id: string,
      title: string,
      hint: string,
      checked: boolean,
      onChange: (val: boolean) => void,
    ): void => {
      const row = document.createElement('div');
      row.className = 'ld-setting-row';
      const label = document.createElement('label');
      label.htmlFor = id;
      label.className = 'ld-setting-label-group';
      label.innerHTML = `<span class="ld-setting-title">${title}</span><span class="ld-setting-hint">${hint}</span>`;

      const input = document.createElement('input');
      input.type = 'checkbox';
      input.id = id;
      input.className = 'ld-switch';
      input.setAttribute('switch', '');
      if (!hasNativeSwitch) {
        input.setAttribute('role', 'switch');
      }
      input.checked = checked;
      input.addEventListener('change', () => {
        this.callbacks.onUiClick();
        onChange(input.checked);
      });

      row.append(label, input);
      this.settingsBodyEl.appendChild(row);
    };

    addSwitchRow(
      'ld-lefty-mode',
      'Lefty 1P Controls',
      'Places the single-player joystick on the bottom-right corner',
      settings.leftyMode,
      (v) => this.callbacks.onSettingsChange({ leftyMode: v }),
    );
    addSwitchRow(
      'ld-aim-arc',
      'Show Aim Arc',
      'Displays a subtle dotted trajectory preview matching joystick angle',
      settings.showAimArc,
      (v) => this.callbacks.onSettingsChange({ showAimArc: v }),
    );
    addSwitchRow(
      'ld-reduced-motion',
      'Reduced Motion',
      'Softens pulsing glow animations and intense bloom flashes',
      settings.reducedMotion,
      (v) => this.callbacks.onSettingsChange({ reducedMotion: v }),
    );
    addSwitchRow(
      'ld-show-fps',
      'Show FPS Counter',
      'Displays live frame rate in the top-left corner during play',
      settings.showFps,
      (v) => this.callbacks.onSettingsChange({ showFps: v }),
    );
  }

  openWeaponPicker(slotIndex: number | null = null): void {
    this.weaponPickerSlot = slotIndex;
    this.weaponFilter = 'all';
    this.renderWeaponPickerContent();
    if (!this.weaponDialog.open) {
      this.weaponDialog.showModal();
    }
  }

  openSettings(): void {
    if (this.lastState) {
      this.renderSettingsContent(this.lastState.settings);
    }
    if (!this.settingsDialog.open) {
      this.settingsDialog.showModal();
    }
  }

  closeDialogs(): void {
    if (this.weaponDialog.open) this.weaponDialog.close();
    if (this.settingsDialog.open) this.settingsDialog.close();
  }

  render(state: GameState): void {
    this.lastState = state;
    const isMenu = state.phase === 'menu';
    const isSetup = state.phase === 'setup';
    const visible = isMenu || isSetup;

    this.layer.classList.toggle('is-visible', visible);
    this.titleEl.style.display = isMenu ? 'flex' : 'none';
    this.setupEl.style.display = isSetup ? 'flex' : 'none';

    if (isSetup) {
      this.renderSetupContent(state);
    }

    if (this.lastPhase !== state.phase && !visible) {
      this.closeDialogs();
    }
    this.lastPhase = state.phase;
  }

  dispose(): void {
    this.closeDialogs();
    this.layer.textContent = '';
  }
}
