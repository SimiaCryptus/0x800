// main.js — wiring: load state → render → input loop. The only module that
// knows about all the others.

import { createGame, move, keepGoing, hex } from './game.js';
import { dir } from './hex.js';
import { Renderer } from './render.js';
import { attachInput, buildPad } from './input.js';
import * as store from './storage.js';
import { themes as THEME_LIST } from './themes.js';
import { createThemeSync } from './themeSync.js';
import { UI, RADII } from './ui.js';
import { createUrlSettings } from './urlSettings.js';

const UNDO_DEPTH = 10;

const parseHexSeed = (raw) => {
  const cleaned = String(raw || '').trim().replace(/^0x/i, '');
  if (!/^[0-9a-f]{1,8}$/i.test(cleaned)) return null;
  return Number.parseInt(cleaned, 16) >>> 0;
};

const urlSettings = createUrlSettings({
  schema: {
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
      default: true,
      parse: (raw) => {
        const v = String(raw || '').toLowerCase();
        if (v === 'dec' || v === '10') return false;
        return true;
      },
      serialize: (v) => (v ? 'hex' : 'dec'),
    },
    seed: {
      key: 'seed',
      default: null,
      parse: parseHexSeed,
      serialize: (v) => (v == null ? null : hex(v >>> 0)),
    },
  },
});

const rawUrlParams = new URLSearchParams(window.location.search);
const initialUrl = urlSettings.read();
const prefs = store.loadPrefs();
const initialHexMode = rawUrlParams.has('base')
  ? initialUrl.hexScore
  : prefs.hexScore !== false;
const initialRadius = rawUrlParams.has('r')
  ? initialUrl.radius
  : RADII.includes(prefs.radius)
    ? prefs.radius
    : 2;

const ui = new UI({ hexMode: initialHexMode });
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
const pad = buildPad(document.getElementById('pad'), { onMove: requestMove, onUndo: () => undo() });

let state = null;
let history = []; // ring buffer of previous states (states are immutable)
let animating = false;
let pending = null; // at most one buffered move
let saveTimer = 0;

const reducedMotion = () =>
  prefs.reduceMotion === true || matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- persistence ---------------- */

function persist(immediate = false) {
  clearTimeout(saveTimer);
  const save = () => {
    if (!state) return;
    store.saveState(state);
    store.saveBest(state.radius, state.best);
  };
  if (immediate) save();
  else saveTimer = setTimeout(save, 250);
}

function refresh() {
  ui.update(state);
  pad.setUndoEnabled(history.length > 0);
}

/* ---------------- lifecycle ---------------- */

function boot(radius, { seed = null } = {}) {
  renderer.cancel();
  history = [];
  pending = null;
  animating = false;

  const best = store.loadBest(radius);
  const saved = store.loadState(radius);
  const canResume = saved && (seed === null || saved.seed === seed);
  state = canResume ? saved : createGame({ radius, seed: seed ?? undefined, best });
  if (state.best < best) state = { ...state, best };

  ui.hideOverlay();
  renderer.render(state);
  fit();
  refresh();
  ui.setSeed(state.seed);
  ui.log(
    canResume
      ? `> resume r${radius} · ${state.tiles.length} tiles · seed 0x${hex(state.seed)}`
      : `> new game r${radius} · seed 0x${hex(state.seed)}`
  );

  if (state.over) showGameOver();
  else if (state.won && !state.keptGoing) showWin();
}

function startNew() {
  renderer.cancel();
  animating = false;
  pending = null;
  history = [];
  state = createGame({ radius: state.radius, best: state.best });
  urlSettings.write({ radius: state.radius, hexScore: ui.hexMode, seed: null });
  ui.hideOverlay();
  renderer.render(state);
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
  if (ui.isOverlayOpen() && ui.overlayKind() !== 'over' && ui.overlayKind() !== 'win') return;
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
  if (radius === state.radius) {
    ui.hideOverlay();
    return;
  }
  persist(true);
  prefs.radius = radius;
  store.savePrefs(prefs);
  urlSettings.write({ radius, hexScore: ui.hexMode, seed: null });
  boot(radius);
}

