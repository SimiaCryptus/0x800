// main.js — wiring: load state → render → input loop. The only module that
// knows about all the others.

import { createGame, move, keepGoing, hex, isClassic, WIN_VALUE } from './game.js';
import { dir, CLASSIC_SIZE } from './hex.js';
import { Renderer } from './render.js';
import { attachInput, buildPad } from './input.js';
import * as store from './storage.js';
import { themes as THEME_LIST } from './themes.js';
import { createThemeSync } from './themeSync.js';
import { createDifficultySync, DEFAULT_DIFFICULTY, normalizeDifficulty } from './difficultySync.js';
import { getDifficultyConfig } from './difficultyConfig.js';
import { UI, RADII } from './ui.js';
import { createUrlSettings } from './urlSettings.js';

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
    difficulty: {
      key: 'difficulty',
      default: DEFAULT_DIFFICULTY,
      parse: (raw) => normalizeDifficulty(raw),
      serialize: (v) => (v === DEFAULT_DIFFICULTY ? null : v),
    },
  },
});

const rawUrlParams = new URLSearchParams(window.location.search);
const initialUrl = urlSettings.read();
const prefs = store.loadPrefs();

let currentDiffInfo = null;
let currentDiff = getDifficultyConfig(DEFAULT_DIFFICULTY);
let booted = false;

const difficultySync = createDifficultySync({
  onApply(info, { source }) {
    currentDiffInfo = info;
    currentDiff = getDifficultyConfig(info.id);
    if (!booted) return;
    handleDifficultyChange(info, source);
  },
});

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

const defaultHexForMode = (classic) => (classic ? false : currentDiff.defaultHex);

let explicitHexOverride = rawUrlParams.has('base') ? initialUrl.hexScore : null;
const resolveHexMode = () => {
  if (explicitHexOverride !== null) return explicitHexOverride;
  if (activeClassic) return false;
  if (!currentDiff.defaultHex) return false;
  return prefs.hexScore !== false;
};

const shouldUseDecimalTiles = (mode = currentMode()) =>
  (mode === 'classic' || !currentDiff.defaultHex) && !ui.hexMode;

const bypassWelcome = rawUrlParams.get('autostart') === '1' || rawUrlParams.has('room');

const ui = new UI({ hexMode: resolveHexMode() });
ui.initThemePicker(setTheme);
ui.initDifficultyPicker(
  (selectEl) => difficultySync.populateSelect(selectEl),
  (nextId) => difficultySync.set(nextId)
);
ui.setDifficulty(currentDiffInfo);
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
    difficulty: difficultySync.get(),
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
    store.saveBest(state.radius, state.best, state.mode || 'hex', state.difficulty || 'grade-10');
  };
  if (immediate) save();
  else saveTimer = setTimeout(save, 250);
}

function refresh() {
  ui.update(state, currentDiff);
  pad.setUndoEnabled(currentDiff.undoDepth > 0 && history.length > 0);
}

function handleDifficultyChange(info, source) {
  ui.setDifficulty(info);
  if (state) persist(true);
  ui.setHexMode(resolveHexMode());
  syncUrl({ seed: null });
  const wasWelcome = ui.overlayKind() === 'welcome';
  const wasHelp = ui.overlayKind() === 'help';
  boot(activeClassic ? CLASSIC_SIZE : activeRadius, {
    mode: currentMode(),
    openWelcome: wasWelcome,
  });
  if (wasHelp) showHelp(true);
  const targetLabel =
    activeClassic || !ui.hexMode ? String(currentDiff.winValue) : `0x${hex(currentDiff.winValue)}`;
  ui.log(`> difficulty: ${info.label} · target ${targetLabel}`);
  if (source !== 'storage') {
    ui.announce(`difficulty ${info.label}`);
  }
}

/* ---------------- lifecycle ---------------- */

function boot(radius, { mode = currentMode(), seed = null, openWelcome = false } = {}) {
  renderer.cancel();
  history = [];
  pending = null;
  animating = false;

  const resolvedMode = mode === 'classic' ? 'classic' : 'hex';
  const boardRadius = resolvedMode === 'classic' ? CLASSIC_SIZE : radius;
  const diffId = currentDiff.id;
  const best = store.loadBest(boardRadius, resolvedMode, diffId);
  const saved = store.loadState(boardRadius, resolvedMode, diffId);
  const canResume = saved && (seed === null || saved.seed === seed);
  state = canResume
    ? saved
    : createGame({
        radius: boardRadius,
        mode: resolvedMode,
        seed: seed ?? undefined,
        best,
        difficulty: diffId,
        winValue: currentDiff.winValue,
        spawnHighChance: currentDiff.spawnHighChance,
        spawnThirdChance: currentDiff.spawnThirdChance,
      });
  if (state.best < best) state = { ...state, best };

  pad.setMode(resolvedMode);
  ui.hideOverlay();
  renderer.render(state);
  renderer.setDecimalTiles(shouldUseDecimalTiles(resolvedMode));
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
  state = createGame({
    radius: state.radius,
    mode,
    best: state.best,
    difficulty: currentDiff.id,
    winValue: currentDiff.winValue,
    spawnHighChance: currentDiff.spawnHighChance,
    spawnThirdChance: currentDiff.spawnThirdChance,
  });
  syncUrl({ seed: null });
  ui.hideOverlay();
  renderer.render(state);
  renderer.setDecimalTiles(shouldUseDecimalTiles(mode));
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
  if (difficultySync.get() !== DEFAULT_DIFFICULTY) {
    difficultySync.set(DEFAULT_DIFFICULTY);
  } else {
    ui.setHexMode(true);
    syncUrl({ seed: null });
    boot(2, { mode: 'hex' });
  }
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

  if (currentDiff.undoDepth > 0) {
    history.push(state);
    if (history.length > currentDiff.undoDepth) history.shift();
  } else {
    history = [];
  }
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
  const useDec = shouldUseDecimalTiles(res.state.mode || 'hex');
  const fmtTile = (v) => (useDec ? String(v) : `0x${hex(v)}`);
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
  if (animating || currentDiff.undoDepth === 0 || history.length === 0) return;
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
  renderer.setDecimalTiles(shouldUseDecimalTiles(state.mode || 'hex'));
  refresh();
  ui.log('> undo');
  ui.announce(`undo, score ${ui.fmt(state.score)}`);
  persist();
}

