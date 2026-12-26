import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import {
  DEFAULT_CALIBRATION_TIERS,
  DemoNarrator,
  DemoReport,
  DemoTimeline,
  SKILL_PROFILES,
  buildPlaytestConfigUrl,
  createSeededRng,
  createStagnationWatchdog,
  getDifficultyMeta,
  installDemoCursor,
  startStaticServer,
  summarizePlaytestTrials,
  writePlaytestArtifacts,
  type PlaytestConfigSnapshot,
  type PlaytestLiveMetrics,
  type PlaytestTrialRecord,
  type SkillProfileName,
  type TrialOutcome,
} from "@cognotik/e2e-demo-kit";
import {
  DEMO_ROOT,
  DIR_KEY,
  harness,
  showIntroSplash,
  showOutroSplash,
  type HexDir,
} from "../fixtures/demoHarness.ts";

const PLAYTEST_DIR = path.join(DEMO_ROOT, "playtest");
const TRIALS_PER_TIER = Math.max(
  1,
  Number.parseInt(process.env.PLAYTEST_TRIALS ?? "3", 10) || 3,
);
const TIERS = (process.env.PLAYTEST_TIERS ?? DEFAULT_CALIBRATION_TIERS.join(","))
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const MAX_TRIAL_MS = Math.max(
  6_000,
  Number.parseInt(process.env.PLAYTEST_MAX_TRIAL_MS ?? "14000", 10) || 14_000,
);

const NARRATION = {
  intro:
    "Welcome to the 0x800 difficulty calibration report. A fair Playwright bot slides hexagonal tiles using real keyboard controls and a visible-board merge heuristic with human-like mistakes.",
  grade3:
    "At Grade 3, decimal tiles and a gentle 32 target let players learn six-direction sliding with generous undo depth.",
  normal:
    "At Grade 10 Normal, hexadecimal notation and the classic 0x800 target demand disciplined corner building across 19 hex cells.",
  insane:
    "At Insane difficulty, higher-tier spawns, zero undos, and the 0x4000 target rapidly fill the board unless merges stay clean.",
  outro:
    "All trial statistics, difficulty curves, and clickable configuration links are captured in the companion HTML report.",
} as const;

interface HexTile {
  value: number;
  q: number;
  r: number;
}

interface HexVisibleState {
  mode: "hex" | "classic";
  radius: number;
  winValue: number;
  animating: boolean;
  tiles: HexTile[];
}

const HEX_DIRS: ReadonlyArray<{ name: HexDir; dq: number; dr: number }> = [
  { name: "E", dq: 1, dr: 0 },
  { name: "SE", dq: 0, dr: 1 },
  { name: "SW", dq: -1, dr: 1 },
  { name: "W", dq: -1, dr: 0 },
  { name: "NW", dq: 0, dr: -1 },
  { name: "NE", dq: 1, dr: -1 },
];

function getHexCells(radius: number): Array<{ q: number; r: number }> {
  const out: Array<{ q: number; r: number }> = [];
  for (let q = -radius; q <= radius; q += 1) {
    for (let r = -radius; r <= radius; r += 1) {
      if (Math.abs(q + r) <= radius) out.push({ q, r });
    }
  }
  return out;
}

function getHexLines(radius: number, dq: number, dr: number): Array<Array<{ q: number; r: number }>> {
  const all = getHexCells(radius);
  const byKey = new Map(all.map((c) => [`${c.q},${c.r}`, c]));
  const lines: Array<Array<{ q: number; r: number }>> = [];
  for (const c of all) {
    // Far edge cell: stepping in (dq, dr) leaves the board
    if (!byKey.has(`${c.q + dq},${c.r + dr}`)) {
      const line: Array<{ q: number; r: number }> = [];
      let cur: { q: number; r: number } | undefined = c;
      while (cur) {
        line.push(cur);
        cur = byKey.get(`${cur.q - dq},${cur.r - dr}`);
      }
      lines.push(line);
    }
  }
  return lines;
}

