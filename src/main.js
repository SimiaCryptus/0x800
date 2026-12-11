// main.js — wiring: load state → render → input loop. The only module that
// knows about all the others.

import { createGame, move, keepGoing, hex, isClassic } from './game.js';
import { dir, CLASSIC_SIZE } from './hex.js';
import { Renderer } from './render.js';
import { attachInput, buildPad } from './input.js';
import * as store from './storage.js';
import { themes as THEME_LIST } from './themes.js';
import { createThemeSync } from './themeSync.js';
import { UI, RADII } from './ui.js';
import { createUrlSettings } from './urlSettings.js';

const UNDO_DEPTH = 10;

const parseHexSeed = (raw) => {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^0x/i, '');
  if (!/^[0-9a-f]{1,8}$/i.test(cleaned)) return null;
  return Number.parseInt(cleaned, 16) >>> 0;
};

const urlSettings = createUrlSettings({
  schema: {
    classic: {
      key: 'classic',
      default: false,
      parse: (raw) => raw === '1' || raw === 'true',
      serialize: (v) => (v ? '1' : null),
    },
    radius: {
      key: 'r',
      default: 2,
      parse: (raw) => {
        const n = Number.parseInt(raw, 10);
        return RADII.includes(n) ? n : 2;
      },
      serialize: (v) => String(v),
    },
    hexScore: {
      key: 'base',
      default: null,
      parse: (raw) => {
        const v = String(raw || '').toLowerCase();
        if (v === 'dec' || v === '10') return false;
        if (v === 'hex' || v === '16') return true;
        return null;
      },
      serialize: (v) => (v === null ? null : v ? 'hex' : 'dec'),
    },
    seed: {
      key: 'seed',
      default: null,
      parse: parseHexSeed,
      serialize: (v) => (v === null || v === undefined ? null : hex(v >>> 0)),
    },
  },
});

const rawUrlParams = new URLSearchParams(window.location.search);
const initialUrl = urlSettings.read();
const prefs = store.loadPrefs();

const urlHasClassicAlias = rawUrlParams.get('mode') === 'classic';
let activeClassic =
  rawUrlParams.has('classic') || urlHasClassicAlias
    ? initialUrl.classic || urlHasClassicAlias
    : Boolean(prefs.classic);

let activeRadius = rawUrlParams.has('r')
  ? initialUrl.radius
  : RADII.includes(prefs.radius)
    ? prefs.radius
    : 2;

const defaultHexForMode = (classic) => !classic;

let explicitHexOverride = rawUrlParams.has('base') ? initialUrl.hexScore : null;
const resolveHexMode = () => {
  if (explicitHexOverride !== null) return explicitHexOverride;
  if (activeClassic) return false;
  return prefs.hexScore !== false;
};

const bypassWelcome = rawUrlParams.get('autostart') === '1' || rawUrlParams.has('room');

const ui = new UI({ hexMode: resolveHexMode() });
ui.initThemePicker(setTheme);
const themeSync = createThemeSync({
  gameId: '0x800',
  themes: THEME_LIST,
  legacyPrefsKey: store.PREFS_KEY,
  onApply: (themeId, meta) => {
    ui.applyTheme(themeId, meta);
  },
});

const stageEl = document.getElementById('stage');
const boardEl = document.getElementById('board');
const renderer = new Renderer(boardEl);
const pad = buildPad(document.getElementById('pad'), {
  onMove: requestMove,
  onUndo: () => undo(),
  mode: activeClassic ? 'classic' : 'hex',
});

let state = null;
let history = []; // ring buffer of previous states (states are immutable)
let animating = false;
let pending = null; // at most one buffered move
let saveTimer = 0;

const reducedMotion = () =>
  prefs.reduceMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches;

const currentMode = () => (activeClassic ? 'classic' : 'hex');

function syncUrl({ seed } = {}) {
  const baseParam = ui.hexMode === defaultHexForMode(activeClassic) ? null : ui.hexMode;
  const payload = {
    classic: activeClassic,
    radius: activeClassic ? 2 : activeRadius,
    hexScore: baseParam,
  };
  if (seed !== undefined) payload.seed = seed;
  urlSettings.write(payload);
}

/* ---------------- persistence ---------------- */

