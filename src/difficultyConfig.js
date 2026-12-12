// difficultyConfig.js — 11-level pedagogical & mechanical calibration for 0x800.
//
// Anchor: `grade-10` (Normal) preserves the exact original 0x800 baseline:
//   - winValue: 0x800 (2048)
//   - spawnHighChance: 0.10 (10% chance of 2 in hex / 4 in classic)
//   - spawnThirdChance: 0.00 (never spawns 3rd-tier tile)
//   - undoDepth: 10
//   - defaultHex: true (hexadecimal notation in Signature Hex mode)
//
// Grades 3–5 default to decimal display so elementary players focus on powers
// of 2 (1→2→4→8→16→32→64→128) with generous undo and clean base-tile spawns.
// Grades 6–9 introduce hexadecimal notation and ramp toward 0x800.
// Challenge tiers (hard, very-hard, insane) raise the target tile up to 0x4000,
// increase higher-tile spawn clutter, and tighten undo down to zero on Insane.

import { describeDifficulty, normalizeDifficulty } from './difficultySync.js';

const TIERS = Object.freeze({
  'grade-3': Object.freeze({
    winValue: 0x20, // 32
    undoDepth: 30,
    spawnHighChance: 0.0,
    spawnThirdChance: 0.0,
    defaultHex: false,
  }),
  'grade-4': Object.freeze({
    winValue: 0x40, // 64
    undoDepth: 25,
    spawnHighChance: 0.02,
    spawnThirdChance: 0.0,
    defaultHex: false,
  }),
  'grade-5': Object.freeze({
    winValue: 0x80, // 128
    undoDepth: 20,
    spawnHighChance: 0.04,
    spawnThirdChance: 0.0,
    defaultHex: false,
  }),
  'grade-6': Object.freeze({
    winValue: 0x100, // 256
    undoDepth: 18,
    spawnHighChance: 0.05,
    spawnThirdChance: 0.0,
    defaultHex: true,
  }),
  'grade-7': Object.freeze({
    winValue: 0x200, // 512
    undoDepth: 15,
    spawnHighChance: 0.06,
    spawnThirdChance: 0.0,
    defaultHex: true,
  }),
  'grade-8': Object.freeze({
    winValue: 0x400, // 1024
    undoDepth: 14,
    spawnHighChance: 0.08,
    spawnThirdChance: 0.0,
    defaultHex: true,
  }),
  'grade-9': Object.freeze({
    winValue: 0x400, // 1024
    undoDepth: 12,
    spawnHighChance: 0.09,
    spawnThirdChance: 0.0,
    defaultHex: true,
  }),
  'grade-10': Object.freeze({
    winValue: 0x800, // 2048 (Normal baseline)
    undoDepth: 10,
    spawnHighChance: 0.1,
    spawnThirdChance: 0.0,
    defaultHex: true,
  }),
  hard: Object.freeze({
    winValue: 0x1000, // 4096
    undoDepth: 5,
    spawnHighChance: 0.2,
    spawnThirdChance: 0.0,
    defaultHex: true,
  }),
  'very-hard': Object.freeze({
    winValue: 0x2000, // 8192
    undoDepth: 2,
    spawnHighChance: 0.25,
    spawnThirdChance: 0.05,
    defaultHex: true,
  }),
  insane: Object.freeze({
    winValue: 0x4000, // 16384
    undoDepth: 0,
    spawnHighChance: 0.3,
    spawnThirdChance: 0.12,
    defaultHex: true,
  }),
});

/**
 * Return the full calibrated difficulty configuration for any canonical ID,
 * alias, rank number, or difficulty descriptor object.
 */
export function getDifficultyConfig(levelOrId) {
  const id = normalizeDifficulty(levelOrId);
  const info = describeDifficulty(id);
  const tier = TIERS[id] || TIERS['grade-10'];
  return Object.freeze({
    ...info,
    ...tier,
  });
}
