import path from "node:path";
import type { Page } from "@playwright/test";
import {
  createDemoHarness,
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
} from "@cognotik/e2e-demo-kit";

export {
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
};

const E2E_ROOT = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(E2E_ROOT, "..");

export const harness = createDemoHarness({
  projectName: "0x800",
  brandLabel: "0x800",
  repoRoot: REPO_ROOT,
  repoUrl: "https://games.cognotik.com/games/0x800/",
  installCmd: "python3 -m http.server 8766",
  tokensCssPath: path.join(REPO_ROOT, "tokens.css"),
  defaultTheme: "mainMenu",
});

export const {
  DEMO_ROOT,
  SERIES_DIR,
  setupEpisode,
  defineEpisode,
  showIntroSplash,
  showOutroSplash,
  buildSeriesIndex,
} = harness;

/* ---------------- 0x800-specific helpers ---------------- */

export type HexDir = "E" | "SE" | "SW" | "W" | "NW" | "NE";

export const DIR_KEY: Record<HexDir, string> = {
  E: "KeyD",
  SE: "KeyC",
  SW: "KeyZ",
  W: "KeyA",
  NW: "KeyW",
  NE: "KeyE",
};

export interface SavedTile {
  id: number;
  value: number;
  q: number;
  r: number;
}

export interface SavedGameState {
  version: 1;
  radius: number;
  seed: number;
  rngCalls: number;
  tiles: SavedTile[];
  nextTileId: number;
  score: number;
  best: number;
  moves: number;
  undos: number;
  startedAt: number;
  elapsedMs: number;
  won: boolean;
  keptGoing: boolean;
  over: boolean;
  spawnedTotal: number;
}

/**
 * Wait until the hexagonal board cells and initial tiles are rendered and sized.
 */
export async function waitForBoardReady(page: Page, expectedCells?: number): Promise<void> {
  await page.waitForSelector("#board .cell");
  await page.waitForSelector("#board .tile");
  if (expectedCells !== undefined) {
    await page.waitForFunction(
      (count) => document.querySelectorAll("#board .cell").length === count,
      expectedCells,
    );
  }
  const welcomeOverlay = page.locator('#overlay[data-kind="welcome"]:not([hidden])');
  if (await welcomeOverlay.isVisible().catch(() => false)) {
    const playBtn = welcomeOverlay.locator("button.primary").first();
    if (await playBtn.isVisible().catch(() => false)) {
      await playBtn.click();
    } else {
      await page.keyboard.press("Escape");
    }
    await welcomeOverlay.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
  }
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Perform a keyboard move and wait for the ~220ms slide/merge animation to settle.
 */
export async function playKeyMove(
  page: Page,
  dir: HexDir,
  paced: boolean,
): Promise<void> {
  await demoPressKey(page, DIR_KEY[dir], paced, paced ? 180 : 0);
  await page.waitForTimeout(paced ? 280 : 240);
}

/**
 * Click a directional button on the hexagonal control pad and wait for animation.
 */
export async function playPadMove(
  page: Page,
  dir: HexDir,
  paced: boolean,
): Promise<void> {
  await demoClick(page, page.locator(`#pad button.dir[data-dir="${dir}"]`), paced, paced ? 160 : 0);
  await page.waitForTimeout(paced ? 280 : 240);
}

/**
 * Perform a pointer swipe gesture on the #stage in a screen-space direction.
 */
export async function swipeBoard(
  page: Page,
  from: [number, number],
  to: [number, number],
  paced: boolean,
): Promise<void> {
  await demoDragCanvas(page, "#stage", from, to, paced, {
    steps: paced ? 12 : 4,
    postPauseMs: paced ? 160 : 0,
  });
  await page.waitForTimeout(paced ? 280 : 240);
}

/**
 * Select a ThemeCAD theme via the theme picker popover.
 */
export async function selectTheme(
  page: Page,
  themeId: string,
  paced: boolean,
): Promise<void> {
  await demoClick(page, page.locator("#btn-theme"), paced, paced ? 180 : 0);
  await page.waitForSelector("#theme-popover:not([hidden])");
  await demoClick(
    page,
    page.locator(`#theme-popover button.theme-option[data-theme-id="${themeId}"]`),
    paced,
    paced ? 250 : 0,
  );
  await page.waitForFunction(
    (id) => document.documentElement.getAttribute("data-theme") === id,
    themeId,
  );
  // Let CSS color/surface transitions settle before capturing screenshots
  await page.waitForTimeout(300);
}

/**
 * Inject a deterministic saved game state into localStorage and load the page
 * so the game boots directly into that exact board configuration.
 * Uses a static asset URL first so the game's `pagehide` handler never
 * overwrites the injected state during navigation.
 */
export async function loadSavedBoard(
  page: Page,
  appUrl: string,
  savedState: SavedGameState,
  opts: { theme?: string; base?: "hex" | "dec" } = {},
): Promise<void> {
  const params = new URLSearchParams();
  params.set("r", String(savedState.radius));
  if (opts.theme) params.set("theme", opts.theme);
  if (opts.base) params.set("base", opts.base);
  const targetUrl = `${appUrl}?${params.toString()}`;

  // Navigate to a static asset on the same origin (no JS pagehide listener)
  await page.goto(`${appUrl.replace(/\/$/, "")}/favicon.svg`);
  await page.evaluate(
    ({ state }) => {
      localStorage.setItem(`0x800:state:r${state.radius}`, JSON.stringify(state));
      localStorage.setItem(`0x800:best:r${state.radius}`, String(state.best));
    },
    { state: savedState },
  );
  await page.goto(targetUrl);
  const expectedCells = 3 * savedState.radius * savedState.radius + 3 * savedState.radius + 1;
  await waitForBoardReady(page, expectedCells);
}

/**
 * Read current HUD counters for assertions.
 */
export async function readHud(page: Page): Promise<{
  score: string;
  best: string;
  moves: string;
  undos: string;
  seed: string;
  tileCount: number;
  cellCount: number;
}> {
  return page.evaluate(() => ({
    score: document.getElementById("score")?.textContent?.trim() ?? "",
    best: document.getElementById("best")?.textContent?.trim() ?? "",
    moves: document.getElementById("moves")?.textContent?.trim() ?? "",
    undos: document.getElementById("undos")?.textContent?.trim() ?? "",
    seed: document.getElementById("seed")?.textContent?.trim() ?? "",
    tileCount: document.querySelectorAll("#board .tile").length,
    cellCount: document.querySelectorAll("#board .cell").length,
  }));
}
