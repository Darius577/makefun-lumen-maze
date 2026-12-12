// The maze itself: generation, paths, embers and the step-by-step rules.
// DOM-free on purpose, so the same code runs in the browser and in test.mjs.
import { mulberry32, randInt } from './rng.js';

// Walls are one bit per side: 1 = top, 2 = right, 4 = bottom, 8 = left.
export const WALL_TOP = 1;
export const WALL_RIGHT = 2;
export const WALL_BOTTOM = 4;
export const WALL_LEFT = 8;
export const ALL_WALLS = 15;

export const DIRECTIONS = [
  { dx: 0, dy: -1, wall: WALL_TOP, opposite: WALL_BOTTOM },
  { dx: 1, dy: 0, wall: WALL_RIGHT, opposite: WALL_LEFT },
  { dx: 0, dy: 1, wall: WALL_BOTTOM, opposite: WALL_TOP },
  { dx: -1, dy: 0, wall: WALL_LEFT, opposite: WALL_RIGHT },
];

export const DIFFICULTIES = [
  { id: 'easy', label: 'Easy', cols: 15, rows: 15 },
  { id: 'medium', label: 'Medium', cols: 21, rows: 21 },
  { id: 'hard', label: 'Hard', cols: 31, rows: 31 },
];

export function difficultyById(id) {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0];
}

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

/** True when the wall between (x, y) and the neighbour in `dir` is open. */
export function canStep(maze, x, y, dir) {
  if (!inBounds(maze, x, y)) return false;
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  if (!inBounds(maze, nx, ny)) return false;
  return (maze.walls[cellIndex(maze, x, y)] & dir.wall) === 0;
}

function carve(maze, x, y, dir) {
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  maze.walls[cellIndex(maze, x, y)] &= ~dir.wall;
  maze.walls[cellIndex(maze, nx, ny)] &= ~dir.opposite;
}

/**
 * Breadth-first search from (sx, sy). `avoid` is an optional cell index the
 * search never enters (used to keep ember routes clear of the exit).
 * Returns { dist: Int32Array (-1 = unreached), prev: Int32Array }.
 */
export function bfs(maze, sx, sy, avoid = -1) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const prev = new Int32Array(maze.cols * maze.rows).fill(-1);
  const start = cellIndex(maze, sx, sy);
  if (start === avoid) return { dist, prev };
  dist[start] = 0;
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    const cx = cur % maze.cols;
    const cy = Math.floor(cur / maze.cols);
    for (const dir of DIRECTIONS) {
      if (!canStep(maze, cx, cy, dir)) continue;
      const ni = cellIndex(maze, cx + dir.dx, cy + dir.dy);
      if (ni === avoid || dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  return { dist, prev };
}

/** The shortest path as a list of {x, y} cells, start excluded, or null. */
export function findPath(maze, from, to, avoid = -1) {
  const { dist, prev } = bfs(maze, from.x, from.y, avoid);
  const target = cellIndex(maze, to.x, to.y);
  if (dist[target] === -1) return null;
  const path = [];
  let cur = target;
  while (cur !== cellIndex(maze, from.x, from.y)) {
    path.push({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
    cur = prev[cur];
  }
  path.reverse();
  return path;
}

/** Build a perfect maze with the recursive backtracker, driven by `seed`. */
export function createMaze(cols, rows, seed) {
  const rng = mulberry32(seed >>> 0);
  const walls = new Uint8Array(cols * rows).fill(ALL_WALLS);
  const maze = { cols, rows, seed: seed >>> 0, walls, start: { x: 0, y: 0 }, exit: { x: 0, y: 0 }, embers: [] };
  const seen = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  seen[0] = 1;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRECTIONS.filter((dir) => {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[cellIndex(maze, nx, ny)];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[randInt(rng, options.length)];
    carve(maze, cell.x, cell.y, dir);
    const next = { x: cell.x + dir.dx, y: cell.y + dir.dy };
    seen[cellIndex(maze, next.x, next.y)] = 1;
    stack.push(next);
  }

  // The exit is the cell farthest from the start doorway.
  const { dist } = bfs(maze, 0, 0);
  let exit = { x: 0, y: 0 };
  let best = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const d = dist[cellIndex(maze, x, y)];
      if (d > best) {
        best = d;
        exit = { x, y };
      }
    }
  }
  maze.exit = exit;

  // Three embers hide in far dead ends, each reachable WITHOUT passing
  // through the exit cell (an ember behind the gate could never be collected
  // before winning). Dead ends are cells with exactly one open side.
  const exitIndex = cellIndex(maze, exit.x, exit.y);
  const clear = bfs(maze, 0, 0, exitIndex);
  const deadEnds = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const idx = cellIndex(maze, x, y);
      if (idx === exitIndex || clear.dist[idx] === -1) continue;
      const open = DIRECTIONS.filter((dir) => canStep(maze, x, y, dir)).length;
      if (open === 1) deadEnds.push({ x, y, d: clear.dist[idx] });
    }
  }
  deadEnds.sort((a, b) => b.d - a.d || a.y - b.y || a.x - b.x);
  const embers = deadEnds.slice(0, 3).map(({ x, y }) => ({ x, y }));
  if (embers.length < 3) {
    // Extremely small mazes may not have three far dead ends: fall back to
    // the farthest reachable cells that are not the start or the exit.
    const rest = [];
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const idx = cellIndex(maze, x, y);
        if (idx === exitIndex || idx === 0 || clear.dist[idx] === -1) continue;
        if (embers.some((e) => e.x === x && e.y === y)) continue;
        rest.push({ x, y, d: clear.dist[idx] });
      }
    }
    rest.sort((a, b) => b.d - a.d || a.y - b.y || a.x - b.x);
    while (embers.length < 3 && rest.length > 0) embers.push(rest.shift());
  }
  maze.embers = embers;
  return maze;
}