function persist(immediate = false) {
  clearTimeout(saveTimer);
  const save = () => {
    if (!state) return;
    store.saveState(state);
    store.saveBest(state.radius, state.best, state.mode || 'hex');
  };
  if (immediate) save();
  else saveTimer = setTimeout(save, 250);
}

function refresh() {
  ui.update(state);
  pad.setUndoEnabled(history.length > 0);
}

/* ---------------- lifecycle ---------------- */

function boot(radius, { mode = currentMode(), seed = null, openWelcome = false } = {}) {
  renderer.cancel();
  history = [];
  pending = null;
  animating = false;

  const resolvedMode = mode === 'classic' ? 'classic' : 'hex';
  const boardRadius = resolvedMode === 'classic' ? CLASSIC_SIZE : radius;
  const best = store.loadBest(boardRadius, resolvedMode);
  const saved = store.loadState(boardRadius, resolvedMode);
  const canResume = saved && (seed === null || saved.seed === seed);
  state = canResume
    ? saved
    : createGame({ radius: boardRadius, mode: resolvedMode, seed: seed ?? undefined, best });
  if (state.best < best) state = { ...state, best };

  pad.setMode(resolvedMode);
  ui.hideOverlay();
  renderer.render(state);
  renderer.setDecimalTiles(resolvedMode === 'classic' && !ui.hexMode);
  fit();
  refresh();
  ui.setSeed(state.seed);
  const tag = resolvedMode === 'classic' ? 'classic 4×4' : `r${boardRadius}`;
  ui.log(
    canResume
      ? `> resume ${tag} · ${state.tiles.length} tiles · seed 0x${hex(state.seed)}`
      : `> new game ${tag} · seed 0x${hex(state.seed)}`
  );

  if (openWelcome) {
    showWelcome();
  } else if (state.over) {
    showGameOver();
  } else if (state.won && !state.keptGoing) {
    showWin();
  }
}

function startNew() {
  renderer.cancel();
  animating = false;
  pending = null;
  history = [];
  const mode = state.mode || 'hex';
  state = createGame({ radius: state.radius, mode, best: state.best });
  syncUrl({ seed: null });
  ui.hideOverlay();
  renderer.render(state);
  renderer.setDecimalTiles(mode === 'classic' && !ui.hexMode);
  refresh();
  ui.setSeed(state.seed);
  ui.log(`> new game · seed 0x${hex(state.seed)}`);
  ui.announce('new game');
  persist(true);
}

function newGame() {
  if (animating) return;
  if (ui.overlayKind() === 'confirm') {
    startNew();
    return;
  }
  if (
    ui.isOverlayOpen() &&
    ui.overlayKind() !== 'over' &&
    ui.overlayKind() !== 'win' &&
    ui.overlayKind() !== 'pause'
  )
    return;
  if (state.score > 0 && !state.over) {
    ui.showOverlay({
      kind: 'confirm',
      kicker: 'new game',
      title: 'abandon this run?',
      sub: `score ${ui.fmt(state.score)} · ${ui.fmt(state.moves)} moves`,
      buttons: [
        { label: 'new game', key: 'R', primary: true, onClick: startNew },
        { label: 'cancel', key: 'Esc', onClick: () => ui.hideOverlay() },
      ],
    });
    return;
  }
  startNew();
}

function switchRadius(radius) {
  if (!RADII.includes(radius)) return;
  if (!activeClassic && radius === state.radius) {
    ui.hideOverlay();
    return;
  }
  persist(true);
  activeClassic = false;
  activeRadius = radius;
  prefs.classic = false;
  prefs.radius = radius;
  store.savePrefs(prefs);
  explicitHexOverride = null;
  ui.setHexMode(resolveHexMode());
  syncUrl({ seed: null });
  boot(radius, { mode: 'hex' });
}

