// Lumen Maze — a lantern-lit labyrinth.
// Keyboard (arrows / WASD), mouse click-to-move (BFS path, auto-walked), and an
// on-screen directional pad. A run is timed and counted; exploration is the share
// of the maze visited, shown live and on the minimap that fills as you go.
// Three embers hide in dead ends: finding them is the explorer's game.
// ?seed=N fixes the maze. ?shot=start|play|end&seed=N stages a deterministic
// scene for screenshots (same seed, same maze, same picture every time).
import { generateMaze, solve, deadEndsReachable, step, DIRS, distanceField } from './maze.js';
import { hashSeed } from './rng.js';
import { drawBoard, drawMinimap } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // null in normal play

const DIFFS = {
  apprentice: { cols: 15, rows: 15, label: 'Apprentice · 15×15' },
  adept: { cols: 21, rows: 21, label: 'Adept · 21×21' },
  master: { cols: 31, rows: 31, label: 'Master · 31×31' },
};

const state = {
  diff: 'adept',
  seed: 0,
  maze: null,
  player: { x: 0, y: 0 },
  start: { x: 0, y: 0 },
  exit: { x: 0, y: 0 },
  visited: new Set(),
  embers: [],
  embersGot: 0,
  moves: 0,
  startedAt: null,
  elapsed: 0,
  won: false,
  best: null, // { ms, moves } from localStorage, per difficulty
  pulse: 0,
  autoPath: [], // directions queued by click-to-move
  autoTimer: null,
};

const board = $('board');
const bctx = board.getContext('2d');
const mini = $('minimap');
const mctx = mini.getContext('2d');

function fmt(ms) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function loadBest() {
  try {
    state.best = JSON.parse(localStorage.getItem('lumen-maze-best-' + state.diff) || 'null');
  } catch { state.best = null; }
}
function saveBest() {
  try {
    localStorage.setItem('lumen-maze-best-' + state.diff, JSON.stringify(state.best));
  } catch { /* private mode: best time just lives for the session */ }
}

function newMaze(seed) {
  const d = DIFFS[state.diff];
  state.seed = seed ?? Math.floor(Math.random() * 0xffffffff);
  state.maze = generateMaze(d.cols, d.rows, state.seed);
  state.start = { x: 0, y: 0 };
  state.exit = { x: d.cols - 1, y: d.rows - 1 };
  state.player = { ...state.start };
  state.visited = new Set(['0,0']);
  state.moves = 0;
  state.elapsed = 0;
  state.startedAt = null;
  state.won = false;
  state.autoPath = [];
  stopAuto();
  // Three embers in far dead ends (farthest from the exit, so they reward detours),
  // each reachable without passing through the exit, so all can be found pre-win.
  const dist = distanceField(state.maze, state.exit.x, state.exit.y);
  const ends = deadEndsReachable(state.maze, 0, 0, state.exit.x, state.exit.y)
    .sort((a, b) => dist[b.x][b.y] - dist[a.x][a.y]);
  state.embers = ends.slice(0, 3).map((e) => ({ ...e, taken: false }));
  state.embersGot = 0;
  loadBest();
  $('win').hidden = true;
  $('seedline').textContent = 'Seed ' + state.seed + ' · ' + d.label;
  updateHud();
  draw();
}

function exploredPct() {
  return Math.round((state.visited.size / (state.maze.cols * state.maze.rows)) * 100);
}

function updateHud() {
  $('time').textContent = fmt(state.elapsed);
  $('moves').textContent = String(state.moves);
  $('explore').textContent = exploredPct() + '%';
  $('embers').textContent = state.embersGot + ' / ' + state.embers.length;
  $('best').textContent = state.best ? fmt(state.best.ms) : '—';
  $('diff').value = state.diff;
}

function markVisited() {
  state.visited.add(state.player.x + ',' + state.player.y);
  const ember = state.embers.find((e) => !e.taken && e.x === state.player.x && e.y === state.player.y);
  if (ember) {
    ember.taken = true;
    state.embersGot++;
    sfx.ember();
  }
  if (state.player.x === state.exit.x && state.player.y === state.exit.y) win();
}

function move(dir) {
  if (state.won) return;
  if (state.startedAt === null) state.startedAt = performance.now() - state.elapsed;
  const next = step(state.maze, state.player.x, state.player.y, dir);
  if (!next.moved) { sfx.bump(); return; }
  state.player = { x: next.x, y: next.y };
  state.moves++;
  sfx.step();
  markVisited();
  updateHud();
  draw();
}

function win() {
  state.won = true;
  stopAuto();
  sfx.win();
  const better = !state.best || state.elapsed < state.best.ms;
  if (better) {
    state.best = { ms: state.elapsed, moves: state.moves };
    saveBest();
  }
  $('win-time').textContent = fmt(state.elapsed);
  $('win-moves').textContent = String(state.moves);
  $('win-explore').textContent = exploredPct() + '%';
  $('win-embers').textContent = state.embersGot + ' / ' + state.embers.length;
  const stars = state.embersGot === state.embers.length ? '★★★' : state.embersGot === 2 ? '★★☆' : state.embersGot === 1 ? '★☆☆' : '☆☆☆';
  $('win-stars').textContent = stars + (better ? ' · New best!' : '');
  $('win').hidden = false;
  updateHud();
  draw();
}

