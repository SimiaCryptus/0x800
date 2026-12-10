# 0x800 — Multiplayer Design

> **Pattern:** Parallel Attack ("VS") & Seeded Race  
> **Players:** 2–6 (default 2–4)  
> **Server Primitives Used:** Monotonic `seq`, Ring Buffer Replay (`?since=seq`), Atomic `claimKey` (`match:win`, `match:start`)  
> **Hosting / Origin:** `https://games.cognotik.com/games/0x800/index.html` (same-origin `/api/mp/*` and `/ws/mp/*`)

---

## 1. Concept & Player Experience

Friends share a single room link and launch into identical honeycomb (or Classic 4×4) boards generated from the same 32-bit seed. Everyone plays on their own responsive local board at full 60 fps while a compact rival strip above the stage shows each opponent's live score, highest tile badge, and alive/finished status.

- **Seeded Race (`race`):** A brisk, pure-skill sprint to forge the golden `0x800` tile (or post the highest score before topping out) with zero undos and identical opening tiles.
- **Hex Battle (`vs`):** High-tier merges (`0x40`, `0x80`, `0x100+`) hurl decaying **Junk Tiles** (`×`) onto rival boards. Players feel the tension of an incoming hazard indicator ticking in the HUD and can counter-merge to deflect queued junk before it lands.

**Explicitly NOT synced:**

- Individual keystrokes, swipe gestures, or per-frame CSS `--tx`/`--ty` slide animations.
- Full board tile arrays on every move (only compact scalar telemetry is sent at ≤ 1 Hz, plus discrete attack/win/over events).
- Player-local UI preferences: HEX/DEC score display (`ui.hexMode`), ThemeCAD theme (`cognotik:theme`), and reduced-motion (`prefs.reduceMotion`).

---

## 2. Codebase Readiness Audit

| Area                         | Current State in `games/0x800/`                                                                                                                                                                                               | Readiness & Gaps                                                                                                                                                           |
| :--------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Pure Engine**              | `src/game.js` (`createGame`, `move`, `isOver`, `keepGoing`, `serialize`/`deserialize`) has zero DOM, timers, or globals; `move()` returns `{ state, moved, events, gained }`.                                                 | **Ready** for Race. For VS, needs a pure `injectJunk(state, count)` helper and junk-tile decay inside `move()`.                                                            |
| **RNG / Seeding**            | `src/rng.js` implements a deterministic 32-bit `mulberry32` PRNG with O(1) seekable `nth(seed, n)`. `state` stores `seed` and `rngCalls`; `Math.random()` is only called in `randomSeed()` when no seed is supplied.          | **Ready.** Passing the room `seed` into `createGame({ seed })` guarantees identical opening boards and deterministic spawn streams.                                        |
| **Game Modes & Sizes**       | `src/hex.js` & `src/main.js` support Signature Hex (`mode: 'hex'`, `RADII = [1, 2, 3, 4]` → 7/19/37/61 cells, 6 dirs) and Classic 4×4 (`mode: 'classic'`, `CLASSIC_SIZE = 4` → 16 cells, 4 dirs).                             | **Ready.** Both modes work identically in multiplayer; `r=1` (7 cells) is best excluded or warned for VS since 1–2 junk tiles can immediately fill the board.              |
| **URL Settings**             | `src/urlSettings.js` + `src/main.js` manage `?classic=1` (or `?mode=classic`), `?r=1..4`, `?base=hex                                                                                                                          | dec`, and `?seed=<hex>`. `urlSettings.write()` preserves unrelated params (`?room=`, `?theme=`). Line 85 already sets `bypassWelcome = ... \|\| rawUrlParams.has('room')`. | **Ready.** Must guard `urlSettings.onNavigate` and `syncUrl()` while in a room so room config stays authoritative. |
| **Local Persistence & Undo** | `src/storage.js` saves `0x800:state:*` and `0x800:best:*`; `src/main.js` keeps a 10-step `history` undo stack (`UNDO_DEPTH = 10`).                                                                                            | **Gap:** Multiplayer runs must skip `store.saveState()` / `store.loadState()` resume and disable `undo()` (`pad.setUndoEnabled(false)`).                                   |
| **Renderer & UI**            | `src/render.js` renders DOM tiles via CSS variables; `src/ui.js` manages overlays (`welcome`, `win`, `over`, `pause`, `help`) and `#log`. No local 2P or AI hooks exist.                                                      | **Gap:** Needs a compact rival strip HUD, VS attack-queue badge, and `[data-v="junk"]` tile styling.                                                                       |
| **CSP, Origin & Bar**        | `index.html` loads `/js/game-bar.js` (`defer`) and has no restrictive `<meta http-equiv="Content-Security-Policy">`. `styles.css` already applies `--cognotik-bar-height`, `--cognotik-safe-left`, and `--cognotik-safe-top`. | **Ready.** Same-origin `/api/mp/*` and `/ws/mp/*` require zero CSP or CORS changes.                                                                                        |