/* ---------------- moves ---------------- */

function requestMove(dirName) {
  if (!state || ui.isOverlayOpen()) return;
  if (animating) {
    pending = dirName;
    return;
  }

  const d = dir(dirName);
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
  const merges = res.events.filter((e) => e.type === 'merge');
  for (const m of merges.slice(-3))
    ui.log(`> merged 0x${hex(m.from)} + 0x${hex(m.from)} = 0x${hex(m.value)}`);
  const sp = res.events.find((e) => e.type === 'spawn');
  if (sp) ui.log(`> spawn 0x${hex(sp.value)} @ (${sp.to.q},${sp.to.r})`);
  const mergedText = merges.length
    ? ', merged ' +
      merges.map((m) => `${hex(m.from)} and ${hex(m.from)} into ${hex(m.value)}`).join(', ')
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
  refresh();
  ui.log('> undo');
  ui.announce(`undo, score ${ui.fmt(state.score)}`);
  persist();
}

/* ---------------- overlays ---------------- */

function showWin() {
  ui.log('> 0x800 REACHED');
  ui.announce('you built 0x800. 2048. you win.');
  const proceed = () => {
    state = keepGoing(state);
    persist();
    ui.log('> continuing past 0x800');
  };
  ui.showOverlay({
    kind: 'win',
    kicker: 'you win',
    title: '0x800 REACHED',
    sub: `2048 · ${ui.fmt(state.moves)} moves · ${ui.formatTime(state.elapsedMs)}`,
    body: `score ${ui.fmt(state.score)}${state.undos === 0 ? ' ★' : ''}\nnext stop: 0x1000 … 0x8000`,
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
  ui.log('> SEGMENTATION FAULT — board full');
  ui.announce(`game over. board full. score ${ui.fmt(state.score)}`);
  const star = state.undos === 0 ? ' ★' : '';
  const buttons = [{ label: 'new game', key: 'R', primary: true, onClick: startNew }];
  if (history.length)
    buttons.push({ label: 'undo last move', key: 'U', onClick: () => undo(true) });
  ui.showOverlay({
    kind: 'over',
    kicker: 'game over',
    title: 'SEGMENTATION FAULT',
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

function showHelp() {
  if (ui.overlayKind() === 'help') {
    ui.hideOverlay();
    return;
  }
  if (ui.isOverlayOpen()) return;
  ui.showOverlay({
    kind: 'help',
    kicker: 'manual',
    title: 'how to play',
    body: ui.helpContent({
      radius: state.radius,
      theme: themeSync.getChoice(),
      onRadius: switchRadius,
      onTheme: setTheme,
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
    onEscape: () => {
      if (ui.isThemePickerOpen()) ui.closeThemePicker();
      else ui.dismiss();
    },
  },
  { swipeEl: stageEl }
);

document.getElementById('score-panel').addEventListener('click', () => {
  ui.setHexMode(!ui.hexMode);
  prefs.hexScore = ui.hexMode;
  store.savePrefs(prefs);
  urlSettings.write({ hexScore: ui.hexMode });
  refresh();
  ui.log(`> display: ${ui.hexMode ? 'HEX' : 'DEC'}`);
});
document.getElementById('btn-new').addEventListener('click', newGame);
document.getElementById('btn-help').addEventListener('click', showHelp);

urlSettings.onNavigate((next) => {
  if (next.hexScore !== ui.hexMode) {
    ui.setHexMode(next.hexScore);
    prefs.hexScore = ui.hexMode;
    store.savePrefs(prefs);
    refresh();
  }
  if (state && (next.radius !== state.radius || (next.seed !== null && next.seed !== state.seed))) {
    prefs.radius = next.radius;
    store.savePrefs(prefs);
    boot(next.radius, { seed: next.seed });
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

urlSettings.write({
  radius: initialRadius,
  hexScore: initialHexMode,
  seed: initialUrl.seed,
});
boot(initialRadius, { seed: initialUrl.seed });