// Click-to-move: BFS to the clicked cell, then walk it step by step.
function clickToMove(cx, cy) {
  if (state.won) return;
  const path = solve(state.maze, state.player.x, state.player.y, cx, cy);
  if (!path || !path.length) return;
  state.autoPath = path;
  stopAuto();
  state.autoTimer = setInterval(() => {
    if (!state.autoPath.length || state.won) { stopAuto(); return; }
    move(state.autoPath.shift());
  }, 110);
}
function stopAuto() {
  if (state.autoTimer) { clearInterval(state.autoTimer); state.autoTimer = null; }
}

function boardCell(ev) {
  const rect = board.getBoundingClientRect();
  const scaleX = board.width / rect.width, scaleY = board.height / rect.height;
  const mx = (ev.clientX - rect.left) * scaleX, my = (ev.clientY - rect.top) * scaleY;
  const cell = Math.min(board.width / state.maze.cols, board.height / state.maze.rows);
  const ox = (board.width - cell * state.maze.cols) / 2;
  const oy = (board.height - cell * state.maze.rows) / 2;
  const x = Math.floor((mx - ox) / cell), y = Math.floor((my - oy) / cell);
  if (x < 0 || x >= state.maze.cols || y < 0 || y >= state.maze.rows) return null;
  return { x, y };
}

function draw() {
  drawBoard(bctx, board.width, board.height, state);
  drawMinimap(mctx, mini.width, mini.height, state);
}

function resize() {
  const box = $('stage').getBoundingClientRect();
  const size = Math.max(320, Math.min(box.width, box.height));
  board.width = size; board.height = size;
  draw();
}

// ---- input ----
const KEYMAP = {
  ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
};
document.addEventListener('keydown', (ev) => {
  if (ev.code in KEYMAP) {
    ev.preventDefault();
    stopAuto();
    move(KEYMAP[ev.code]);
  } else if (ev.code === 'KeyR') newMaze();
  else if (ev.code === 'KeyN') newMaze();
});
board.addEventListener('click', (ev) => {
  const cell = boardCell(ev);
  if (!cell) return;
  // Clicking next to the player steps there at once; further away walks the path.
  const dx = cell.x - state.player.x, dy = cell.y - state.player.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    const d = DIRS.findIndex((v) => v.dx === dx && v.dy === dy);
    stopAuto();
    move(d);
  } else {
    clickToMove(cell.x, cell.y);
  }
});
document.querySelectorAll('#pad button').forEach((b) => {
  b.addEventListener('click', () => {
    stopAuto();
    move(Number(b.dataset.dir));
  });
});
$('newmaze').addEventListener('click', () => newMaze());
$('diff').addEventListener('change', (ev) => { state.diff = ev.target.value; newMaze(); });
$('mute').addEventListener('click', () => {
  setMuted(!isMuted());
  $('mute').textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
});
$('win-again').addEventListener('click', () => newMaze());
$('win-same').addEventListener('click', () => newMaze(state.seed));
window.addEventListener('resize', resize);

// ---- clock & pulse ----
setInterval(() => {
  state.pulse = (state.pulse + 0.008) % 1;
  if (state.startedAt !== null && !state.won) {
    state.elapsed = performance.now() - state.startedAt;
    $('time').textContent = fmt(state.elapsed);
  }
  draw();
}, 100);

// ---- deterministic screenshot staging ----
function stageShot() {
  if (!SHOT) return;
  const seed = params.get('seed') ? hashSeed(params.get('seed')) : 20261212;
  // Shortest path from the player to a cell that does NOT pass through the exit
  // (unless the exit is the target): a detour to an ember must not win the game.
  const safePathTo = (to) => {
    const dirs = solve(state.maze, state.player.x, state.player.y, to.x, to.y) || [];
    let x = state.player.x, y = state.player.y;
    for (const d of dirs) {
      const n = step(state.maze, x, y, d);
      x = n.x; y = n.y;
      if (x === state.exit.x && y === state.exit.y && !(to.x === state.exit.x && to.y === state.exit.y)) return null;
    }
    return dirs;
  };
  const walkPath = (dirs) => {
    for (const d of dirs) {
      const next = step(state.maze, state.player.x, state.player.y, d);
      if (!next.moved) break;
      state.player = { x: next.x, y: next.y };
      state.moves++;
      markVisited();
      if (state.won) break;
    }
  };
  if (SHOT === 'start') {
    newMaze(seed);
  } else if (SHOT === 'play') {
    newMaze(seed);
    // Walk part of the solution path, then detour to collect one ember in full:
    // a mid-run board with a lit trail, one ember found, clock running.
    const path = solve(state.maze, 0, 0, state.exit.x, state.exit.y);
    const walk = Math.floor(path.length * 0.55);
    state.startedAt = performance.now() - 47000;
    state.elapsed = 47000;
    walkPath(path.slice(0, walk));
    if (!state.won) {
      const ember = state.embers.find((e) => !e.taken && safePathTo(e));
      if (ember) walkPath(safePathTo(ember));
    }
    state.startedAt = performance.now() - state.elapsed;
    updateHud();
  } else if (SHOT === 'end') {
    newMaze(seed);
    // Win by way of one ember: start -> a safe ember -> exit, so the win card
    // shows a star earned and a trail on the map.
    state.startedAt = performance.now() - 97000;
    state.elapsed = 97000;
    const ember = state.embers.find((e) => safePathTo(e));
    if (ember) walkPath(safePathTo(ember));
    if (!state.won) walkPath(solve(state.maze, state.player.x, state.player.y, state.exit.x, state.exit.y) || []);
    updateHud();
  }
  draw();
}

// ---- boot ----
newMaze(params.get('seed') ? hashSeed(params.get('seed')) : undefined);
resize();
stageShot();