---

## 3. Multiplayer Modes & Rules

### Mode 1: `race` — Seeded Race to `0x800` (Default)

- **Setup:** 2–6 players join via invite link. Host starts the match (`match:start`), locking room settings (`mode`, `radius`, `seed`) and triggering a 3-second countdown overlay before unlocking input.
- **Rules:** Undo is disabled. Every player runs the same `seed`, `mode`, and `radius`. Local `state.elapsedMs` starts at countdown end.
- **Win Condition:** First player whose `move()` emits `{ type: 'win' }` (building `0x800` / `2048`) broadcasts `match:win` with `claimKey: "match:win"` (first-writer-wins). Other players may finish or stop; if all players emit `player:over` before anyone hits `0x800`, highest `score` wins (tiebreakers: highest tile → fewest `moves` → lowest `elapsedMs`).

### Mode 2: `vs` — Hex Battle (Parallel Attack)

- **Setup:** Same as `race`, recommended for Hex `r2`–`r4` or Classic `4×4`.
- **Attack Rules:** When `move()` produces one or more `merge` events, compute outgoing junk from the highest merge value created on that move:
  - `0x40` (64) → **1 junk tile** sent to the current score leader (or the other player in 2P).
  - `0x80` (128) → **1 junk tile** sent to **all** living opponents.
  - `0x100` (256) or higher → **2 junk tiles** sent to **all** living opponents.
- **Counter & Drop Mechanics:** Incoming `attack:junk` events accumulate in `pendingJunk` (displayed as a pulsing warning pill). Merging `0x40+` cancels 1 queued junk tile per outgoing attack point before emitting any surplus. At the end of a player's next valid move, up to 2 queued junk tiles spawn onto random empty cells as **Junk Tiles** (`{ id, value: 0, junk: true, ttl: 3, q, r }`). Junk tiles slide with the board, cannot merge, and shatter automatically after 3 moves (`ttl` decrements each valid move).
- **Win Condition:** Last living player (`!state.over`) wins, OR first player to build `0x800` claims immediate victory via `claimKey: "match:win"`.

---

## 4. Room Settings, Determinism & URL Format

### `getSettings()` Schema

```js
getSettings: () => ({
  mode: activeClassic ? 'classic' : 'hex', // 'hex' | 'classic'
  radius: activeClassic ? CLASSIC_SIZE : activeRadius, // 1 | 2 | 3 | 4
});
```

_Note:_ `hexScore` (`?base=`) and `theme` are intentionally omitted from room settings so each player keeps their preferred HEX/DEC notation and ThemeCAD palette.

### Determinism & Fairness

- The server generates a room `seed` (`u64`); `0x800` reduces it to a 32-bit unsigned integer (`seed >>> 0`) and passes it to `createGame({ radius, mode, seed })`.
- Because `src/rng.js` uses `nth(seed, rngCalls++)`, every player receives the **exact same two starting tiles** and identical spawn rolls (`SPAWN_TWO_CHANCE = 0.1`) at each `rngCalls` index.
- In `vs` mode, junk placement draws from a separate deterministic stream `nth((seed ^ 0x9e3779b9) >>> 0, junkCalls++)` so incoming attacks never perturb a player's normal tile spawn sequence.

### Example Share URL

```text
https://games.cognotik.com/games/0x800/?r=2&room=k4x9m2-7p2q8r
https://games.cognotik.com/games/0x800/?classic=1&room=k4x9m2-7p2q8r
```

---

## 5. Event Bus Protocol

All rooms use `turnMode: false`. Payloads stay well under the 4 KB frame limit (< 200 bytes each) and well below the 10 events/sec rate limit.