function switchMode(classic, { keepWelcome = false, keepHelp = false } = {}) {
  const nextClassic = Boolean(classic);
  if (
    nextClassic === activeClassic &&
    state &&
    (state.mode || 'hex') === (nextClassic ? 'classic' : 'hex')
  ) {
    if (keepWelcome) showWelcome();
    else if (keepHelp) showHelp(true);
    return;
  }
  persist(true);
  activeClassic = nextClassic;
  prefs.classic = nextClassic;
  store.savePrefs(prefs);
  explicitHexOverride = null;
  ui.setHexMode(resolveHexMode());
  syncUrl({ seed: null });
  boot(activeClassic ? CLASSIC_SIZE : activeRadius, {
    mode: activeClassic ? 'classic' : 'hex',
    openWelcome: keepWelcome,
  });
  if (keepHelp) showHelp(true);
  ui.announce(activeClassic ? 'classic 4 by 4 mode' : 'signature hex mode');
}

function resetDefaults() {
  persist(true);
  activeClassic = false;
  activeRadius = 2;
  explicitHexOverride = null;
  prefs.classic = false;
  prefs.radius = 2;
  prefs.hexScore = true;
  store.savePrefs(prefs);
  ui.setHexMode(true);
  syncUrl({ seed: null });
  boot(2, { mode: 'hex' });
  ui.log('> settings reset to defaults');
}

/* ---------------- moves ---------------- */

function requestMove(dirName) {
  if (!state || ui.isOverlayOpen()) return;
  if (animating) {
    pending = dirName;
    return;
  }

  const mode = state.mode || 'hex';
  const d = dir(dirName, mode);
  pad.flash(dirName);
  const res = move(state, dirName);

  if (!res.moved) {
    renderer.nudge(d);
    ui.log(`> no move: ${dirName}`);
    ui.announce(`no move ${d.label}`);
    return;
  }

  history.push(state);
  if (history.length > UNDO_DEPTH) history.shift();
  state = res.state;

  logEvents(d, res);
  refresh();
  if (res.gained > 0) ui.flashGain(res.gained);

  animating = true;
  renderer.animate(state, res.events, { reduced: reducedMotion() }).then(() => {
    animating = false;
    persist();
    if (res.events.some((e) => e.type === 'win')) showWin();
    else if (state.over) showGameOver();
    if (pending) {
      const p = pending;
      pending = null;
      requestMove(p);
    }
  });
}

function logEvents(d, res) {
  const classic = isClassic(res.state);
  const fmtTile = (v) => (classic && !ui.hexMode ? String(v) : `0x${hex(v)}`);
  const merges = res.events.filter((e) => e.type === 'merge');
  for (const m of merges.slice(-3))
    ui.log(`> merged ${fmtTile(m.from)} + ${fmtTile(m.from)} = ${fmtTile(m.value)}`);
  const sp = res.events.find((e) => e.type === 'spawn');
  if (sp) ui.log(`> spawn ${fmtTile(sp.value)} @ (${sp.to.q},${sp.to.r})`);
  const mergedText = merges.length
    ? ', merged ' +
      merges
        .map((m) => `${fmtTile(m.from)} and ${fmtTile(m.from)} into ${fmtTile(m.value)}`)
        .join(', ')
    : '';
  ui.announce(`moved ${d.label}${mergedText}, score ${ui.fmt(res.state.score)}`);
}

function undo(force = false) {
  if (animating || history.length === 0) return;
  if (ui.isOverlayOpen() && !force) return;
  const prev = history.pop();
  state = {
    ...prev,
    elapsedMs: state.elapsedMs,
    undos: state.undos + 1,
    best: state.best,
    over: false,
  };
  ui.hideOverlay();
  renderer.render(state);
  renderer.setDecimalTiles(isClassic(state) && !ui.hexMode);
  refresh();
  ui.log('> undo');
  ui.announce(`undo, score ${ui.fmt(state.score)}`);
  persist();
}

/* ---------------- overlays ---------------- */

function showWelcome() {
  const classic = isClassic(state);
  const hasSavedRun = state.moves > 0 && !state.over;
  ui.showOverlay({
    kind: 'welcome',
    kicker: classic ? 'classic 2048' : 'hex 2048',
    title: classic ? 'Classic 2048' : '0x800',
    sub: classic
      ? 'Slide tiles on a 4×4 square grid and merge powers of two to build 2048.'
      : 'Slide hex tiles in six directions and merge powers of two to build 0x800.',
    body: ui.welcomeContent({
      classic,
      best: state.best,
      moves: state.moves,
      radius: activeRadius,
      onMode: (isCls) => switchMode(isCls, { keepWelcome: true }),
    }),
    buttons: [
      {
        label: hasSavedRun ? 'Resume' : 'Play',
        key: 'Enter',
        primary: true,
        onClick: () => {
          ui.hideOverlay();
          if (state.over) showGameOver();
          else if (state.won && !state.keptGoing) showWin();
        },
      },
      {
        label: 'How to Play',
        key: '?',
        onClick: () => {
          ui.hideOverlay();
          showHelp();
        },
      },
    ],
    onDismiss: () => {
      if (state.over) showGameOver();
      else if (state.won && !state.keptGoing) showWin();
    },
  });
}