/**
 * Pure visible-state simulation of a hex slide (zero RNG / spawn peeking).
 * Returns heuristic score or null if the move is illegal (no tile moves).
 */
function evaluateHexMove(state: HexVisibleState, dir: { name: HexDir; dq: number; dr: number }): number | null {
  const lines = getHexLines(state.radius, dir.dq, dir.dr);
  const byKey = new Map(state.tiles.map((t) => [`${t.q},${t.r}`, t.value]));
  let moved = false;
  let mergeScore = 0;
  let merges = 0;
  const nextTiles: Array<{ q: number; r: number; value: number }> = [];

  for (const line of lines) {
    const vals: Array<{ q: number; r: number; value: number }> = [];
    for (const cell of line) {
      const v = byKey.get(`${cell.q},${cell.r}`);
      if (v !== undefined) vals.push({ q: cell.q, r: cell.r, value: v });
    }
    const out: number[] = [];
    let i = 0;
    while (i < vals.length) {
      if (i + 1 < vals.length && vals[i].value === vals[i + 1].value) {
        const merged = vals[i].value * 2;
        out.push(merged);
        mergeScore += merged;
        merges += 1;
        moved = true;
        i += 2;
      } else {
        out.push(vals[i].value);
        i += 1;
      }
    }
    for (let idx = 0; idx < out.length; idx += 1) {
      const target = line[idx];
      if (!moved && (vals[idx].q !== target.q || vals[idx].r !== target.r)) {
        moved = true;
      }
      nextTiles.push({ q: target.q, r: target.r, value: out[idx] });
    }
  }

  if (!moved) return null;

  const totalCells = 3 * state.radius * (state.radius + 1) + 1;
  const emptyCount = totalCells - nextTiles.length;
  const nextByKey = new Map(nextTiles.map((t) => [`${t.q},${t.r}`, t.value]));

  // Prefer keeping large tiles on the E/SE corner, smooth neighbors, and open cells
  let cornerWeight = 0;
  let smoothness = 0;
  for (const t of nextTiles) {
    const logV = Math.log2(Math.max(1, t.value));
    cornerWeight += (t.q + t.r * 0.8 + state.radius * 2) * logV;
    for (const d of HEX_DIRS.slice(0, 3)) {
      const nv = nextByKey.get(`${t.q + d.dq},${t.r + d.dr}`);
      if (nv !== undefined) {
        smoothness -= Math.abs(logV - Math.log2(Math.max(1, nv)));
      }
    }
  }

  return mergeScore * 2.2 + merges * 12 + emptyCount * 14 + cornerWeight * 1.4 + smoothness * 1.8;
}

