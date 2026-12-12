// storage.js — localStorage load/save. Every access is wrapped so private
// mode / disabled storage degrade to "nothing persists" instead of crashing.

import { serialize, deserialize } from './game.js';

const NS = '0x800';
export const PREFS_KEY = `${NS}:prefs`;
export const stateKey = (radius, mode = 'hex', difficulty = 'grade-10') => {
  const base = mode === 'classic' ? `${NS}:state:classic` : `${NS}:state:r${radius}`;
  return !difficulty || difficulty === 'grade-10' ? base : `${base}:${difficulty}`;
};
export const bestKey = (radius, mode = 'hex', difficulty = 'grade-10') => {
  const base = mode === 'classic' ? `${NS}:best:classic` : `${NS}:best:r${radius}`;
  return !difficulty || difficulty === 'grade-10' ? base : `${base}:${difficulty}`;
};

export const DEFAULT_PREFS = Object.freeze({
  hexScore: true,
  sound: false,
  reduceMotion: false,
  radius: 2,
  classic: false,
});

const get = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k, v) => {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch {
    return false;
  }
};
const del = (k) => {
  try {
    localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
};

export function loadState(radius, mode = 'hex', difficulty = 'grade-10') {
  const raw = get(stateKey(radius, mode, difficulty));
  if (!raw) return null;
  const s = deserialize(raw);
  if (!s) return null;
  const savedMode = s.mode || 'hex';
  if (savedMode !== mode) return null;
  return mode === 'classic' ? s : s.radius === radius ? s : null;
}

export function saveState(state) {
  return set(
    stateKey(state.radius, state.mode || 'hex', state.difficulty || 'grade-10'),
    serialize(state)
  );
}

export function clearState(radius, mode = 'hex', difficulty = 'grade-10') {
  del(stateKey(radius, mode, difficulty));
}

export function loadBest(radius, mode = 'hex', difficulty = 'grade-10') {
  const n = Number(get(bestKey(radius, mode, difficulty)));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function saveBest(radius, best, mode = 'hex', difficulty = 'grade-10') {
  if (best > loadBest(radius, mode, difficulty))
    set(bestKey(radius, mode, difficulty), String(best));
}

export function loadPrefs() {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(get(PREFS_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs) {
  const { theme: _ignored, ...rest } = prefs || {};
  return set(PREFS_KEY, JSON.stringify({ ...DEFAULT_PREFS, ...rest }));
}