function showPause() {
  if (!state || ui.isOverlayOpen()) return;
  const classic = isClassic(state);
  ui.showOverlay({
    kind: 'pause',
    kicker: 'paused',
    title: 'Paused',
    sub: classic
      ? `Classic 4×4 · score ${ui.fmt(state.score)} · ${ui.formatTime(state.elapsedMs)}`
      : `Signature Hex r${state.radius} · score ${ui.fmt(state.score)} · ${ui.formatTime(state.elapsedMs)}`,
    buttons: [
      {
        label: 'Resume',
        key: 'Esc',
        primary: true,
        onClick: () => ui.hideOverlay(),
      },
      { label: 'New Game', key: 'R', onClick: newGame },
      {
        label: 'Help & Settings',
        key: '?',
        onClick: () => {
          ui.hideOverlay();
          showHelp();
        },
      },
      {
        label: 'Main Menu',
        onClick: () => showWelcome(),
      },
    ],
  });
}

function showWin() {
  const classic = isClassic(state);
  const targetLabel = classic ? '2048' : '0x800';
  ui.log(`> ${targetLabel} REACHED`);
  ui.announce(`you built ${targetLabel}. you win.`);
  const proceed = () => {
    state = keepGoing(state);
    persist();
    ui.log(`> continuing past ${targetLabel}`);
  };
  ui.showOverlay({
    kind: 'win',
    kicker: 'you win',
    title: `${targetLabel} REACHED`,
    sub: `${classic ? 'Classic 4×4' : '2048'} · ${ui.fmt(state.moves)} moves · ${ui.formatTime(state.elapsedMs)}`,
    body: `score ${ui.fmt(state.score)}${state.undos === 0 ? ' ★' : ''}\nnext stop: ${classic ? '4096 … 32768' : '0x1000 … 0x8000'}`,
    buttons: [
      {
        label: 'keep going',
        key: 'Esc',
        primary: true,
        onClick: () => {
          ui.hideOverlay();
          proceed();
        },
      },
      { label: 'new game', key: 'R', onClick: startNew },
    ],
    onDismiss: proceed,
  });
}

function showGameOver() {
  const classic = isClassic(state);
  ui.log(classic ? '> GAME OVER — board full' : '> SEGMENTATION FAULT — board full');
  ui.announce(`game over. board full. score ${ui.fmt(state.score)}`);
  const star = state.undos === 0 ? ' ★' : '';
  const buttons = [{ label: 'new game', key: 'R', primary: true, onClick: startNew }];
  if (history.length)
    buttons.push({ label: 'undo last move', key: 'U', onClick: () => undo(true) });
  buttons.push({ label: 'change mode', onClick: () => showWelcome() });
  ui.showOverlay({
    kind: 'over',
    kicker: 'game over',
    title: classic ? 'GAME OVER' : 'SEGMENTATION FAULT',
    sub: 'board full — no legal move',
    body:
      `score ${ui.fmt(state.score)}${star}\n` +
      `best  ${ui.fmt(state.best)}\n` +
      `moves ${ui.fmt(state.moves)}\n` +
      `undos ${ui.fmt(state.undos)}\n` +
      `time  ${ui.formatTime(state.elapsedMs)}`,
    buttons,
    onDismiss: false,
  });
}