/* ---------------- overlays ---------------- */

function showWelcome() {
  const classic = isClassic(state);
  const hasSavedRun = state.moves > 0 && !state.over;
  const winVal = state.winValue ?? currentDiff.winValue ?? WIN_VALUE;
  const targetLabel = classic || !ui.hexMode ? String(winVal) : `0x${hex(winVal)}`;
  ui.showOverlay({
    kind: 'welcome',
    kicker: classic ? 'classic 2048' : 'hex 2048',
    title: classic ? 'Classic 2048' : '0x800',
    sub: classic
      ? `Slide tiles on a 4×4 square grid and merge powers of two to build ${targetLabel}.`
      : `Slide hex tiles in six directions and merge powers of two to build ${targetLabel}.`,
    body: ui.welcomeContent({
      classic,
      best: state.best,
      moves: state.moves,
      radius: activeRadius,
      diffCfg: currentDiff,
      onMode: (isCls) => switchMode(isCls, { keepWelcome: true }),
      onDifficulty: (nextId) => difficultySync.set(nextId),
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
  const winVal = state.winValue ?? WIN_VALUE;
  const useDec = classic || !ui.hexMode;
  const fmtTarget = (v) => (useDec ? String(v) : `0x${hex(v)}`);
  const targetLabel = fmtTarget(winVal);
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
    sub: `${classic ? 'Classic 4×4' : String(winVal)} · ${ui.fmt(state.moves)} moves · ${ui.formatTime(state.elapsedMs)}`,
    body: `score ${ui.fmt(state.score)}${state.undos === 0 ? ' ★' : ''}\nnext stop: ${fmtTarget(winVal * 2)} … ${fmtTarget(winVal * 16)}`,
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
  if (currentDiff.undoDepth > 0 && history.length)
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
      diffCfg: currentDiff,
      onMode: (isCls) => switchMode(isCls, { keepHelp: true }),
      onRadius: switchRadius,
      onTheme: setTheme,
      onDifficulty: (nextId) => difficultySync.set(nextId),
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
  renderer.setDecimalTiles(shouldUseDecimalTiles());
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
  if (next.difficulty !== difficultySync.get()) {
    difficultySync.set(next.difficulty);
    return;
  }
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
    renderer.setDecimalTiles(shouldUseDecimalTiles());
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
booted = true;
boot(activeClassic ? CLASSIC_SIZE : activeRadius, {
  mode: currentMode(),
  seed: initialUrl.seed,
  openWelcome: !bypassWelcome,
});

// Standardized read-only playtest observation adapter (visible state only; no cheating)
window.__cognotikPlaytest = Object.freeze({
  version: 1,
  gameId: '0x800',
  getConfig() {
    const diffId = currentDiff.id;
    const params = new URLSearchParams();
    if (diffId && diffId !== DEFAULT_DIFFICULTY) params.set('difficulty', diffId);
    if (activeClassic) params.set('classic', '1');
    else if (activeRadius !== 2) params.set('r', String(activeRadius));
    if (state?.seed !== undefined) params.set('seed', hex(state.seed >>> 0));
    const qs = params.toString();
    return {
      difficultyId: diffId,
      levelOrMode: activeClassic ? 'classic-4x4' : `hex-r${state?.radius ?? activeRadius}`,
      seed: state ? `0x${hex(state.seed >>> 0)}` : undefined,
      params: {
        winValue: currentDiff.winValue,
        undoDepth: currentDiff.undoDepth,
        spawnHighChance: currentDiff.spawnHighChance,
        spawnThirdChance: currentDiff.spawnThirdChance,
      },
      shareUrl: qs ? `../../index.html?${qs}` : '../../index.html',
    };
  },
  getPhase() {
    if (state?.won && !state?.keptGoing) return 'won';
    if (state?.over) return 'lost';
    const kind = ui.overlayKind();
    if (kind === 'welcome') return 'title';
    if (kind === 'pause') return 'paused';
    return 'playing';
  },
  getMetrics() {
    const tiles = state?.tiles ?? [];
    const maxTile = tiles.reduce((m, t) => Math.max(m, t.value), 0);
    const winVal = state?.winValue ?? currentDiff.winValue ?? WIN_VALUE;
    const progress =
      maxTile > 0 && winVal > 1 ? Math.min(1, Math.log2(maxTile) / Math.log2(winVal)) : 0;
    return {
      score: state?.score ?? 0,
      elapsedMs: state?.elapsedMs ?? 0,
      moves: state?.moves ?? 0,
      progress: Math.max(0, Math.min(1, progress)),
      mistakes: state?.undos ?? 0,
      custom: {
        maxTile,
        tileCount: tiles.length,
        winValue: winVal,
      },
    };
  },
  getVisibleState() {
    return {
      mode: state?.mode ?? currentMode(),
      radius: state?.radius ?? activeRadius,
      winValue: state?.winValue ?? currentDiff.winValue ?? WIN_VALUE,
      animating: Boolean(animating),
      tiles: (state?.tiles ?? []).map((t) => ({ value: t.value, q: t.q, r: t.r })),
    };
  },
});
