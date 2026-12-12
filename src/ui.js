// ui.js — score panels, meta line, status log, overlays, themes, a11y text.

import { hex, isClassic, boardCellCount } from './game.js';
import { cellCount } from './hex.js';
import {
  themes as THEME_LIST,
  themeIds,
  getTheme,
  applyTheme as applyManifestTheme,
} from './themes.js';

export const THEMES = ['auto', ...themeIds];
export const RADII = [1, 2, 3, 4];

const SWATCH_KEYS = ['canvas', 'surface', 'brand', 'accent'];

export function normalizeTheme(id) {
  if (!id || id === 'auto' || id === 'system') return 'auto';
  if (id === 'contrast' || id === 'highContrast') return 'hardcoreMode';
  if (id === 'dark') return 'mainMenu';
  if (id === 'light') return 'newGame';
  if (id === 'blueprint') return 'hydroZone';
  if (id === 'forest') return 'jungleBiome';
  if (id === 'terracotta') return 'questLog';
  if (id === 'matcha') return 'powerUp';
  return themeIds.includes(id) ? id : 'auto';
}

function fillSwatches(container, swatches) {
  container.replaceChildren();
  if (!swatches) return;
  for (const key of SWATCH_KEYS) {
    const color = swatches[key];
    if (!color) continue;
    const chip = document.createElement('i');
    chip.style.background = color;
    container.append(chip);
  }
}

function buildSwatches(swatches) {
  const wrap = document.createElement('span');
  wrap.className = 'theme-chips';
  wrap.setAttribute('aria-hidden', 'true');
  fillSwatches(wrap, swatches);
  return wrap;
}

const $ = (id) => document.getElementById(id);

export class UI {
  constructor({ hexMode = true } = {}) {
    this.hexMode = hexMode;
    this.el = {
      score: $('score'),
      best: $('best'),
      gain: $('gain'),
      moves: $('moves'),
      time: $('time'),
      undos: $('undos'),
      seed: $('seed'),
      log: $('log'),
      live: $('live'),
      board: $('board'),
      overlay: $('overlay'),
      kicker: $('ov-kicker'),
      title: $('ov-title'),
      sub: $('ov-sub'),
      body: $('ov-body'),
      actions: $('ov-actions'),
      scorePanel: $('score-panel'),
      classicBadge: $('classic-badge'),
      diffBadge: $('diff-badge'),
      diffSelect: $('diff-select'),
      classicBtn: $('btn-classic'),
      themePicker: $('theme-picker'),
      themeBtn: $('btn-theme'),
      themeChips: $('btn-theme-chips'),
      themeLabel: $('btn-theme-label'),
      themePopover: $('theme-popover'),
    };
    this.lines = [];
    this.overlay = null; // { kind, onDismiss }
    this.lastFocus = null;
    this.theme = 'auto';
    this.resolvedTheme = 'mainMenu';
    this.themeOptions = new Map();
    this.darkMQ = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
    this.el.overlay.addEventListener('click', (e) => {
      if (e.target === this.el.overlay) this.dismiss();
    });
  }

  /* ---- formatting ---- */

  fmt(n) {
    return this.hexMode ? `0x${hex(n)}` : String(n);
  }

  setHexMode(on) {
    this.hexMode = on;
  }

