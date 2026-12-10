import { test, expect } from "@playwright/test";
import {
  defineEpisode,
  demoClick,
  demoPressKey,
  playKeyMove,
  readHud,
  showIntroSplash,
  showOutroSplash,
  waitForBoardReady,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Press the question mark key or click help to open the built-in manual. It shows the full six-direction key map, four hexagonal board sizes, and quick theme chips.",
  microBoard:
    "Radius one shrinks the board to just seven cells — a tight, tactical micro-puzzle where every single spawn matters. Each board size tracks its own saved game and personal best separately.",
  largeBoards:
    "Need more breathing room to chase huge powers like zero x one thousand or four thousand? Switch to radius three for thirty-seven cells, or radius four for a sprawling sixty-one cell marathon.",
  urlPreset:
    "Your board size, score base, and hex seed stay synced to the page URL. Sharing a link like radius two, decimal mode, and seed eight hundred drops a friend onto the exact same starting board.",
  closing:
    "From brisk seven-cell warm-ups to deep sixty-one cell sessions, zero x eight hundred scales cleanly to any viewport. In the final episode, we explore ThemeCAD palettes and the golden endgame.",
} as const;

defineEpisode(
  test,
  {
    slug: "03-board-sizes-and-controls",
    title: "Episode 3 — Board Sizes, Help & Linkable Presets",
    testTitle: "Episode 3: Help overlay, r1–r4 board sizes, and linkable URL presets",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 3",
      title: "Board Sizes & Linkable Presets",
      subtitle: "From 7-cell micro-puzzles to 61-cell marathons, plus shareable URL seeds.",
      commands: ["Help (?)", "r1 · r2 · r3 · r4", "?r=2&base=dec&seed=800"],
    });

    await page.goto(`${appUrl}?seed=1337&theme=mainMenu`);
    await waitForBoardReady(page, 19);

    await narrator.speakDuring(page, NARRATION.intro, async () => {
      await demoClick(page, page.locator("#btn-help"), paced, paced ? 300 : 50);
      await expect(page.locator("#overlay")).toBeVisible();
      await expect(page.locator("#ov-title")).toContainText("how to play");
      await page.waitForTimeout(260);
    });

    await demo.capture(
      page,
      "help-overlay",
      "Help overlay displaying the hexagonal key diagram, board-size selectors, and theme chips.",
    );

    await narrator.speakDuring(page, NARRATION.microBoard, async () => {
      await demoClick(
        page,
        page.locator('#ov-body button.chip:has-text("r1 · 7 cells")'),
        paced,
        paced ? 250 : 50,
      );
      await waitForBoardReady(page, 7);
      await playKeyMove(page, "E", paced);
      await playKeyMove(page, "SE", paced);
      await playKeyMove(page, "W", paced);
    });

    const r1Hud = await readHud(page);
    expect(r1Hud.cellCount).toBe(7);
    await demo.capture(
      page,
      "radius-1-micro",
      "Radius-1 micro-board (7 cells) for rapid, high-tension hexagonal puzzles.",
    );

    await narrator.speakDuring(page, NARRATION.largeBoards, async () => {
      await demoClick(page, page.locator("#btn-help"), paced, paced ? 200 : 30);
      await expect(page.locator("#overlay")).toBeVisible();
      await demoClick(
        page,
        page.locator('#ov-body button.chip:has-text("r3 · 37 cells")'),
        paced,
        paced ? 250 : 50,
      );
      await waitForBoardReady(page, 37);
      await playKeyMove(page, "E", paced);
      await playKeyMove(page, "NE", paced);
    });

    await demo.capture(
      page,
      "radius-3-board",
      "Radius-3 board (37 cells) offering room for high-tier hex chains.",
    );

    // Switch to r4 (61 cells)
    await demoClick(page, page.locator("#btn-help"), paced, paced ? 180 : 30);
    await expect(page.locator("#overlay")).toBeVisible();
    await demoClick(
      page,
      page.locator('#ov-body button.chip:has-text("r4 · 61 cells")'),
      paced,
      paced ? 250 : 50,
    );
    await waitForBoardReady(page, 61);
    await playKeyMove(page, "SE", paced);

    const r4Hud = await readHud(page);
    expect(r4Hud.cellCount).toBe(61);
    await demo.capture(
      page,
      "radius-4-board",
      "Radius-4 grand hexagon (61 cells) with automatic responsive hex-size scaling.",
    );

    await narrator.speakDuring(page, NARRATION.urlPreset, async () => {
      await page.goto(`${appUrl}?r=2&base=dec&seed=800&theme=mainMenu`);
      await waitForBoardReady(page, 19);
      await playKeyMove(page, "E", paced);
      await playKeyMove(page, "SE", paced);
    });

    const presetHud = await readHud(page);
    expect(presetHud.cellCount).toBe(19);
    expect(presetHud.seed).toContain("0x800");
    expect(presetHud.score).not.toContain("0x");
    await demo.capture(
      page,
      "url-preset",
      "Linkable URL preset (?r=2&base=dec&seed=800) restoring board size, decimal base, and seed.",
    );

    // Close any stray focus and finish
    await demoPressKey(page, "Escape", paced, 0);
    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