async function run0x800Trial(
  page: Page,
  appUrl: string,
  difficultyId: string,
  seedHex: string,
  skill: SkillProfileName,
  options?: { maxMs?: number; captureMid?: (label: string) => Promise<void> },
): Promise<PlaytestTrialRecord> {
  const profile = SKILL_PROFILES[skill];
  const rng = createSeededRng(`${difficultyId}:${seedHex}:${skill}`);
  const maxMs = options?.maxMs ?? MAX_TRIAL_MS;
  const queryUrl = buildPlaytestConfigUrl(appUrl, {
    difficultyId,
    seed: seedHex,
    extraParams: { autostart: 1 },
  });

  // Clear localStorage saved state for clean seeded trial
  await page.goto(queryUrl, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    try {
      localStorage.clear();
    } catch {
      /* ignore */
    }
  });
  await page.goto(queryUrl, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean((window as any).__cognotikPlaytest));
  await page.waitForSelector("#board .tile");

  // Dismiss welcome overlay if visible
  const playBtn = page.locator('#overlay[data-kind="welcome"]:not([hidden]) button.primary').first();
  if (await playBtn.isVisible().catch(() => false)) {
    await playBtn.click().catch(() => {});
  }
  await page.waitForTimeout(120);

  const watchdog = createStagnationWatchdog({
    maxStagnantMs: 5_000,
    maxTotalMs: maxMs,
  });

  let outcome: TrialOutcome = "timeout";
  let capturedMid = false;

  while (true) {
    const snap = await page.evaluate(() => {
      const pt = (window as any).__cognotikPlaytest;
      if (!pt) return null;
      return {
        phase: pt.getPhase() as string,
        metrics: pt.getMetrics() as PlaytestLiveMetrics,
        visible: pt.getVisibleState() as HexVisibleState,
      };
    });
    if (!snap) break;

    if (snap.phase === "won") {
      outcome = "won";
      break;
    }
    if (snap.phase === "lost") {
      outcome = "lost";
      break;
    }

    const candidates: Array<{ dir: HexDir; score: number }> = [];
    for (const d of HEX_DIRS) {
      const s = evaluateHexMove(snap.visible, d);
      if (s !== null) {
        candidates.push({ dir: d.name, score: s + (rng() - 0.5) * 2.0 });
      }
    }

    if (candidates.length === 0) {
      // Wait briefly for game-over transition
      await page.waitForTimeout(260);
      const afterPhase = await page.evaluate(() => (window as any).__cognotikPlaytest?.getPhase());
      outcome = afterPhase === "lost" ? "lost" : afterPhase === "won" ? "won" : "softlock";
      break;
    }

    candidates.sort((a, b) => b.score - a.score);
    let chosen = candidates[0];
    if (candidates.length > 1 && rng() < profile.mistakeRate) {
      const pickIdx = Math.min(candidates.length - 1, 1 + Math.floor(rng() * (candidates.length - 1)));
      chosen = candidates[pickIdx];
    }

    await page.keyboard.press(DIR_KEY[chosen.dir]);
    await page.waitForTimeout(150);

    if (!capturedMid && options?.captureMid && watchdog.elapsedMs() >= Math.min(3_000, maxMs * 0.45)) {
      capturedMid = true;
      await options.captureMid(`${difficultyId} (${seedHex})`);
    }

    const fp = `${snap.metrics.score}:${snap.metrics.moves}:${snap.visible.tiles.length}`;
    const status = watchdog.tick(fp);
    if (status !== "ok") {
      outcome = status;
      break;
    }
  }

  const finalSnap = await page.evaluate(() => {
    const pt = (window as any).__cognotikPlaytest;
    return {
      cfg: pt.getConfig() as PlaytestConfigSnapshot,
      metrics: pt.getMetrics() as PlaytestLiveMetrics,
    };
  });

  return {
    gameId: "0x800",
    difficultyId,
    difficultyRank: getDifficultyMeta(difficultyId).rank,
    levelOrMode: finalSnap.cfg.levelOrMode ?? "hex-r2",
    seed: seedHex,
    skillProfile: skill,
    outcome,
    score: finalSnap.metrics.score,
    elapsedMs: Math.max(finalSnap.metrics.elapsedMs, watchdog.elapsedMs()),
    moves: finalSnap.metrics.moves ?? 0,
    progress: finalSnap.metrics.progress ?? 0,
    mistakes: finalSnap.metrics.mistakes ?? 0,
    configUrl: buildPlaytestConfigUrl("../../index.html", {
      difficultyId,
      seed: seedHex,
    }),
    params: finalSnap.cfg.params,
    custom: finalSnap.metrics.custom,
    timestamp: new Date().toISOString(),
  };
}