function showHelp(forceOpen = false) {
  if (!forceOpen && ui.overlayKind() === 'help') {
    ui.hideOverlay();
    return;
  }
  if (!forceOpen && ui.isOverlayOpen() && ui.overlayKind() !== 'welcome') return;
  ui.showOverlay({
    kind: 'help',
    kicker: 'manual',
    title: 'how to play',
    body: ui.helpContent({
      classic: activeClassic,
      radius: activeRadius,
      theme: themeSync.getChoice(),
      onMode: (isCls) => switchMode(isCls, { keepHelp: true }),
      onRadius: switchRadius,
      onTheme: setTheme,
      onResetDefaults: () => {
        resetDefaults();
        showHelp(true);
      },
    }),
    buttons: [{ label: 'close', key: 'Esc', primary: true, onClick: () => ui.hideOverlay() }],
  });
}

/* ---------------- theme ---------------- */

function setTheme(theme) {
  const resolved = themeSync.select(theme);
  ui.log(`> theme: ${theme === 'auto' ? `auto (${resolved})` : resolved}`);
}

/* ---------------- layout ---------------- */

function fit() {
  const r = stageEl.getBoundingClientRect();
  if (r.width > 0 && r.height > 0) renderer.fit(r.width - 8, r.height - 8);
}

if ('ResizeObserver' in window) new ResizeObserver(fit).observe(stageEl);
else window.addEventListener('resize', fit);

/* ---------------- wiring ---------------- */

attachInput(
  {
    onMove: requestMove,
    onUndo: () => undo(ui.overlayKind() === 'over'),
    onNew: newGame,
    onHelp: showHelp,
    onPause: () => {
      if (ui.overlayKind() === 'pause') ui.hideOverlay();
      else if (!ui.isOverlayOpen()) showPause();
    },
    onEscape: () => {
      if (ui.isThemePickerOpen()) ui.closeThemePicker();
      else if (ui.isOverlayOpen()) ui.dismiss();
      else showPause();
    },
    getMode: currentMode,
  },
  { swipeEl: stageEl }
);

document.getElementById('score-panel').addEventListener('click', () => {
  const nextHex = !ui.hexMode;
  ui.setHexMode(nextHex);
  explicitHexOverride = nextHex;
  if (!activeClassic) {
    prefs.hexScore = nextHex;
    store.savePrefs(prefs);
  }
  renderer.setDecimalTiles(activeClassic && !nextHex);
  syncUrl();
  refresh();
  ui.log(`> display: ${ui.hexMode ? 'HEX' : 'DEC'}`);
});
document.getElementById('btn-classic').addEventListener('click', () => {
  switchMode(!activeClassic);
});
document.getElementById('btn-new').addEventListener('click', newGame);
document.getElementById('btn-help').addEventListener('click', () => showHelp());

urlSettings.onNavigate((next) => {
  const params = new URLSearchParams(window.location.search);
  const nextClassic = next.classic || params.get('mode') === 'classic';
  if (nextClassic !== activeClassic) {
    activeClassic = nextClassic;
    prefs.classic = nextClassic;
    store.savePrefs(prefs);
    explicitHexOverride = params.has('base') ? next.hexScore : null;
    ui.setHexMode(resolveHexMode());
    boot(activeClassic ? CLASSIC_SIZE : activeRadius, { mode: currentMode(), seed: next.seed });
    return;
  }
  const desiredHex = params.has('base') ? next.hexScore : defaultHexForMode(activeClassic);
  if (desiredHex !== null && desiredHex !== ui.hexMode) {
    ui.setHexMode(desiredHex);
    renderer.setDecimalTiles(activeClassic && !desiredHex);
    refresh();
  }
  if (
    state &&
    !activeClassic &&
    (next.radius !== state.radius || (next.seed !== null && next.seed !== state.seed))
  ) {
    activeRadius = next.radius;
    prefs.radius = next.radius;
    store.savePrefs(prefs);
    boot(next.radius, { mode: 'hex', seed: next.seed });
  }
});

// elapsed time ticks only while a live game is in front of the player
setInterval(() => {
  if (!state || state.over || state.moves === 0 || document.hidden || ui.isOverlayOpen()) return;
  state.elapsedMs += 1000;
  ui.updateTime(state);
}, 1000);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) persist(true);
});
window.addEventListener('pagehide', () => persist(true));

syncUrl({ seed: initialUrl.seed });
boot(activeClassic ? CLASSIC_SIZE : activeRadius, {
  mode: currentMode(),
  seed: initialUrl.seed,
  openWelcome: !bypassWelcome,
});
