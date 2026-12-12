// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh maze for a fixed number of steps, so the frame
// is what a short game really looks like and the same seed always gives the
// same frame. Ember detours never walk through the exit: the win card must
// appear exactly once, in the end scene.
import { EVENT_WIN, createGame, findPath, step } from './maze.js';

/** Walk `path` (a list of cells) through the game, one step at a time. */
function walkPath(game, path, nowMs) {
  let event = 0;
  let x = game.x;
  let y = game.y;
  for (const cell of path) {
    event |= step(game, cell.x - x, cell.y - y, nowMs);
    x = cell.x;
    y = cell.y;
    if (game.won) break;
  }
  return event;
}

/** The shortest exit-avoiding route from the player to the nearest ember. */
function nearestEmberPath(game) {
  const maze = game.maze;
  const exitIndex = maze.exit.y * maze.cols + maze.exit.x;
  let best = null;
  for (let i = 0; i < maze.embers.length; i += 1) {
    if (game.collected.has(i)) continue;
    const path = findPath(maze, { x: game.x, y: game.y }, maze.embers[i], exitIndex);
    if (path && (best === null || path.length < best.length)) best = path;
  }
  return best;
}

/**
 * Set `game` to the named scene and return the screen to draw over it, the
 * fixed clock reading to show, and the staged move count. `nowMs` is the
 * fake clock the steps are stamped with.
 */
export function stageShot(name, maze, nowMs) {
  const game = createGame(maze);
  if (name !== 'play' && name !== 'end') {
    return { game, screen: 'play', elapsedMs: 0 };
  }
  const solution = findPath(maze, maze.start, maze.exit) ?? [];
  if (name === 'play') {
    // Walk just under half the solution, then duck off to the nearest ember
    // (without crossing the gate) and stop there, mid-run.
    const halfway = walkPath(game, solution.slice(0, Math.floor(solution.length * 0.45)), nowMs);
    void halfway;
    const detour = nearestEmberPath(game);
    if (detour) walkPath(game, detour, nowMs);
    return { game, screen: 'play', elapsedMs: 47000 };
  }
  // End: collect one ember first (exit-avoiding), then walk the gate.
  const detour = nearestEmberPath(game);
  if (detour) walkPath(game, detour, nowMs);
  const rest = findPath(maze, { x: game.x, y: game.y }, maze.exit);
  if (rest) walkPath(game, rest, nowMs);
  return { game, screen: game.won ? 'win' : 'play', elapsedMs: game.won ? 97000 : 47000 };
}

/** The scene's staged clock: play shows 00:47, the win shows 01:37. */
export const SHOT_NOW_MS = 1200;