  formatTime(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  /* ---- panels ---- */

  update(state, diffCfg = null) {
    const classic = isClassic(state);
    this.el.score.textContent = this.fmt(state.score);
    this.el.best.textContent = this.fmt(state.best);
    this.el.moves.textContent = `moves ${this.fmt(state.moves)}`;
    if (diffCfg && diffCfg.undoDepth === 0) {
      this.el.undos.textContent = 'undos off';
    } else {
      const star = state.undos === 0 && state.moves > 0 ? ' ★' : '';
      this.el.undos.textContent = `undos ${this.fmt(state.undos)}${star}`;
    }
    this.updateTime(state);
    this.el.scorePanel.title = `${this.hexMode ? 'HEX' : 'DEC'} — click to toggle`;
    if (this.el.classicBadge) this.el.classicBadge.hidden = !classic;
    if (this.el.classicBtn) {
      this.el.classicBtn.setAttribute('aria-pressed', String(classic));
      this.el.classicBtn.classList.toggle('active-mode', classic);
    }
    this.describe(state);
  }

  initDifficultyPicker(populateSelect, onDifficulty) {
    this._populateDifficultySelect = populateSelect;
    this._onDifficulty = onDifficulty;
    const sel = this.el.diffSelect;
    if (!sel) return;
    populateSelect(sel);
    sel.addEventListener('change', () => {
      onDifficulty(sel.value);
    });
  }

  setDifficulty(info) {
    if (!info) return;
    if (this.el.diffSelect && this.el.diffSelect.value !== info.id) {
      this.el.diffSelect.value = info.id;
    }
    if (this.el.diffBadge) {
      const isNormal = info.id === 'grade-10';
      this.el.diffBadge.hidden = isNormal;
      this.el.diffBadge.textContent = info.shortLabel;
      this.el.diffBadge.title = `Difficulty: ${info.label}`;
      this.el.diffBadge.setAttribute('aria-label', `Difficulty: ${info.label}`);
    }
    const overlaySel = this.el.body?.querySelector('[data-difficulty-select]');
    if (overlaySel && overlaySel.value !== info.id) {
      overlaySel.value = info.id;
    }
  }

  updateTime(state) {
    this.el.time.textContent = this.formatTime(state.elapsedMs);
  }

  setSeed(seed) {
    this.el.seed.textContent = `seed 0x${hex(seed)}`;
  }

  flashGain(n) {
    const g = this.el.gain;
    g.textContent = `+${this.fmt(n)}`;
    g.classList.remove('show');
    void g.offsetWidth;
    g.classList.add('show');
  }

  /* ---- status log & a11y ---- */

  log(text) {
    this.lines.push(text.startsWith('>') ? text : `> ${text}`);
    if (this.lines.length > 6) this.lines.shift();
    this.el.log.replaceChildren(
      ...this.lines.map((l) => {
        const s = document.createElement('span');
        s.textContent = l;
        return s;
      })
    );
  }

  announce(text) {
    this.el.live.textContent = '';
    requestAnimationFrame(() => {
      this.el.live.textContent = text;
    });
  }

  describe(state) {
    const classic = isClassic(state);
    const fmtVal = (v) => (classic ? String(v) : `0x${hex(v)}`);
    const parts = state.tiles
      .slice()
      .sort((a, b) => b.value - a.value)
      .map((t) => `${fmtVal(t.value)} at ${t.q},${t.r}`);
    const prefix = classic
      ? `classic 4 by 4 board, ${state.tiles.length} of ${boardCellCount(state)} cells filled.`
      : `hex board radius ${state.radius}, ${state.tiles.length} of ${cellCount(state.radius)} cells filled.`;
    this.el.board.setAttribute('aria-label', `${prefix} ${parts.join('; ')}`);
  }

  /* ---- overlays ---- */

  isOverlayOpen() {
    return this.overlay !== null;
  }

  overlayKind() {
    return this.overlay?.kind ?? null;
  }

  /**
   * @param {object} o
   * @param {string} o.kind
   * @param {string} [o.kicker]
   * @param {string} o.title
   * @param {string} [o.sub]
   * @param {string|Node|null} [o.body]  string → <pre>
   * @param {{label:string,key?:string,primary?:boolean,onClick:Function}[]} [o.buttons]
   * @param {Function|null|false} [o.onDismiss]  false = not dismissible
   */
  showOverlay({ kind, kicker = '', title, sub = '', body = null, buttons = [], onDismiss = null }) {
    const { overlay, kicker: k, title: t, sub: s, body: b, actions } = this.el;
    if (!this.overlay) this.lastFocus = document.activeElement;
    overlay.dataset.kind = kind;
    k.textContent = kicker;
    t.textContent = title;
    s.textContent = sub;
    b.replaceChildren();
    if (typeof body === 'string') {
      const pre = document.createElement('pre');
      pre.textContent = body;
      b.append(pre);
    } else if (body) {
      b.append(body);
    }
    actions.replaceChildren(
      ...buttons.map(({ label, key, primary, onClick }) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `btn${primary ? ' primary' : ''}`;
        btn.append(document.createTextNode(label));
        if (key) {
          const kb = document.createElement('kbd');
          kb.textContent = key;
          btn.append(kb);
        }
        btn.addEventListener('click', onClick);
        return btn;
      })
    );
    overlay.hidden = false;
    this.overlay = { kind, onDismiss };
    const focusTarget = actions.querySelector('.primary') || actions.querySelector('button');
    focusTarget?.focus({ preventScroll: true });
  }

  hideOverlay() {
    if (!this.overlay) return;
    this.overlay = null;
    this.el.overlay.hidden = true;
    this.el.overlay.dataset.kind = '';
    const f = this.lastFocus;
    this.lastFocus = null;
    if (f && typeof f.focus === 'function' && f !== document.body) f.focus({ preventScroll: true });
  }

