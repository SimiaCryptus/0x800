# 0x800

[![CI](https://github.com/Simiacryptus/0x800/actions/workflows/ci.yml/badge.svg)](https://github.com/Simiacryptus/0x800/actions/workflows/ci.yml)
[![Play on GitHub Pages](https://img.shields.io/badge/Play-GitHub%20Pages-brightgreen)](https://Simiacryptus.github.io/0x800/)
[![Cognotik Games](https://img.shields.io/badge/Arcade-Cognotik%20Games-blue)](https://games.cognotik.com/games/0x800/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-yellow.svg)](LICENSE)

> **Slide numbered tiles in six directions across a honeycomb board, merging matching pairs to double their value all the way to the golden `800` tile.**

![0x800 screenshot](demo/series/04-themes-and-endgame/screenshots/01-rich-board-mainmenu.webp)

## Play Online

- **Play this repo (GitHub Pages):** https://Simiacryptus.github.io/0x800/
- **Play in the arcade:** https://games.cognotik.com/games/0x800/
- **Player guide & game overview:** See [`COGNOTIK.md`](COGNOTIK.md).

## Quick Start (Local Development)

Requires **Node.js 20+** ([download here](https://nodejs.org/)).

```bash
git clone https://github.com/Simiacryptus/0x800.git
cd 0x800
./setup
./serve
```

Open **http://localhost:8080** in your browser.
_(On Windows PowerShell/CMD, run `npm run setup` and `npm run serve`.)_

## Fork & Make It Yours

This repo is designed to be forked, customized, and self-hosted for free on GitHub Pages:

1. Click **Fork** at the top right of this repository.
2. In your fork, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push any change to `main` — your live playable version will automatically deploy to `https://<your-username>.github.io/0x800/`!

### Easy First Tweaks (5-Minute Experiments)

- **Change the colors:** Edit [`theme.themecad.js`](theme.themecad.js) and run `npm run solve:theme` to regenerate `tokens.css` and `src/themes.js`.
- **Tweak win target or tile spawn odds:** Adjust `WIN_VALUE` (`0x800`) or `SPAWN_TWO_CHANCE` (`0.1`) at the top of [`src/game.js`](src/game.js).
- **Customize hex grid geometry or Classic 4×4 size:** Explore `CLASSIC_SIZE` and axial coordinate helpers in [`src/hex.js`](src/hex.js).
- **Add a new rule or unit test:** Add pure logic tests in [`tests/game.test.js`](tests/game.test.js) and run `./test` to verify in milliseconds.

## Project Map

```text
├── index.html          # Main entry page & zero-FOUC theme boot
├── src/
│   ├── game.js         # Pure game state, sliding, merging & scoring (unit-tested)
│   ├── hex.js          # Hexagonal grid & Classic 4×4 coordinate math
│   ├── render.js       # Canvas/SVG board rendering & tile animations
│   ├── input.js        # Keyboard, swipe & 6-direction pointer controls
│   ├── ui.js           # HUD, menus, board-size & theme controls
│   ├── urlSettings.js  # Linkable URL query parameter persistence
│   └── main.js         # App bootstrap & game loop wiring
├── tests/              # Fast unit tests (run with ./test)
├── e2e/                # Playwright browser tests & demo scripts
├── theme.themecad.js   # ThemeCAD color palette definitions
├── COGNOTIK.md         # Player-facing arcade description
├── scripts/build.mjs   # Zero-dependency static bundler for dist/
├── setup / serve / build / test / check  # Standard lifecycle scripts
└── .github/workflows/  # CI validation & GitHub Pages auto-deploy
```

## Scripts

| Command   | Windows / npm   | What it does                                            |
| :-------- | :-------------- | :------------------------------------------------------ |
| `./setup` | `npm run setup` | Checks Node version and installs dev dependencies       |
| `./serve` | `npm run serve` | Starts local dev server at `http://localhost:8080`      |
| `./test`  | `npm test`      | Runs fast unit tests (`./test --coverage` for coverage) |
| `./build` | `npm run build` | Builds standalone static bundle in `dist/`              |
| `./check` | `npm run check` | Runs format, lint, ThemeCAD check, tests, and build     |

## Contributing & License

Ideas, bug reports, custom themes, and pull requests are all welcome! See [`CONTRIBUTING.md`](CONTRIBUTING.md) for a beginner-friendly walkthrough.

Licensed under the [Apache License 2.0](LICENSE).
