# 0x800

**2048 on a hexagonal board, with six slide directions and every tile written in hexadecimal.**

## What is this?

0x800 is a sliding-tile puzzle played on a hexagon made of hexagons. Each turn, you slide every tile on the board in one of six directions—east, west, or any of the four diagonals. Whenever two matching tiles collide along the slide, they merge into a single tile worth twice as much, and a fresh `1` (90% of the time) or `2` (10% of the time) spawns on an empty cell.

Instead of decimal numbers, every tile counts up in base 16: `1`, `2`, `4`, `8`, `10`, `20`, `40`, `80`, `100`, `200`, `400`, and finally the shimmering gold `800` (`0x800`, which is 2048 in decimal). Reaching `0x800` wins the run, though you are free to keep going past it toward `0x1000`, `0x2000`, `0x4000`, and `0x8000` until the board fills with no legal merges left.

If you ever want to see the numbers in familiar decimal, click the **SCORE** panel at the top of the screen to flip the score, best, move count, and undo counter between HEX and DEC without interrupting your game.

## The idea in brief

Classic 2048 lives on a square grid with four orthogonal directions, so most strategies revolve around pinning your largest tile in one of four corners and building a snake along an edge. Moving the game onto a hexagonal lattice changes the geometry completely: each interior cell now has six neighbors instead of four, and parallel lines across the board grow longer toward the center and shorter near the edges.

Paired with hexadecimal notation, powers of two become compact, rhythmic patterns—`1, 2, 4, 8` repeating cleanly across each hex digit rather than sprawling into four- or five-digit decimal numbers. Each tile tier also gets its own contrast-verified color step, so you can read the state of the board at a glance even during a fast sequence of moves.

## Why it's interesting

- **Six directions reshape every tactic.**
  With six ways to slide, tiles can slip around bottlenecks that would immediately lock up a square grid. At the same time, anchoring your highest tile in one of the six corners requires careful attention to all three axes, because a careless diagonal slide can pull your anchor into the middle of the board.

- **Four board sizes to master.**
  The default radius-2 board has 19 cells—tight, tactical, and brisk. Open the help menu (`?`) to switch between radius 1 (7 cells, a brutal micro-puzzle), radius 2 (19 cells), radius 3 (37 cells), and radius 4 (61 cells) for longer marathons. Each board size tracks its own saved game and personal best score separately.

- **Forgiving undo with a purity star.**
  Up to ten moves of undo are always at hand (`U`, `Ctrl+Z`, or the center button on the hex pad), so you can test a risky line or recover from a misclick. Undos are counted right on the status bar, and any run kept at zero undos earns a ★ badge.

- **Deterministic seeds and live telemetry.**
  Every run uses a deterministic hex seed shown in the status bar, paired with a compact terminal-style move log and an active timer that pauses whenever you step away or open an overlay. Because the game saves automatically after every move, you can close the tab and pick up right where you left off.

## Who might enjoy this

- Fans of 2048 and Threes! looking for a genuinely different spatial twist rather than a cosmetic reskin.

- Puzzle players who enjoy hexagonal grids, compact tactics, and chasing clean zero-undo high scores.

- Programmers and math-curious players who get a quiet kick out of seeing `0x400 + 0x400 = 0x800` light up the board.

- Anyone wanting a fast, offline-friendly browser puzzle for a five-minute break—or an hour-long radius-4 session.

## Playing a game

0x800 runs directly in your browser with zero installs, no accounts, and full offline support.

- **Keyboard:** Use `W E / A D / Z C` (a physical hexagon around `S`, mapped by key position so it works on any keyboard layout), the numpad (`7 9 / 4 6 / 1 3`), or arrow keys (`← → ↑ ↓`, with `Shift+↑` for NE and `Shift+↓` for SW). Press `U` (or `Ctrl+Z`) to undo, `R` for a new game, `?` (or `F1`) for help and board sizes, and `Esc` to close any overlay.

- **Touch & Mouse:** Swipe anywhere on the board in any of the six directions, or tap the hexagonal control pad below the board (with undo in the center).

- **Display & Themes:** Click the **SCORE** panel to toggle between HEX and DEC counters, and use the theme picker (or the top Games bar) to switch between light, dark, and high-contrast palettes.

- **Shareable URLs:** Your board size, score base, and game seed are synced to the page URL, so you can bookmark a favorite setup or share an exact seeded run with a friend.

### A few quick tips

- Pick one of the six corners as your home base and favor the three directions that push tiles toward it.
- Keep your second- and third-largest tiles adjacent to your corner tile so chains of merges cascade cleanly in a single slide.
- Watch the status log if you want to track exactly where each new `0x1` or `0x2` spawned on the axial `(q, r)` grid.
- Try radius 1 (`7` cells) for a quick, intense warm-up, or radius 3 (`37` cells) if you want room to explore high hex powers like `0x1000` and `0x2000`.
- Remember that clicking **SCORE** toggles HEX and DEC on the fly, so you can check your decimal score whenever you want to compare against classic 2048 runs.