| `type`          | Direction          | `claimKey` / `turnMode`          | Payload JSON                                                                      | Rate / Frequency                                         |
| :-------------- | :----------------- | :------------------------------- | :-------------------------------------------------------------------------------- | :------------------------------------------------------- |
| `match:start`   | Host → All         | `claimKey: "start:<round>"`      | `{ "round": 1, "seed": 305419896, "startAt": 1765396515000 }`                     | Once per round                                           |
| `player:status` | Any → All          | `null`                           | `{ "score": 1420, "maxTile": 128, "moves": 64, "cellsUsed": 12, "over": false }`  | Throttled ≤ 1 Hz (or on new `maxTile`)                   |
| `attack:junk`   | Any → Target / All | `null`                           | `{ "count": 1, "fromTile": 64, "targetId": "u_9a2b" }` (`null` = all rivals)      | Discrete on `0x40+` merge (~0.1–0.3/s)                   |
| `player:over`   | Any → All          | `claimKey: "over:<round>:<uid>"` | `{ "round": 1, "score": 4820, "maxTile": 512, "moves": 210, "elapsedMs": 94000 }` | Once per player per round                                |
| `match:win`     | Any → All          | `claimKey: "win:<round>"`        | `{ "round": 1, "score": 12480, "moves": 388, "elapsedMs": 142000 }`               | Once per round (first-writer-wins; duplicates get `409`) |
| `match:rematch` | Host → All         | `claimKey: "rematch:<round>"`    | `{ "round": 2, "seed": 987654321 }`                                               | Optional between rounds                                  |

**Reconnect & Replay (`?since=seq`):**

- On socket reconnect, the SDK replays missed events from the server's 500-event ring buffer.
- The client tracks `lastSeq` and replays `match:start`, `player:status`, `player:over`, and `match:win` idempotently into the rival roster map.
- For `attack:junk` events replayed during a brief disconnect, attacks with `ev.seq > lastAppliedAttackSeq` are capped at `MAX_QUEUED_JUNK = 4` so a reconnecting player is not instantly overwhelmed.

---

## 6. Client Integration Plan

### Files to Modify / Add

1. **`games/0x800/src/game.js`**:
   - Add optional `junk: true, ttl: number` support to `Tile`: in `move()`, prevent `junk` tiles from merging (`!top.tile.junk && !tile.junk`), decrement `ttl` on surviving junk tiles, and filter out `ttl <= 0` with `{ type: 'shatter', id }` events.
   - Export pure `injectJunk(state, count, junkSeed, junkCalls)` helper that places `value: 0, junk: true, ttl: 3` tiles on empty cells.