export const EVENT_NONE = 0;
export const EVENT_EMBER = 1;
export const EVENT_WIN = 2;
export const EVENT_BUMP = 4;

/** A live run through a maze: position, visited cells, moves and embers. */
export function createGame(maze) {
  return {
    maze,
    x: maze.start.x,
    y: maze.start.y,
    visited: new Set([cellIndex(maze, maze.start.x, maze.start.y)]),
    moves: 0,
    collected: new Set(),
    startedAt: null,
    finishedAt: null,
    won: false,
  };
}

/** How much of the maze the lantern has lit, 0..100. */
export function exploredPercent(game) {
  return (game.visited.size / (game.maze.cols * game.maze.rows)) * 100;
}

/** Stars for the win card: one for escaping, one for all three embers, one for lighting half the maze. */
export function starsFor(game) {
  let stars = 1;
  if (game.collected.size >= game.maze.embers.length) stars += 1;
  if (exploredPercent(game) >= 50) stars += 1;
  return stars;
}

/**
 * One step in direction (dx, dy). Returns an EVENT_* bitmask. The clock
 * starts on the first real step and stops when the player reaches the exit.
 */
export function step(game, dx, dy, nowMs = 0) {
  if (game.won) return EVENT_NONE;
  const dir = DIRECTIONS.find((d) => d.dx === dx && d.dy === dy);
  if (!dir || !canStep(game.maze, game.x, game.y, dir)) return EVENT_BUMP;
  if (game.startedAt === null) game.startedAt = nowMs;
  game.x += dx;
  game.y += dy;
  game.moves += 1;
  game.visited.add(cellIndex(game.maze, game.x, game.y));
  let event = EVENT_NONE;
  const emberIndex = game.maze.embers.findIndex((e) => e.x === game.x && e.y === game.y);
  if (emberIndex !== -1 && !game.collected.has(emberIndex)) {
    game.collected.add(emberIndex);
    event |= EVENT_EMBER;
  }
  if (game.x === game.maze.exit.x && game.y === game.maze.exit.y) {
    game.won = true;
    game.finishedAt = nowMs;
    event |= EVENT_WIN;
  }
  return event;
}

/** Elapsed run time in ms (frozen at the win once the run is over). */
export function elapsedMs(game, nowMs = 0) {
  if (game.startedAt === null) return 0;
  if (game.finishedAt !== null) return game.finishedAt - game.startedAt;
  return Math.max(0, nowMs - game.startedAt);
}
