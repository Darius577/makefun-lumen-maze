# Lumen Maze — build notes

## Bounty, as verified live 2026-12-12 ~08:10 CST (API, 968 competitions scanned)

- **Slug:** `best-maze-game-20261212-1200`
- **Title:** Make the best maze game
- **Reward:** $100 USDC, 50 paid places (1st $20, 2nd $11, 3rd $7, 4th $5, 5th $3,
  6th–14th $2, 15th–50th $1). Escrow funded on Solana, $100 locked.
- **Deadline:** 2026-12-13T12:00:00Z = **2026-12-13 20:00 Beijing**
- **Entries at verification:** 0
- **Category:** Games; skills JavaScript, Game design, HTML5
- **Published at:** 2026-12-12T12:00:00Z (= 2026-12-12 20:00 Beijing). Entries run
  24 hours, so the round opens tonight 20:00 Beijing; the repo must be created
  **after the competition opens**, i.e. after 20:00 Beijing today.
- **Harness:** program/v1. Judging is an AI judge comparing entries pairwise by
  screenshots + source outline; places go by win rate (Bradley–Terry point
  estimate). Dev board: 12 games vs house games; final: 3 Swiss rounds + playoff
  among top 40. Top 10 games are hosted on makefun.gg.
- **Full requirements (from the bounty text):** a maze you can see, a way out
  marked or worth finding, a map that fills as you go, a run that is timed and
  counted; original art/sounds/names, never a copy of a commercial game;
  static files, desktop browser, no network request; keyboard and mouse.
- **Deliverables:** public GitHub repo owned by Darius577, created after the
  competition opens, OSI-approved license (MIT here), program at `main.ts`
  (Node 22) in the root; `vendor/makefun-game.ts` copied from the kit unchanged;
  `game/` static files with `index.html` at its root; 3–4 screenshots under
  `screenshots/` (≤ 256 KiB each, 1280×480); `dossier.json` as `buildDossier`
  writes it; the AI coding-agent transcripts of the sessions that built it.
  At most 10 submissions a day, 20 in all; last submission before the deadline
  is the final entry.

## What was built

`~/workspace/makefun/maze-game/` — "Lumen Maze", a dark lantern-lit labyrinth:

- Seeded procedural mazes (recursive backtracker, mulberry32), 3 difficulties
  (15×15 / 21×21 / 31×31), new-maze + replay-same-seed.
- Visible maze, green exit gate with breathing glow, start doorway.
- Exploration: % visited (live in the header), visited cells tinted on the board,
  minimap that fills as you go; 3 embers in far dead ends, each guaranteed
  reachable without passing through the exit (a real bug caught in testing:
  in the first screenshot seed all 3 embers hid behind the exit cell).
- Controls: arrows/WASD, click-to-move (BFS path, auto-walked), on-screen pad.
- Timer, move counter, best time per difficulty (localStorage), win card with
  time / moves / explored / embers / stars.
- Synthesized WebAudio effects, mute toggle. Zero network references, zero
  external assets, zero dependencies.

## Test results (2026-12-12, `node test.mjs`)

**150 passed, 0 failed**, including:

- Syntax of all 5 game JS files; `main.ts` runs under Node 22 and two runs
  write byte-identical `dossier.json` and `game/` (grader determinism rule).
- All 3 sizes × 5 seeds: every cell reachable, BFS solution exists, replaying
  the solution through `step()` lands exactly on the exit (e.g. 31×31 seed 1:
  386-step solution, 40% explored on the winning path).
- Determinism: same seed → identical maze walls.
- ≥ 3 ember spots per maze, each reachable without passing through the exit.
- No network references in `index.html` or game JS.
- Screenshots: 3 JPEGs, 1280×480, 42.5 / 44.8 / 36.4 KiB (cap 256 KiB).

Screenshots are real renders of the game's own code: `shots.mjs` serves
`game/` locally and captures deterministic `?shot=` scenes in headless Chrome
for Testing 140 (playwright-core; binary at `~/workspace/.tmp/chrome-test/`,
outside the entry). Each of the 3 shots was opened and inspected visually:
start (fresh maze, lantern + gate + 3 embers visible), play (mid-run 00:47,
48 moves, 11%, lit minimap trail), win ("YOU ESCAPED", ★☆☆, 01:37, 100 moves,
22%, 1/3 embers). One staging bug was caught visually and fixed: the first
play/win stagings walked through the exit on the way to an ember and showed
the win card twice; ember detours now use exit-avoiding paths.

## Caveats / what still needs the user

1. **Repo creation + submission are NOT done** (per instructions: build only).
   The repo must be created **after 20:00 Beijing today** (competition opens
   2026-12-12T12:00:00Z); deadline is tomorrow 2026-12-13 20:00 Beijing.
2. **Re-copy `vendor/makefun-game.ts` from the fresh maze kit before submitting.**
   This build's copy came from the local Dec-11 roguelike kit starter (same
   generic game library, but the maze kit's copy is authoritative). The fresh
   kit was not downloaded in this session. After re-copying, re-run
   `MAKEFUN_OUTPUT_DIR=out node main.ts` and re-run `node test.mjs` so the
   dossier matches the submitted files.
3. **Transcripts:** the entry is valid only with the AI sessions that built it;
   bundle them at submit time with the kit's `bundle` command (this build ran
   as a background subagent session — confirm which session records the
   submission flow accepts before submitting).
4. **Suggested repo name:** `lumen-maze` (public, under Darius577, MIT).
   Suggested entry title: "Lumen Maze — a lantern-lit labyrinth".
5. `shots.mjs` needs the Chrome binary at `~/workspace/.tmp/chrome-test/`
   (kept outside the entry so the repo stays clean). The bundled
   `/opt/meta-chromium` binary would not start (Hatch WebGL domain policy);
   the stock Chrome for Testing download works.

## Rego desk status (checked 2026-12-12 ~08:20 CST, live desk page)

- **Settled: 10, Open units: 1, Contributors: 7 — unchanged from yesterday.**
- All 10 settled are wave 1: G01-pipeline (w8, Dec 10) + L007, L008, L009,
  L010, L011, L012, L013, L014, L015 (Dec 11). **No wave-2 leaf has settled.**
- L035 resubmission still waits for the first wave-2 settlement; the wave-2
  watch hook stays armed. Nothing was resubmitted.
- Note: the CLI `desk next` call failed in this session (Node fetch is
  proxy-blocked, HTTP 403 on tunnel); the desk page read above is the source.
