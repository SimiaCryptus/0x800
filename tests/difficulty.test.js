import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIFFICULTY_LEVELS, DEFAULT_DIFFICULTY } from '../src/difficultySync.js';
import { getDifficultyConfig } from '../src/difficultyConfig.js';
import { createGame, move, WIN_VALUE, SPAWN_TWO_CHANCE } from '../src/game.js';
import { stateKey, bestKey } from '../src/storage.js';
import { DIRS } from '../src/hex.js';
import { mulberry32 } from '../src/rng.js';

test('all 11 difficulty levels have valid, non-NaN, monotonic parameters', () => {
  assert.equal(DIFFICULTY_LEVELS.length, 11);
  const configs = DIFFICULTY_LEVELS.map((l) => getDifficultyConfig(l.id));

  for (let i = 0; i < configs.length; i++) {
    const c = configs[i];
    assert.equal(c.id, DIFFICULTY_LEVELS[i].id);
    assert.ok(
      Number.isInteger(c.winValue) && c.winValue >= 32 && (c.winValue & (c.winValue - 1)) === 0
    );
    assert.ok(Number.isInteger(c.undoDepth) && c.undoDepth >= 0);
    assert.ok(
      Number.isFinite(c.spawnHighChance) && c.spawnHighChance >= 0 && c.spawnHighChance <= 0.5
    );
    assert.ok(
      Number.isFinite(c.spawnThirdChance) && c.spawnThirdChance >= 0 && c.spawnThirdChance <= 0.25
    );
    assert.ok(c.spawnHighChance + c.spawnThirdChance < 1);
    assert.equal(typeof c.defaultHex, 'boolean');

    if (i > 0) {
      const prev = configs[i - 1];
      assert.ok(c.winValue >= prev.winValue, `winValue monotonic at ${c.id}`);
      assert.ok(c.undoDepth <= prev.undoDepth, `undoDepth monotonic at ${c.id}`);
      assert.ok(c.spawnHighChance >= prev.spawnHighChance, `spawnHighChance monotonic at ${c.id}`);
      assert.ok(
        c.spawnThirdChance >= prev.spawnThirdChance,
        `spawnThirdChance monotonic at ${c.id}`
      );
      assert.ok(Number(c.defaultHex) >= Number(prev.defaultHex), `defaultHex monotonic at ${c.id}`);
    }
  }
});

test('grade-10 (Normal) preserves the exact original 0x800 baseline', () => {
  const normal = getDifficultyConfig(DEFAULT_DIFFICULTY);
  assert.equal(normal.id, 'grade-10');
  assert.equal(normal.winValue, WIN_VALUE);
  assert.equal(normal.undoDepth, 10);
  assert.equal(normal.spawnHighChance, SPAWN_TWO_CHANCE);
  assert.equal(normal.spawnThirdChance, 0);
  assert.equal(normal.defaultHex, true);
});

test('grade-3 wins at 32 (0x20) and spawns only base tiles', () => {
  const g3 = getDifficultyConfig('grade-3');
  const s = {
    ...createGame({
      radius: 2,
      seed: 123,
      difficulty: g3.id,
      winValue: g3.winValue,
      spawnHighChance: g3.spawnHighChance,
      spawnThirdChance: g3.spawnThirdChance,
    }),
    tiles: [
      { id: 1, value: 16, q: 0, r: 0 },
      { id: 2, value: 16, q: 1, r: 0 },
    ],
    nextTileId: 3,
    spawnedTotal: 32,
  };
  const res = move(s, 'E');
  assert.equal(res.state.won, true);
  assert.equal(res.events.filter((e) => e.type === 'win').length, 1);

  // Verify 50 spawns under grade-3 only produce value 1 in hex mode
  let run = createGame({
    radius: 3,
    seed: 999,
    difficulty: g3.id,
    winValue: g3.winValue,
    spawnHighChance: g3.spawnHighChance,
    spawnThirdChance: g3.spawnThirdChance,
  });
  for (const t of run.tiles) assert.equal(t.value, 1);
  const pick = mulberry32(42);
  for (let i = 0; i < 40 && !run.over; i++) {
    const r = move(run, DIRS[Math.floor(pick() * 6)].name);
    if (!r.moved) continue;
    const sp = r.events.find((e) => e.type === 'spawn');
    assert.equal(sp.value, 1);
    run = r.state;
  }
});

test('insane requires 0x4000 to win, has zero undo, and spawns 3rd-tier tiles while conserving value', () => {
  const ins = getDifficultyConfig('insane');
  assert.equal(ins.undoDepth, 0);

  // Reaching 0x800 should NOT win on insane
  const mid = {
    ...createGame({
      radius: 2,
      seed: 1,
      difficulty: ins.id,
      winValue: ins.winValue,
      spawnHighChance: ins.spawnHighChance,
      spawnThirdChance: ins.spawnThirdChance,
    }),
    tiles: [
      { id: 1, value: 0x400, q: 0, r: 0 },
      { id: 2, value: 0x400, q: 1, r: 0 },
    ],
    nextTileId: 3,
    spawnedTotal: 0x800,
  };
  const midRes = move(mid, 'E');
  assert.equal(midRes.state.won, false);

  // Reaching 0x4000 wins
  const end = {
    ...mid,
    tiles: [
      { id: 1, value: 0x2000, q: 0, r: 0 },
      { id: 2, value: 0x2000, q: 1, r: 0 },
    ],
    spawnedTotal: 0x4000,
  };
  const endRes = move(end, 'E');
  assert.equal(endRes.state.won, true);

  // Spawn distribution produces 1, 2, and 4 in hex mode while conserving value
  let run = createGame({
    radius: 3,
    seed: 777,
    difficulty: ins.id,
    winValue: ins.winValue,
    spawnHighChance: ins.spawnHighChance,
    spawnThirdChance: ins.spawnThirdChance,
  });
  const seen = new Set(run.tiles.map((t) => t.value));
  const pick = mulberry32(1337);
  for (let i = 0; i < 120 && !run.over; i++) {
    const r = move(run, DIRS[Math.floor(pick() * 6)].name);
    if (!r.moved) continue;
    const sp = r.events.find((e) => e.type === 'spawn');
    seen.add(sp.value);
    run = r.state;
    const total = run.tiles.reduce((a, t) => a + t.value, 0);
    assert.equal(total, run.spawnedTotal);
  }
  assert.ok(seen.has(1) && seen.has(2) && seen.has(4), `expected 1,2,4 spawns, saw ${[...seen]}`);
});

test('storage keys preserve grade-10 backward compatibility and isolate other tiers', () => {
  assert.equal(stateKey(2, 'hex', 'grade-10'), '0x800:state:r2');
  assert.equal(bestKey(2, 'hex', 'grade-10'), '0x800:best:r2');
  assert.equal(stateKey(4, 'classic', 'grade-10'), '0x800:state:classic');
  assert.equal(stateKey(2, 'hex', 'grade-4'), '0x800:state:r2:grade-4');
  assert.equal(bestKey(2, 'hex', 'insane'), '0x800:best:r2:insane');
});
