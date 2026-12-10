// input.js — keyboard, pointer swipe and on-screen pad → direction names.
// Keys use `event.code` so the physical WEADZC hexagon survives any layout.

import { DIRS, SQUARE_DIRS } from './hex.js';

const KEYS = {
  KeyD: 'E',
  KeyE: 'NE',
  KeyW: 'NW',
  KeyA: 'W',
  KeyZ: 'SW',
  KeyC: 'SE',
  Numpad6: 'E',
  Numpad9: 'NE',
  Numpad7: 'NW',
  Numpad4: 'W',
  Numpad1: 'SW',
  Numpad3: 'SE',
};

const CLASSIC_KEYS = {
  KeyD: 'E',
  KeyS: 'S',
  KeyA: 'W',
  KeyW: 'N',
  ArrowRight: 'E',
  ArrowDown: 'S',
  ArrowLeft: 'W',
  ArrowUp: 'N',
  Numpad6: 'E',
  Numpad2: 'S',
  Numpad4: 'W',
  Numpad8: 'N',
};

export const SWIPE_MIN = 24;

/** Direction name for a keydown event, or null. */
export function directionForKey(e, mode = 'hex') {
  if (mode === 'classic') return CLASSIC_KEYS[e.code] || null;
  if (KEYS[e.code]) return KEYS[e.code];
  switch (e.code) {
    case 'ArrowLeft':
      return 'W';
    case 'ArrowRight':
      return 'E';
    case 'ArrowUp':
      return e.shiftKey ? 'NE' : 'NW';
    case 'ArrowDown':
      return e.shiftKey ? 'SW' : 'SE';
    default:
      return null;
  }
}

/** Snap a screen-space vector (y down) to the nearest move direction. */
export function snapDirection(dx, dy, mode = 'hex') {
  const dirs = mode === 'classic' ? SQUARE_DIRS : DIRS;
  const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  let best = dirs[0];
  let bestDiff = Infinity;
  for (const d of dirs) {
    let diff = Math.abs(angle - d.angle);
    diff = Math.min(diff, 360 - diff);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = d;
    }
  }
  return best;
}

export function attachInput(
  { onMove, onUndo, onNew, onHelp, onPause, onEscape, getMode },
  { swipeEl }
) {
  const activeMode = () => (getMode ? getMode() : 'hex');

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    const t = e.target;
    if (
      t &&
      (t.tagName === 'INPUT' ||
        t.tagName === 'TEXTAREA' ||
        t.tagName === 'SELECT' ||
        t.isContentEditable)
    ) {
      return;
    }

    if (e.code === 'Escape') {
      e.preventDefault();
      onEscape?.();
      return;
    }
    if (e.altKey) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        onUndo?.();
      }
      return;
    }

    const d = directionForKey(e, activeMode());
    if (d) {
      e.preventDefault();
      onMove(d);
      return;
    }

    if (e.code === 'KeyU') onUndo?.();
    else if (e.code === 'KeyR') onNew?.();
    else if (e.code === 'KeyP') onPause?.();
    else if (e.key === '?' || e.code === 'F1') {
      e.preventDefault();
      onHelp?.();
    }
  });

  // pointer swipe
  let start = null;
  swipeEl.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.overlay, button, a')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    start = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try {
      swipeEl.setPointerCapture(e.pointerId);
    } catch {
      /* not all browsers */
    }
  });
  swipeEl.addEventListener('pointerup', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.hypot(dx, dy) < SWIPE_MIN) return;
    onMove(snapDirection(dx, dy, activeMode()).name);
  });
  swipeEl.addEventListener('pointercancel', () => {
    start = null;
  });
  swipeEl.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('.overlay')) e.preventDefault();
  });
}

/** Build the directional move pad with undo in the middle (6-way hex or 4-way classic). */
export function buildPad(padEl, { onMove, onUndo, mode = 'hex' }) {
  const buttons = new Map();
  let undoBtn = null;
  let undoEnabled = false;
  let currentMode = null;
  const shortKey = (d) => d.key.replace('Key', '');

  function renderPad(nextMode) {
    const resolved = nextMode === 'classic' ? 'classic' : 'hex';
    if (resolved === currentMode) return;
    currentMode = resolved;
    padEl.dataset.mode = resolved;
    padEl.replaceChildren();
    buttons.clear();

    const dirs = resolved === 'classic' ? SQUARE_DIRS : DIRS;
    for (const d of dirs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dir';
      b.dataset.dir = d.name;
      b.setAttribute('aria-label', `move ${d.label}`);
      b.title = `${d.label} (${shortKey(d)})`;
      const a = (d.angle * Math.PI) / 180;
      b.style.setProperty('--ax', Math.cos(a).toFixed(4));
      b.style.setProperty('--ay', Math.sin(a).toFixed(4));
      b.innerHTML = `<span class="glyph" aria-hidden="true">${d.glyph}</span><span class="key" aria-hidden="true">${shortKey(d)}</span>`;
      b.addEventListener('click', () => onMove(d.name));
      padEl.append(b);
      buttons.set(d.name, b);
    }

    undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'undo';
    undoBtn.setAttribute('aria-label', 'undo last move');
    undoBtn.title = 'undo (U)';
    undoBtn.innerHTML =
      '<span class="glyph" aria-hidden="true">↶</span><span class="key" aria-hidden="true">U</span>';
    undoBtn.disabled = !undoEnabled;
    undoBtn.addEventListener('click', () => onUndo());
    padEl.append(undoBtn);
  }

  renderPad(mode);

  return {
    el: padEl,
    buttons,
    setMode: renderPad,
    flash(name) {
      const b = buttons.get(name);
      if (!b) return;
      b.classList.remove('pressed');
      void b.offsetWidth;
      b.classList.add('pressed');
      setTimeout(() => b.classList.remove('pressed'), 140);
    },
    setUndoEnabled(on) {
      undoEnabled = Boolean(on);
      if (undoBtn) undoBtn.disabled = !undoEnabled;
    },
  };
}
