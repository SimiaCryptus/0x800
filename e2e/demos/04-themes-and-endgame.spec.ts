import { test, expect } from "@playwright/test";
import {
  defineEpisode,
  demoClick,
  loadSavedBoard,
  playKeyMove,
  selectTheme,
  showIntroSplash,
  showOutroSplash,
  type SavedGameState,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Every tile tier in zero x eight hundred has its own perceptual color step solved with ThemeCAD, so you can read a crowded late-game board at a glance.",
  themes:
    "Open the theme picker to switch between eleven contrast-verified palettes — from warm paper light mode, to neon Synthwave, to pure high-contrast Hardcore Mode.",
  victoryMerge:
    "Now watch the final merge: sliding east combines two four-hundred tiles into a shimmering gold zero x eight hundred — two thousand forty-eight! Click keep going to push past victory toward one thousand and beyond.",
  gameOver:
    "When the board fills with no legal merges remaining, zero x eight hundred calls a Segmentation Fault with full run stats — and even lets you undo your last move to try another line.",
  closing:
    "Zero installs, zero dependencies, and full offline support. Jump into zero x eight hundred and see how high you can climb.",
} as const;

/**
 * Rich late-game radius-2 board showing all tile tiers from 0x1 up to two
 * adjacent 0x400 tiles ready to merge into 0x800 on a single East slide.
 */
const NEAR_VICTORY_BOARD: SavedGameState = {
  version: 1,
  radius: 2,
  seed: 0x800,
  rngCalls: 120,
  tiles: [
    { id: 1, value: 0x400, q: 2, r: 0 },
    { id: 2, value: 0x400, q: 1, r: 0 },
    { id: 3, value: 0x200, q: 1, r: -1 },
    { id: 4, value: 0x100, q: 2, r: -1 },
    { id: 5, value: 0x80, q: 0, r: -1 },
    { id: 6, value: 0x40, q: 1, r: -2 },
    { id: 7, value: 0x20, q: 0, r: 1 },
    { id: 8, value: 0x10, q: -1, r: 1 },
    { id: 9, value: 0x8, q: -1, r: 0 },
    { id: 10, value: 0x4, q: 0, r: 0 },
    { id: 11, value: 0x2, q: -1, r: -1 },
    { id: 12, value: 0x1, q: -2, r: 1 },
  ],
  nextTileId: 13,
  score: 0x1c40,
  best: 0x1c40,
  moves: 0x9c,
  undos: 0,
  startedAt: Date.now() - 245_000,
  elapsedMs: 245_000,
  won: false,
  keptGoing: false,
  over: false,
  spawnedTotal: 140,
};

/**
 * Radius-1 board (7 cells) one West move away from deterministic game over:
 * (1,-1) slides to (0,-1), leaving (1,-1) as the sole empty cell whose
 * neighbors (8, 32, 64) never match a spawned 1 or 2.
 */
const NEAR_GAMEOVER_BOARD: SavedGameState = {
  version: 1,
  radius: 1,
  seed: 0xdead,
  rngCalls: 25,
  tiles: [
    { id: 1, value: 0x8, q: 1, r: -1 },
    { id: 2, value: 0x10, q: -1, r: 0 },
    { id: 3, value: 0x20, q: 0, r: 0 },
    { id: 4, value: 0x40, q: 1, r: 0 },
    { id: 5, value: 0x80, q: -1, r: 1 },
    { id: 6, value: 0x100, q: 0, r: 1 },
  ],
  nextTileId: 7,
  score: 0x2f0,
  best: 0x2f0,
  moves: 0x24,
  undos: 0,
  startedAt: Date.now() - 62_000,
  elapsedMs: 62_000,
  won: false,
  keptGoing: false,
  over: false,
  spawnedTotal: 32,
};

defineEpisode(
  test,
  {
    slug: "04-themes-and-endgame",
    title: "Episode 4 — ThemeCAD Palettes & The 0x800 Endgame",
    testTitle: "Episode 4: ThemeCAD theme switching, 0x800 victory merge & game-over stats",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 4",
      title: "ThemeCAD Palettes & Endgame",
      subtitle: "Perceptual OKLab themes, the golden 0x800 merge, and Segmentation Fault recovery.",
      commands: ["Theme Picker", "0x400 + 0x400 = 0x800", "Keep Going"],
    });

    await loadSavedBoard(page, appUrl, NEAR_VICTORY_BOARD, { theme: "mainMenu" });

    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "rich-board-mainmenu",
      "Late-game board in Main Menu theme showcasing contrast-verified tile tiers from 0x1 to 0x400.",
    );

    await narrator.speakDuring(page, NARRATION.themes, async () => {
      await selectTheme(page, "newGame", paced);
      if (paced) await page.waitForTimeout(600);
      await demo.capture(
        page,
        "theme-newgame",
        "New Game light paper theme preserving legibility across every hex power.",
      );

      await selectTheme(page, "synthwave", paced);
      if (paced) await page.waitForTimeout(600);
      await demo.capture(
        page,
        "theme-synthwave",
        "Synthwave dark neon palette with luminous OKLCH accents.",
      );

      await selectTheme(page, "hardcoreMode", paced);
      if (paced) await page.waitForTimeout(500);
    });

    // Switch to Hydro Zone for the golden 0x800 victory moment
    await selectTheme(page, "hydroZone", paced);

    await narrator.speakDuring(page, NARRATION.victoryMerge, async () => {
      await playKeyMove(page, "E", paced);
      await expect(page.locator("#overlay")).toBeVisible();
      await expect(page.locator("#ov-title")).toContainText("0x800 REACHED");
      await expect(page.locator("#ov-body")).toContainText("★");
      await page.waitForTimeout(paced ? 800 : 280);
    });

    await demo.capture(
      page,
      "victory-0x800",
      "Merging 0x400 + 0x400 triggers the golden 0x800 REACHED victory overlay with purity star.",
    );

    // Click 'keep going' to demonstrate endless mode
    await demoClick(
      page,
      page.locator('#ov-actions button:has-text("keep going")'),
      paced,
      paced ? 300 : 50,
    );
    await expect(page.locator("#overlay")).toBeHidden();
    await expect(page.locator('#board .tile[data-label="800"]')).toBeVisible();

    await narrator.speakDuring(page, NARRATION.gameOver, async () => {
      await loadSavedBoard(page, appUrl, NEAR_GAMEOVER_BOARD, { theme: "mainMenu" });
      await playKeyMove(page, "W", paced);
      await expect(page.locator("#overlay")).toBeVisible();
      await expect(page.locator("#ov-title")).toContainText("SEGMENTATION FAULT");
      await expect(page.locator('#ov-actions button:has-text("undo last move")')).toBeVisible();
      await page.waitForTimeout(paced ? 600 : 280);
    });

    await demo.capture(
      page,
      "segmentation-fault",
      "SEGMENTATION FAULT game-over summary with full telemetry and Undo Last Move recovery.",
    );

    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
