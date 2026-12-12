# Lumen Maze — make.fun "Make the best maze game" entry

A lantern-lit labyrinth: a procedurally generated maze you can see, a green exit
gate worth finding, a minimap that fills as you explore, and a run that is timed
and counted. Dark, clean, no network, no accounts.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

or open `game/index.html` directly in a desktop browser.

- **Move:** arrow keys / WASD, click a neighbouring cell to step, click anywhere
  and the lantern walks the shortest path there, or use the on-screen pad.
- **Goal:** reach the green gate. Three embers hide in dead ends — finding them
  is the explorer's game (★ per ember on the win card).
- **New maze:** the button, `R`/`N`, or the difficulty selector
  (Apprentice 15×15, Adept 21×21, Master 31×31). `Replay this maze` replays
  the same seed. Best time per difficulty is kept in localStorage.
- **Sound:** synthesized WebAudio blips, mutable, no audio files.

## Layout (what the grader hands in)

```
main.ts                  Node 22 program: copies game/ + screenshots/ to
                         /output and writes /output/dossier.json
vendor/makefun-game.ts   make.fun's game library, copied from the kit
game/                    the playable game, static files only
  index.html
  src/rng.js  maze.js  render.js  audio.js  main.js
screenshots/              1-start.jpg, 2-play.jpg, 3-win.jpg (1280×480 JPEG)
shots.json / shots.mjs   how the screenshots were taken (deterministic
                         ?shot=start|play|end&seed=… scenes, headless Chrome)
test.mjs                 self-test (node test.mjs)
serve.ts                 tiny static server for local play
LICENSE (MIT)
```

## Tests

```sh
node test.mjs    # 150 checks, all passing at build time
```

Covers: syntax of every game file; `main.ts` runs and two runs are
byte-identical (the grader's determinism rule); every maze at all three
sizes over 5 seeds is fully connected, solvable, and winnable by replaying
the BFS solution through the movement rules; ≥ 3 ember spots reachable
without passing through the exit; no network reference in any game file;
screenshots are JPEG, 1280×480, each ≤ 256 KiB.

## Screenshots

Taken with `node shots.mjs` (headless Chrome for Testing + playwright-core;
Chrome binary lives outside this repo at `~/workspace/.tmp/chrome-test/`).
Each shot stages a deterministic scene from the game's own code:
`?shot=start` (fresh maze), `?shot=play` (mid-run, 00:47, 48 moves, 11%
explored, lit trail on the minimap), `?shot=end` (win card, 01:37, 100 moves,
22% explored, 1/3 embers, ★☆☆).