test.describe("0x800 — Fair Playtest & Difficulty Calibration", () => {
  test("runs multi-seed difficulty benchmark and builds narrated HTML analysis report", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const server = await (harness.config.startServer
      ? harness.config.startServer()
      : startStaticServer({
          rootDir: harness.config.repoRoot,
          ...(harness.config.server ?? {}),
        }));

    const timeline = new DemoTimeline({
      slug: "playtest",
      title: "0x800 — Difficulty Playtest & Calibration",
    });
    const report = new DemoReport({
      demoDir: PLAYTEST_DIR,
      demoRoot: DEMO_ROOT,
      slug: "playtest",
      title: "0x800 — Difficulty Playtest & Calibration Report",
      projectName: "0x800",
      tokensCssPath: harness.config.tokensCssPath,
      timeline,
    });
    const narrator = new DemoNarrator({
      demoDir: PLAYTEST_DIR,
      ...(harness.config.narrator ?? {}),
    });

    report.init();
    await installDemoCursor(page);
    await narrator.prerender(Object.values(NARRATION));
    narrator.start();

    const trials: PlaytestTrialRecord[] = [];

    try {
      await showIntroSplash(page, narrator, {
        badge: "Playtest Analysis",
        title: "0x800",
        subtitle: "Fair Simulated Player · Empirical Difficulty Calibration",
        commands: ["playtest:bench", "playtest:report"],
      });

      report.startSection("Empirical Benchmark Sweep");
      report.logNarration(NARRATION.intro);

      const showcaseTiers = new Set(["grade-3", "grade-10", "insane"]);
      for (const tier of TIERS) {
        for (let i = 0; i < TRIALS_PER_TIER; i += 1) {
          const seedHex = (0x1001 + i).toString(16).toUpperCase();
          const isShowcase = i === 0 && showcaseTiers.has(tier);
          const rec = await run0x800Trial(page, server.url, tier, seedHex, "average", {
            captureMid: isShowcase
              ? async (label) => {
                  await report.capture(
                    page,
                    `mid-${tier}`,
                    `Live fair-bot board state at ${label}.`,
                  );
                }
              : undefined,
          });
          trials.push(rec);
        }
      }
      report.endSection("passed");

      report.startSection("Difficulty Contrast Showcase");
      for (const [tier, line] of [
        ["grade-3", NARRATION.grade3],
        ["grade-10", NARRATION.normal],
        ["insane", NARRATION.insane],
      ] as const) {
        report.logNarration(line);
        await narrator.speakDuring(page, line, async () => {
          await run0x800Trial(page, server.url, tier, "CAFE01", "average", {
            maxMs: narrator.enabled ? 6_500 : 2_500,
          });
        });
        await report.capture(
          page,
          `showcase-${tier}`,
          `End-of-clip state at ${getDifficultyMeta(tier).label}.`,
        );
      }
      report.endSection("passed");

      const summary = summarizePlaytestTrials(trials, {
        gameId: "0x800",
        gameTitle: "0x800",
        archetype: "Puzzle & Math · Hexagonal 2048",
        scoringMode: "endless-score",
        notes: [
          `Fair keyboard-driven hex-2048 bot (average profile: ${Math.round(SKILL_PROFILES.average.mistakeRate * 100)}% suboptimal-move rate, zero RNG peeking).`,
          `Tested ${TRIALS_PER_TIER} seeded trials across ${TIERS.length} difficulty tiers.`,
        ],
      });
      writePlaytestArtifacts(PLAYTEST_DIR, trials, summary);
      report.attachPlaytestSummary(summary);

      report.startSection("Calibration Summary");
      report.logNarration(NARRATION.outro);
      await narrator.say(page, NARRATION.outro);
      await showOutroSplash(page, narrator);
      report.endSection("passed");

      expect(trials.length).toBeGreaterThan(0);
    } finally {
      const video = page.video();
      await page.close().catch(() => {});
      const rawVideoPath = video ? await video.path().catch(() => undefined) : undefined;
      if (narrator.enabled && rawVideoPath) {
        const composed = narrator.composeVideo(rawVideoPath);
        if (composed) {
          report.setVideo(composed);
        }
      }
      report.write();
      await server.stop();
    }
  });
});
