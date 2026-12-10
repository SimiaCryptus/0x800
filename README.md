# 0x800

**A sliding-tile puzzle on a honeycomb board: shift tiles in six directions, merge matching pairs, and climb all the way to the golden 800 tile.**

## What is this?

0x800 is a sliding-tile puzzle played on a honeycomb board—a large hexagon made of smaller hexagonal spaces. Each turn, you slide every tile on the board in one of six directions: left, right, or any of the four diagonals. Whenever two matching tiles bump into each other along the slide, they merge into a single tile worth twice as much, and a fresh `1` (most of the time) or `2` (occasionally) appears on an empty space.

What gives the game its name is how the tiles count up. Instead of rolling over at 10 like everyday numbers, each tile uses hexadecimal—a 16-symbol counting system where doubling follows a crisp, repeating rhythm: `1`, `2`, `4`, `8`, then `10`, `20`, `40`, `80`, then `100`, `200`, `400`, and finally the shimmering gold `800` (which equals 2,048 in everyday numbers). Building the `800` tile wins the run, though you are free to keep going past it toward `1000`, `2000`, `4000`, and `8000` until the board fills with no legal merges left.

Prefer everyday numbers for your totals? Click the **SCORE** panel at the top of the screen at any time to flip your score, personal best, move count, and undo counter between **HEX** and **DEC** (everyday decimal) without interrupting your game.

## The idea in brief

Classic sliding-number puzzles like 2048 live on a square grid where you can only slide up, down, left, or right, so most strategies revolve around parking your largest tile in one corner and stacking smaller tiles along an edge. Moving the puzzle onto a honeycomb board changes the shape of every move: each middle space now touches six neighbors instead of four, and rows stretch longer across the center and shorter near the edges.

Pairing that six-way board with hexadecimal numbering turns powers of two into compact, rhythmic patterns—`1, 2, 4, 8` repeating cleanly across each digit rather than sprawling into long four- or five-digit numbers. Every tile tier also gets its own distinct color step, so you can read the board at a glance even during a fast streak of moves.

## Why it's interesting

- **Six directions reshape every tactic.**
  With six ways to slide, tiles can slip around bottlenecks that would immediately lock up a square board. At the same time, keeping your biggest tile tucked into one of the six corners takes extra care, because a single careless diagonal slide can pull your anchor right into the middle of the board.

- **Four board sizes to master.**
  The default radius-2 board has 19 spaces—tight, tactical, and brisk. Open the help menu (`?`) to switch between radius 1 (7 spaces, a punchy micro-puzzle), radius 2 (19 spaces), radius 3 (37 spaces), and radius 4 (61 spaces) for longer marathons. Each board size tracks its own saved game and personal best score separately.

- **Forgiving undo with a purity star.**
  Up to ten moves of undo are always at hand (`U`, `Ctrl+Z`, or the center button on the hex pad), so you can test a risky line or recover from a misclick. Undos are counted right on the status bar, and any run kept at zero undos earns a ★ badge.

- **Repeatable runs and automatic saves.**
  Every game uses a repeatable seed code shown in the status bar, paired with a compact move log and a timer that pauses whenever you step away or open a menu. Because the game saves automatically after every move, you can close the tab and pick up right where you left off.

## Who might enjoy this

- Fans of sliding-tile puzzles (like 2048 or Threes!) looking for a genuinely different spatial twist rather than a cosmetic reskin.

- Puzzle players who enjoy honeycomb boards, compact tactics, and chasing clean zero-undo high scores.

- Curious players who love crisp number patterns and get a quiet kick out of watching `400 + 400 = 800` light up the board.

- Anyone wanting a fast, offline-friendly browser puzzle for a five-minute break—or a relaxed, hour-long session on the largest board.

## Playing a game

0x800 runs directly in your browser with zero installs, no accounts, and full offline support.

- **Keyboard:** Use `W E / A D / Z C` (a physical hexagon around `S`, mapped by key position so it works on any keyboard layout), the numpad (`7 9 / 4 6 / 1 3`), or arrow keys (`← → ↑ ↓`, with `Shift+↑` for NE and `Shift+↓` for SW). Press `U` (or `Ctrl+Z`) to undo, `R` for a new game, `?` (or `F1`) for help and board sizes, and `Esc` to close any overlay.

- **Touch & Mouse:** Swipe anywhere on the board in any of the six directions, or tap the hexagonal control pad below the board (with undo in the center).

- **Display & Themes:** Click the **SCORE** panel to toggle between HEX and DEC counters, and use the theme picker (or the top Games bar) to switch between light, dark, and high-contrast palettes.

- **Shareable URLs:** Your board size, score display, and game seed are synced to the page URL, so you can bookmark a favorite setup or share an exact run with a friend.

### A few quick tips

- Pick one of the six corners as your home base and favor the three directions that push tiles toward it.
- Keep your second- and third-largest tiles next to your corner tile so chains of merges cascade cleanly in a single slide.
- Glance at the move log if you want to see exactly where each new `1` or `2` appeared on the board.
- Try radius 1 (`7` spaces) for a quick, intense warm-up, or radius 3 (`37` spaces) if you want room to explore high tiles like `1000` and `2000`.
- Remember that clicking **SCORE** toggles HEX and DEC on the fly, so you can check your everyday decimal score anytime.

## Have an idea? Make it real on GitHub

0x800 is open source on [GitHub](https://github.com/Simiacryptus/0x800). Whether you spotted a bug, want to share feedback, have a wild idea for a new board shape or game mode, or want to fork the project and build your own twist, you're warmly invited to jump in—opening an issue with a rough idea is just as welcome as a pull request, no coding background required.