2. **`games/0x800/src/render.js` & `games/0x800/styles.css`**:
   - Handle `t.junk` in `Renderer.setValue()` (`dataset.v = 'junk'`, label `'×'` + subtle TTL dots) and style `.tile[data-v="junk"]` using existing ThemeCAD tokens (`--color-danger`, `--color-surface-3`, `--fg`).
   - Add `.mp-strip` (compact horizontal rival cards placed in `.app` between `.meta` and `.stage`, keeping `.top`'s `--cognotik-safe-left` / `--cognotik-safe-top` clearance untouched) and `.mp-junk-badge` using `--panel`, `--panel-fg`, `--accent`, and `--gold`.
3. **`games/0x800/src/multiplayer.js` (new ~120-line adapter)** & **`games/0x800/src/main.js`**:
   - Wire `registerGame` when `window.CognotikMultiplayer` is present; guard `persist()`, `undo()`, `switchMode()`, `switchRadius()`, and `newGame()` when `mp.inRoom` is true.

### `registerGame` Integration Sketch (`src/multiplayer.js`)

```js
export function initMultiplayer(hooks) {
  const mp = window.CognotikMultiplayer;
  if (!mp) return null;

  let round = 0;
  let lastStatusAt = 0;

  mp.registerGame({
    gameId: '0x800',
    modes: [
      { id: 'race', label: 'Seeded Race', minPlayers: 2, maxPlayers: 6 },
      { id: 'vs', label: 'Hex Battle (VS)', minPlayers: 2, maxPlayers: 6 },
    ],
    getSettings: () => hooks.getSettings(),
    applyRoomConfig: ({ settings, seed, mode, isHost }) => {
      round = 1;
      hooks.enterRoom({
        boardMode: settings.mode,
        radius: settings.radius,
        seed: seed >>> 0,
        mpMode: mode,
        isHost,
      });
    },
    onPresence: (players) => hooks.renderRivals(players),
    onEvent: (ev) => {
      if (ev.type === 'match:start') hooks.startCountdown(ev.payload);
      if (ev.type === 'player:status') hooks.updateRival(ev.senderId, ev.payload);
      if (ev.type === 'attack:junk' && ev.senderId !== mp.selfId) {
        if (!ev.payload.targetId || ev.payload.targetId === mp.selfId) {
          hooks.queueJunk(ev.payload.count, ev.senderId);
        }
      }
      if (ev.type === 'player:over') hooks.markRivalOver(ev.senderId, ev.payload);
      if (ev.type === 'match:win') hooks.showMatchResult(ev.senderId, ev.payload);
    },
  });

  return {
    onMoveResult(state, events) {
      const maxTile = Math.max(0, ...state.tiles.map((t) => t.value));
      const now = Date.now();
      if (
        now - lastStatusAt >= 1000 ||
        events.some((e) => e.type === 'merge' && e.value === maxTile)
      ) {
        lastStatusAt = now;
        mp.send('player:status', {
          score: state.score,
          maxTile,
          moves: state.moves,
          cellsUsed: state.tiles.length,
          over: state.over,
        });
      }
      if (hooks.isVsMode()) {
        const bestMerge = Math.max(
          0,
          ...events.filter((e) => e.type === 'merge').map((e) => e.value)
        );
        const junkCount = bestMerge >= 0x100 ? 2 : bestMerge >= 0x40 ? 1 : 0;
        if (junkCount > 0) {
          const net = hooks.counterPendingJunk(junkCount);
          if (net > 0) {
            mp.send('attack:junk', {
              count: net,
              fromTile: bestMerge,
              targetId: bestMerge === 0x40 ? hooks.pickTargetId() : null,
            });
          }
        }
      }
      if (events.some((e) => e.type === 'win')) {
        mp.send(
          'match:win',
          { round, score: state.score, moves: state.moves, elapsedMs: state.elapsedMs },
          { claimKey: `win:${round}` }
        );
      } else if (state.over) {
        mp.send(
          'player:over',
          { round, score: state.score, maxTile, moves: state.moves, elapsedMs: state.elapsedMs },
          { claimKey: `over:${round}:${mp.selfId}` }
        );
      }
    },
  };
}
```

---

## 7. Edge Cases & Verification

### Edge Cases

- **Simultaneous `0x800` Win:** Both clients send `match:win` with `claimKey: "win:<round>"`. The server accepts the first and returns `409` to the second; both clients render the same winner from the single broadcast event.
- **Disconnect / Tab Background:** `player:status` pauses while hidden; on return, `?since=seq` replays missed events. If a player disconnects for > 30s (presence timeout), they are marked `disconnected` in the rival strip and excluded from `vs` last-standing checks so remaining players aren't stuck.
- **Host Leaves:** Because the server owns room state and `match:start` is already broadcast, an active match continues uninterrupted. Between rounds, the SDK promotes the lowest-seat connected player to host so they can trigger `match:rematch`.
- **Single-Player Offline Isolation:** When `?room=` is absent and the user hasn't opened Multiplayer in `<cognotik-game-bar>`, `js/multiplayer.js` is never loaded, `window.CognotikMultiplayer` is undefined, and `0x800` runs 100% offline with full `localStorage` auto-save and undo.

### 2-Player Playwright E2E Verification Plan

Extend `games/0x800/e2e/` with a `multiplayer.spec.ts` targeting a local Rust relay (`cargo run`) + static server:

1. **Two isolated browser contexts (`ctxA`, `ctxB`)** seeded with test OAuth cookies (`uid: u_alice`, `uid: u_bob`).
2. **Room creation & deterministic start:** `ctxA` hosts a `race` room (`r=2`), copies the `?r=2&room=...` URL, and `ctxB` navigates to it. Assert `welcome` overlay is bypassed (`bypassWelcome`), both pages display the exact same `#seed` text, and both boards have identical initial tile `[data-v]` + `--tx`/`--ty` positions.
3. **Undo disabled & live telemetry:** Host starts match; both players press `KeyD`, `KeyC`, `KeyA`. Assert `#pad` undo button is disabled (`KeyU` is a no-op), `localStorage['0x800:state:r2']` is untouched, and each player's `.mp-strip` reflects the opponent's updated score within 1.5s.
4. **VS junk attack & reconnect replay:** Repeat in `vs` mode; inject a `0x40` merge on `ctxA` (or trigger via test hook), assert `ctxB` receives `.mp-junk-badge` and spawns a `[data-v="junk"]` tile on its next move, then disappears after 3 moves. Briefly close/reopen `ctxB`'s WebSocket and assert missed `player:status` events replay cleanly via `?since=seq`.
5. **Atomic win race:** Trigger `match:win` simultaneously from both contexts and assert both UIs converge on the single server-acknowledged winner.
