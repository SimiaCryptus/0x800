import { test, expect } from "@playwright/test";
import {
  defineEpisode,
  demoClick,
  playKeyMove,
  playPadMove,
  readHud,
  showIntroSplash,
  showOutroSplash,
  waitForBoardReady,
} from "../fixtures/demoHarness";

const NARRATION = {
  intro:
    "Welcome to zero x eight hundred — classic two thousand forty-eight reimagined on a hexagonal lattice, with six slide directions and every tile written in base sixteen.",
  slideKeyboard:
    "Use the hexagonal key cluster — W, E, A, D, Z, and C — to slide tiles across all three axes. Matching powers of two collide and double, climbing from one, two, four, and eight into hexadecimal ten.",
  hexPad:
    "You can also tap the hexagonal control pad right beneath the board. Every move updates the live terminal log, showing each merge and the exact axial coordinates where the next tile spawns.",
  hexDecToggle:
    "Want to check your score in familiar decimal? Click the score panel at the top to flip score, personal best, moves, and undos between hexadecimal and decimal without interrupting your run.",
  closing:
    "Every run uses a deterministic seed and saves automatically after each move. Next up, we explore all six slide axes, touch swipes, and the forgiving undo system.",
} as const;

defineEpisode(
  test,
  {
    slug: "01-hex-basics",
    title: "Episode 1 — Hexagonal Basics & Core Loop",
    testTitle: "Episode 1: Hexagonal basics, keyboard & pad controls, and HEX/DEC toggle",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 1",
      title: "Hexagonal Basics & Core Loop",
      subtitle: "Six-way sliding, base-16 tiles, the hex pad, and live HEX / DEC counters.",
      commands: ["W E / A D / Z C", "Hex Pad", "SCORE Toggle"],
    });

    await page.goto(`${appUrl}?seed=CAFE&theme=mainMenu`);
    await waitForBoardReady(page, 19);

    const startHud = await readHud(page);
    expect(startHud.cellCount).toBe(19);
    expect(startHud.tileCount).toBe(2);
    expect(startHud.seed).toContain("0xCAFE");

    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "opening",
      "Standard radius-2 hexagonal board (19 cells) booted with deterministic seed 0xCAFE.",
    );

    await narrator.speakDuring(page, NARRATION.slideKeyboard, async () => {
      const sequence = ["E", "SE", "E", "SE", "SW", "E", "NE", "E"] as const;
      for (const dir of sequence) {
        await playKeyMove(page, dir, paced);
      }
    });

    const midHud = await readHud(page);
    expect(midHud.moves).not.toBe("moves 0x0");
    await demo.capture(
      page,
      "first-merges",
      "After keyboard slides across multiple axes, tiles merge into higher hexadecimal powers.",
    );

    await narrator.speakDuring(page, NARRATION.hexPad, async () => {
      await playPadMove(page, "SE", paced);
      await playPadMove(page, "E", paced);
      await playPadMove(page, "NE", paced);
      await playPadMove(page, "SW", paced);
    });

    const logText = await page.locator("#log").innerText();
    expect(logText).toContain("> spawn");
    await demo.capture(
      page,
      "pad-and-log",
      "Hexagonal control pad clicks and live terminal move log tracking merges and spawns.",
    );

    await narrator.speakDuring(page, NARRATION.hexDecToggle, async () => {
      await demoClick(page, page.locator("#score-panel"), paced, paced ? 400 : 50);
      await expect(page.locator("#score")).not.toContainText("0x");
      if (paced) await page.waitForTimeout(900);
    });

    await demo.capture(
      page,
      "decimal-toggle",
      "Clicking the SCORE panel flips all HUD counters from hexadecimal to decimal on the fly.",
    );

    // Flip back to HEX before closing
    await demoClick(page, page.locator("#score-panel"), paced, paced ? 250 : 0);
    await expect(page.locator("#score")).toContainText("0x");

    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
