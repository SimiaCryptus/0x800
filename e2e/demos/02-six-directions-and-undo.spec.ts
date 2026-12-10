import { test, expect } from "@playwright/test";
import {
  defineEpisode,
  demoClick,
  demoPressKey,
  loadSavedBoard,
  playKeyMove,
  readHud,
  showIntroSplash,
  showOutroSplash,
  swipeBoard,
  type SavedGameState,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Because every interior cell has six neighbors, hexagonal tactics revolve around all three axes. Notice the star beside the undo counter — it marks a pure, zero-undo run.",
  sixAxes:
    "Swipe directly across the board with your mouse or finger in any of the six directions. Pushing tiles along diagonals lets you chain merges across multiple hex tiers in a single turn.",
  undoFlow:
    "Made a risky slide or pulled your anchor tile out of its corner? Press U or tap the center undo button to step back up to ten moves — undos are free, though using one clears the purity star.",
  newGameConfirm:
    "Once you have points on the board, pressing R or clicking new game opens a confirmation guard so an accidental tap never wipes a strong run. Press Escape to jump right back in.",
  closing:
    "With six directions, tactile swipes, and ten-move undo history, every turn stays fast and forgiving. Next, let's explore all four board sizes and linkable URL presets.",
} as const;

const MIDGAME_BOARD: SavedGameState = {
  version: 1,
  radius: 2,
  seed: 0x2048,
  rngCalls: 14,
  tiles: [
    { id: 1, value: 0x40, q: 2, r: 0 },
    { id: 2, value: 0x20, q: 1, r: 0 },
    { id: 3, value: 0x20, q: 0, r: 0 },
    { id: 4, value: 0x10, q: 1, r: -1 },
    { id: 5, value: 0x10, q: 0, r: -1 },
    { id: 6, value: 0x8, q: 0, r: 1 },
    { id: 7, value: 0x8, q: -1, r: 1 },
    { id: 8, value: 0x4, q: -1, r: 0 },
    { id: 9, value: 0x2, q: -1, r: -1 },
  ],
  nextTileId: 10,
  score: 0x180,
  best: 0x180,
  moves: 0x12,
  undos: 0,
  startedAt: Date.now() - 45_000,
  elapsedMs: 45_000,
  won: false,
  keptGoing: false,
  over: false,
  spawnedTotal: 20,
};

defineEpisode(
  test,
  {
    slug: "02-six-directions-and-undo",
    title: "Episode 2 — Six Directions, Swipes & Undo",
    testTitle: "Episode 2: Six-direction swipes, cascading merges, undo & purity star",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 2",
      title: "Six Directions, Swipes & Undo",
      subtitle: "Diagonal cascades, pointer swipe gestures, 10-step undo, and the purity star.",
      commands: ["Pointer Swipe", "Undo (U)", "New Game Guard"],
    });

    await loadSavedBoard(page, appUrl, MIDGAME_BOARD, { theme: "mainMenu" });

    const initialHud = await readHud(page);
    expect(initialHud.undos).toContain("★");

    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "purity-star-board",
      "Mid-game hexagonal board anchored at the eastern corner with the zero-undo purity star (★).",
    );

    await narrator.speakDuring(page, NARRATION.sixAxes, async () => {
      // Swipe East across #stage to merge 0x20+0x20=0x40, 0x10+0x10=0x20, 0x8+0x8=0x10
      await swipeBoard(page, [0.3, 0.5], [0.72, 0.5], paced);
      // Swipe East again to merge 0x40+0x40=0x80!
      await swipeBoard(page, [0.3, 0.5], [0.72, 0.5], paced);
      // Swipe South-East to show diagonal axis
      await swipeBoard(page, [0.35, 0.3], [0.65, 0.72], paced);
      // Swipe North-East
      await swipeBoard(page, [0.35, 0.7], [0.65, 0.3], paced);
    });

    const afterCascade = await readHud(page);
    expect(afterCascade.score).not.toBe("0x180");
    await demo.capture(
      page,
      "cascade-merges",
      "Pointer swipes along horizontal and diagonal axes chain merges up to 0x80.",
    );

    await narrator.speakDuring(page, NARRATION.undoFlow, async () => {
      // Make a risky west slide pulling tiles away from the east corner
      await playKeyMove(page, "W", paced);
      if (paced) await page.waitForTimeout(300);
      // Click the center Undo button on the hex pad
      await demoClick(page, page.locator("#pad button.undo"), paced, paced ? 300 : 50);
      await page.waitForTimeout(paced ? 250 : 50);
    });

    const afterUndo = await readHud(page);
    expect(afterUndo.undos).toBe("undos 0x1");
    expect(afterUndo.undos).not.toContain("★");
    await demo.capture(
      page,
      "after-undo",
      "Rewinding a risky slide with Undo restores the previous board and updates the undo counter.",
    );

    await narrator.speakDuring(page, NARRATION.newGameConfirm, async () => {
      await demoClick(page, page.locator("#btn-new"), paced, paced ? 300 : 50);
      await expect(page.locator("#overlay")).toBeVisible();
      await expect(page.locator("#ov-title")).toContainText("abandon this run?");
      await page.waitForTimeout(260);
    });

    await demo.capture(
      page,
      "confirm-new-game",
      "New-game confirmation dialog protects active runs from accidental resets.",
    );

    await demoPressKey(page, "Escape", paced, paced ? 200 : 0);
    await expect(page.locator("#overlay")).toBeHidden();

    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
