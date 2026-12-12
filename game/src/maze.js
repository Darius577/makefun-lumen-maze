// Maze generation, solving and movement. Pure logic, no DOM.
// A maze is a grid of cells; walls live between cells. generate() carves a perfect
// maze (every cell reachable, exactly one path between any two cells) with the
// recursive-backtracker algorithm, so every maze is always winnable.
import { mulberry32, shuffle } from './rng.js';

export const DIRS = [
  { dx: 0, dy: -1, name: 'up' },
  { dx: 1, dy: 0, name: 'right' },
  { dx: 0, dy: 1, name: 'down' },
  { dx: -1, dy: 0, name: 'left' },
];

// Wall bit per direction, indexed to match DIRS: up=1, right=2, down=4, left=8.
const WALL = [1, 2, 4, 8];
const OPP = [2, 3, 0, 1]; // opposite direction index

export function generateMaze(cols, rows, seed) {
  const rng = mulberry32(seed);
  // walls[x][y]: bitmask of walls around the cell.
  const walls = Array.from({ length: cols }, () => new Array(rows).fill(15));
  const seen = Array.from({ length: cols }, () => new Array(rows).fill(false));
  const stack = [[0, 0]];
  seen[0][0] = true;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (let d = 0; d < 4; d++) {
      const nx = cx + DIRS[d].dx, ny = cy + DIRS[d].dy;
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !seen[nx][ny]) options.push(d);
    }
    if (!options.length) { stack.pop(); continue; }
    const d = shuffle(options, rng)[0];
    const nx = cx + DIRS[d].dx, ny = cy + DIRS[d].dy;
    walls[cx][cy] &= ~WALL[d];
    walls[nx][ny] &= ~WALL[OPP[d]];
    seen[nx][ny] = true;
    stack.push([nx, ny]);
  }
  return { cols, rows, seed, walls };
}

export function canMove(maze, x, y, d) {
  if (x < 0 || x >= maze.cols || y < 0 || y >= maze.rows) return false;
  return (maze.walls[x][y] & WALL[d]) === 0;
}

// Step from (x, y) in direction d; returns the new cell, or the same cell if walled.
export function step(maze, x, y, d) {
  if (!canMove(maze, x, y, d)) return { x, y, moved: false };
  return { x: x + DIRS[d].dx, y: y + DIRS[d].dy, moved: true };
}

// Breadth-first shortest path from start to goal. Returns an array of direction
// indexes, or null when unreachable (never happens for a generated maze).
export function solve(maze, sx, sy, gx, gy) {
  const prev = Array.from({ length: maze.cols }, () => new Array(maze.rows).fill(-1));
  const queue = [[sx, sy]];
  prev[sx][sy] = -2;
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === gx && y === gy) break;
    for (let d = 0; d < 4; d++) {
      if (!canMove(maze, x, y, d)) continue;
      const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy;
      if (prev[nx][ny] !== -1) continue;
      prev[nx][ny] = d;
      queue.push([nx, ny]);
    }
  }
  if (prev[gx][gy] === -1) return null;
  const path = [];
  let [x, y] = [gx, gy];
  while (!(x === sx && y === sy)) {
    const d = prev[x][y];
    path.unshift(d);
    x -= DIRS[d].dx; y -= DIRS[d].dy;
  }
  return path;
}

// Dead ends (cells with exactly one open side), excluding start and goal:
// good spots for optional pickups, since reaching them means real exploring.
export function deadEnds(maze, sx, sy, gx, gy) {
  const out = [];
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      if ((x === sx && y === sy) || (x === gx && y === gy)) continue;
      let open = 0;
      for (let d = 0; d < 4; d++) if (canMove(maze, x, y, d)) open++;
      if (open === 1) out.push({ x, y });
    }
  }
  return out;
}

// Dead ends reachable from the start WITHOUT passing through the goal cell:
// pickups must be collectible before the run ends, so an ember never hides
// behind the exit. Falls back to every dead end when fewer than three qualify.
export function deadEndsReachable(maze, sx, sy, gx, gy) {
  const open = new Set([sx + ',' + sy]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    for (let d = 0; d < 4; d++) {
      if (!canMove(maze, x, y, d)) continue;
      const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy;
      if ((nx === gx && ny === gy) || open.has(nx + ',' + ny)) continue;
      open.add(nx + ',' + ny);
      queue.push([nx, ny]);
    }
  }
  const all = deadEnds(maze, sx, sy, gx, gy);
  const reach = all.filter((e) => open.has(e.x + ',' + e.y));
  return reach.length >= 3 ? reach : all;
}

// Distance (in steps) from every cell to the goal, for the hint glow.
export function distanceField(maze, gx, gy) {
  const dist = Array.from({ length: maze.cols }, () => new Array(maze.rows).fill(-1));
  const queue = [[gx, gy]];
  dist[gx][gy] = 0;
  while (queue.length) {
    const [x, y] = queue.shift();
    for (let d = 0; d < 4; d++) {
      if (!canMove(maze, x, y, d)) continue;
      const nx = x + DIRS[d].dx, ny = y + DIRS[d].dy;
      if (dist[nx][ny] !== -1) continue;
      dist[nx][ny] = dist[x][y] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}
