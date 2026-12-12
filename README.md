# makefun-lumen-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Darius577/makefun-lumen-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Darius577/makefun-lumen-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lumen Maze — a lantern-lit labyrinth

Night has swallowed the labyrinth. Carry your lantern from the doorway to the
green gate, and gather the three lost embers glowing in the far dead ends.

Made for the make.fun bounty **"Make the best maze game"**
(`best-maze-game-20261212-1200`).

## How to play

- **Goal:** reach the green gate. The gate breathes — you can't miss it.
- **Embers:** three orange flames hide in far dead ends. Each one is
  reachable without crossing the gate, so collect them before you escape.
- **Explore:** the map in the sidebar fills in amber everywhere your lantern
  has been. The header shows your explored percentage live.
- **Difficulties:** Easy 15×15, Medium 21×21, Hard 31×31. Every maze is
  procedurally generated from a seed (recursive backtracker), so no two runs
  are alike — unless you hit **Replay seed** to run the same maze again.
- **Timed and counted:** the clock starts on your first step; your best time
  per difficulty is kept in localStorage. The win card shows time, moves,
  explored percentage, embers, and stars (escape + all embers + half explored).

## Controls

- **Arrows / WASD** — walk one cell.
- **Click a cell** — the lantern walks the shortest path there by itself.
- **On-screen pad** — mouse-only walking.
- **N** new maze · **R** replay this seed · **M** mute · **Enter** start.

## Sound

All effects are synthesized live with WebAudio (footsteps, a bump, an ember
chime, a win arpeggio). There are no audio files and no network requests:
the game is plain static files and plays fully offline in a desktop browser.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

## Layout

- `game/index.html` — the page (inline CSS, no external assets).
- `game/src/rng.js` — mulberry32 seeded random numbers.
- `game/src/maze.js` — maze generation, paths, embers, and the step rules.
- `game/src/render.js` — board, gate, embers, lantern halo, minimap.
- `game/src/input.js` — keyboard, click-to-move, on-screen pad.
- `game/src/audio.js` — synthesized WebAudio effects.
- `game/src/shots.js` — the deterministic `?shot=` screenshot scenes.
- `game/src/main.js` — boot, screens, timer, best times, auto-walk loop.
- `main.ts` — the make.fun entry program (copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json`).
- `test.mjs` — the checks: `node test.mjs`.
- `shots.mjs` — takes the three screenshots with headless Chrome.

## Screenshots

`?shot=start`, `?shot=play` and `?shot=end` stage deterministic scenes of a
real run (same seed, same frame, every time) — see `shots.json`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