  /** Esc / backdrop click. Runs the overlay's onDismiss unless it's false. */
  dismiss() {
    if (!this.overlay) return;
    const cb = this.overlay.onDismiss;
    if (cb === false) return;
    this.hideOverlay();
    if (typeof cb === 'function') cb();
  }

  /* ---- theme ---- */

  resolvedThemeDescriptor(id = this.theme) {
    if (id === 'auto') {
      const dark = !this.darkMQ || this.darkMQ.matches;
      return getTheme(dark ? 'mainMenu' : 'newGame') ?? THEME_LIST[0];
    }
    return getTheme(id) ?? THEME_LIST[0];
  }

  initThemePicker(onTheme) {
    const { themePicker, themeBtn, themePopover } = this.el;
    if (!themePicker || !themeBtn || !themePopover) return;

    themePopover.replaceChildren();
    this.themeOptions.clear();

    const addOption = (id, label, swatches) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-option';
      btn.setAttribute('role', 'option');
      btn.dataset.themeId = id;
      btn.append(buildSwatches(swatches), document.createTextNode(label));
      btn.addEventListener('click', () => {
        onTheme(id);
        this.closeThemePicker();
      });
      themePopover.append(btn);
      this.themeOptions.set(id, btn);
    };

    const autoDesc = this.resolvedThemeDescriptor('auto');
    addOption('auto', 'Auto (System)', autoDesc?.swatches);

    const groups = [
      ['Light', THEME_LIST.filter((t) => t.colorScheme === 'light')],
      ['Dark', THEME_LIST.filter((t) => t.colorScheme === 'dark')],
    ];
    for (const [heading, list] of groups) {
      if (!list.length) continue;
      const title = document.createElement('div');
      title.className = 'theme-group-title';
      title.textContent = heading;
      themePopover.append(title);
      for (const t of list) addOption(t.id, t.label, t.swatches);
    }

    themeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = themePopover.hidden;
      themePopover.hidden = !open;
      themeBtn.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('click', (e) => {
      if (!themePopover.hidden && !themePicker.contains(e.target)) {
        this.closeThemePicker();
      }
    });
  }

  isThemePickerOpen() {
    return !!this.el.themePopover && !this.el.themePopover.hidden;
  }

  closeThemePicker() {
    if (!this.el.themePopover) return;
    this.el.themePopover.hidden = true;
    this.el.themeBtn?.setAttribute('aria-expanded', 'false');
  }

  applyTheme(resolvedId, { choice = resolvedId } = {}) {
    this.theme = choice || 'auto';
    this.resolvedTheme = resolvedId;
    applyManifestTheme(resolvedId);
    document.documentElement.dataset.themePref = this.theme;

    const desc = getTheme(resolvedId) ?? this.resolvedThemeDescriptor(this.theme);
    if (this.el.themeChips) fillSwatches(this.el.themeChips, desc?.swatches);
    if (this.el.themeLabel) {
      const name = this.theme === 'auto' ? 'auto' : (desc?.label.toLowerCase() ?? this.theme);
      this.el.themeLabel.textContent = `theme: ${name}`;
    } else if (this.el.themeBtn) {
      this.el.themeBtn.textContent = `theme: ${this.theme}`;
    }

    const selectedKey = this.themeOptions.has(this.theme) ? this.theme : resolvedId;
    for (const [id, btn] of this.themeOptions) {
      btn.setAttribute('aria-selected', String(id === selectedKey));
    }

    if (this.overlay?.kind === 'help') {
      const chips = this.el.body?.querySelectorAll('[data-help-theme]');
      if (chips) {
        for (const chip of chips) {
          chip.setAttribute('aria-pressed', String(chip.dataset.helpTheme === selectedKey));
        }
      }
    }
  }

  /* ---- welcome & help overlay content ---- */

  welcomeContent({ classic, best, moves, radius, diffCfg, onMode, onDifficulty }) {
    const frag = document.createDocumentFragment();

    const modeGroup = document.createElement('div');
    modeGroup.className = 'mode-switch';
    modeGroup.setAttribute('role', 'group');
    modeGroup.setAttribute('aria-label', 'Game mode');

    const sigBtn = document.createElement('button');
    sigBtn.type = 'button';
    sigBtn.className = 'mode-pill';
    sigBtn.dataset.modeChoice = 'hex';
    sigBtn.setAttribute('aria-pressed', String(!classic));
    sigBtn.textContent = 'Signature · Hex';
    sigBtn.addEventListener('click', () => onMode(false));

    const clsBtn = document.createElement('button');
    clsBtn.type = 'button';
    clsBtn.className = 'mode-pill';
    clsBtn.dataset.modeChoice = 'classic';
    clsBtn.setAttribute('aria-pressed', String(classic));
    clsBtn.textContent = 'Classic · 4×4';
    clsBtn.addEventListener('click', () => onMode(true));

    modeGroup.append(sigBtn, clsBtn);
    frag.append(modeGroup);

    if (this._populateDifficultySelect && onDifficulty) {
      const diffRow = document.createElement('div');
      diffRow.className = 'overlay-diff-row';
      const lbl = document.createElement('label');
      lbl.htmlFor = 'welcome-diff-select';
      lbl.textContent = 'Difficulty';
      const sel = document.createElement('select');
      sel.id = 'welcome-diff-select';
      sel.className = 'btn diff-select';
      sel.dataset.difficultySelect = 'welcome';
      this._populateDifficultySelect(sel);
      if (diffCfg) sel.value = diffCfg.id;
      sel.addEventListener('change', () => onDifficulty(sel.value));
      diffRow.append(lbl, sel);
      frag.append(diffRow);
    }

    const hint = document.createElement('p');
    hint.className = 'welcome-meta';
    const winVal = diffCfg?.winValue ?? 0x800;
    const useDecimal = classic || !this.hexMode;
    const targetText = useDecimal ? String(winVal) : `0x${hex(winVal)}`;
    const modeSummary = classic
      ? `4×4 square grid · 4 directions · target ${targetText}`
      : `Hex grid r${radius} · 6 directions · target ${targetText}`;
    const diffLabel = diffCfg ? `${diffCfg.shortLabel} · ` : '';
    const bestLabel = best > 0 ? ` · best ${this.fmt(best)}` : '';
    const resumeLabel = moves > 0 ? ` · saved run (${this.fmt(moves)} moves)` : '';
    hint.textContent = `${diffLabel}${modeSummary}${bestLabel}${resumeLabel}`;
    frag.append(hint);

    return frag;
  }

  helpContent({
    classic,
    radius,
    theme,
    diffCfg,
    onMode,
    onRadius,
    onTheme,
    onDifficulty,
    onResetDefaults,
  }) {
    const frag = document.createDocumentFragment();
    const h3 = (txt) => {
      const h = document.createElement('h3');
      h.textContent = txt;
      return h;
    };
    const p = (html) => {
      const e = document.createElement('p');
      e.innerHTML = html;
      return e;
    };

    const winVal = diffCfg?.winValue ?? 0x800;
    const highPct = Math.round((diffCfg?.spawnHighChance ?? 0.1) * 100);
    const thirdPct = Math.round((diffCfg?.spawnThirdChance ?? 0) * 100);
    const basePct = 100 - highPct - thirdPct;
    const useDecimal = classic || !this.hexMode;
    const targetLabel = useDecimal ? String(winVal) : `0x${hex(winVal)}`;
    const spawnDesc = classic
      ? thirdPct > 0
        ? `<code>2</code> (${basePct}%), <code>4</code> (${highPct}%), or <code>8</code> (${thirdPct}%)`
        : highPct > 0
          ? `<code>2</code> (${basePct}%) or a <code>4</code> (${highPct}%)`
          : `<code>2</code> (100%)`
      : thirdPct > 0
        ? `<code>1</code> (${basePct}%), <code>2</code> (${highPct}%), or <code>4</code> (${thirdPct}%)`
        : highPct > 0
          ? `<code>1</code> (${basePct}%) or a <code>2</code> (${highPct}%)`
          : `<code>1</code> (100%)`;

    if (classic) {
      frag.append(
        p(
          '<b>Classic 2048:</b> Slide tiles in <b>four</b> directions on a standard 4×4 square grid. ' +
            'Equal tiles merge and double: <code>2 4 8 16 32 64 128 256 512 1024 2048</code>. ' +
            `Build <b class="gold">${targetLabel}</b> to win. Every move spawns a ${spawnDesc}.`
        )
      );
    } else if (useDecimal) {
      frag.append(
        p(
          'Slide tiles in <b>six</b> directions. Equal tiles touching along the slide merge and double: ' +
            '<code>1 2 4 8 16 32 64 128 256 512 1024 2048</code>. ' +
            `Build <b class="gold">${targetLabel}</b> to win. Every move spawns a ${spawnDesc}.`
        )
      );
    } else {
      frag.append(
        p(
          'Slide tiles in <b>six</b> directions. Equal tiles touching along the slide merge and double. ' +
            'Values are written in <b>hexadecimal</b>: <code>1 2 4 8 10 20 40 80 100 200 400 800</code>. ' +
            `Build <b class="gold">${targetLabel}</b> (${winVal}) to win. Every move spawns a ${spawnDesc}.`
        )
      );
    }

    if (this._populateDifficultySelect && onDifficulty) {
      frag.append(h3('difficulty'));
      const diffRow = document.createElement('div');
      diffRow.className = 'overlay-diff-row';
      const sel = document.createElement('select');
      sel.id = 'help-diff-select';
      sel.className = 'btn diff-select';
      sel.dataset.difficultySelect = 'help';
      sel.setAttribute('aria-label', 'Difficulty level');
      this._populateDifficultySelect(sel);
      if (diffCfg) sel.value = diffCfg.id;
      sel.addEventListener('change', () => onDifficulty(sel.value));
      diffRow.append(sel);
      frag.append(diffRow);
    }

    frag.append(h3('keys'));
    const keys = document.createElement('pre');
    keys.textContent = classic
      ? '   W / ↑         Up\n' +
        ' A / ←   D / →   Left / Right\n' +
        '   S / ↓         Down\n' +
        '\n' +
        ' numpad  8 / 4 6 / 2\n' +
        ' U       undo (also ctrl/cmd+Z)\n' +
        ' P / Esc pause           R  new game\n' +
        ' ?       this help\n' +
        ' swipe the board or tap the pad on touch'
      : '   W   E          NW   NE\n' +
        ' A   S   D   →   W        E\n' +
        '   Z   C          SW   SE\n' +
        '\n' +
        ' arrows  ← → ↑ ↓   shift+↑ = NE, shift+↓ = SW\n' +
        ' numpad  7 9 / 4 6 / 1 3\n' +
        ' U       undo (also ctrl/cmd+Z)\n' +
        ' P / Esc pause           R  new game\n' +
        ' ?       this help\n' +
        ' swipe the board or tap the pad on touch';
    frag.append(keys);

    frag.append(h3('mode'));
    const modes = document.createElement('div');
    modes.className = 'chips';
    modes.setAttribute('role', 'group');
    modes.setAttribute('aria-label', 'game mode');
    for (const [isCls, label] of [
      [false, 'Signature (Hex 6-way)'],
      [true, 'Classic (4×4 2048)'],
    ]) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'chip';
      c.textContent = label;
      c.setAttribute('aria-pressed', String(isCls === classic));
      c.addEventListener('click', () => onMode(isCls));
      modes.append(c);
    }
    frag.append(modes);

    if (!classic) {
      frag.append(h3('board size'));
      const sizes = document.createElement('div');
      sizes.className = 'chips';
      sizes.setAttribute('role', 'group');
      sizes.setAttribute('aria-label', 'board size');
      for (const r of RADII) {
        const c = document.createElement('button');
        c.type = 'button';
        c.className = 'chip';
        c.textContent = `r${r} · ${cellCount(r)} cells`;
        c.setAttribute('aria-pressed', String(r === radius));
        c.addEventListener('click', () => onRadius(r));
        sizes.append(c);
      }
      frag.append(sizes);
    }

    frag.append(h3('theme'));
    const themes = document.createElement('div');
    themes.className = 'chips';
    themes.setAttribute('role', 'group');
    themes.setAttribute('aria-label', 'theme');
    for (const t of THEMES) {
      const desc = this.resolvedThemeDescriptor(t);
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'chip';
      c.dataset.helpTheme = t;
      c.append(
        buildSwatches(desc?.swatches),
        document.createTextNode(t === 'auto' ? 'auto' : (desc?.label.toLowerCase() ?? t))
      );
      c.setAttribute('aria-pressed', String(t === theme));
      c.addEventListener('click', () => {
        onTheme(t);
        for (const other of themes.children)
          other.setAttribute('aria-pressed', String(other === c));
      });
      themes.append(c);
    }
    frag.append(themes);

    if (onResetDefaults) {
      const resetWrap = document.createElement('div');
      resetWrap.className = 'chips';
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'chip';
      resetBtn.textContent = 'Reset to defaults';
      resetBtn.addEventListener('click', () => onResetDefaults());
      resetWrap.append(resetBtn);
      frag.append(resetWrap);
    }

    const undoNote =
      diffCfg && diffCfg.undoDepth === 0
        ? 'Undo is disabled on Insane.'
        : 'Undo is free but counted; a run with zero undos earns a ★.';
    frag.append(
      p(`<small>Click the SCORE panel to switch between HEX and DEC. ${undoNote}</small>`)
    );
    return frag;
  }
}
