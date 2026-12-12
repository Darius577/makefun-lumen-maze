// Canvas rendering for Lumen Maze. Dark slate board, amber lantern player,
// emerald exit gate, ember pickups. Draws the whole maze (it is meant to be seen)
// and tints visited cells so the player's trail — the map filling in — is visible.
import { DIRS } from './maze.js';

const C = {
  bg: '#0b0e14',
  floor: '#121826',
  floorVisited: '#1a2236',
  wall: '#3b4a68',
  wallHi: '#5b7196',
  grid: '#0e1320',
  player: '#ffb347',
  playerCore: '#fff3d6',
  exit: '#34d399',
  exitGlow: 'rgba(52, 211, 153, 0.35)',
  ember: '#ff7a3c',
  trail: 'rgba(255, 179, 71, 0.16)',
  start: '#7dd3fc',
};

// Draw the maze board. state: { maze, visited:Set("x,y"), player:{x,y},
// embers:[{x,y,taken}], exit:{x,y}, start:{x,y}, pulse (0..1), hintDist }
export function drawBoard(ctx, W, H, state) {
  const { maze } = state;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  const cell = Math.min(W / maze.cols, H / maze.rows);
  const ox = (W - cell * maze.cols) / 2;
  const oy = (H - cell * maze.rows) / 2;
  const px = (x) => ox + x * cell;
  const py = (y) => oy + y * cell;

  // Floors: visited cells glow faintly warmer — the map filling in as you explore.
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      ctx.fillStyle = state.visited.has(x + ',' + y) ? C.floorVisited : C.floor;
      ctx.fillRect(px(x) + 0.5, py(y) + 0.5, cell - 1, cell - 1);
    }
  }

  // Walls, with a lighter top edge so the labyrinth reads at a glance.
  ctx.lineCap = 'square';
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      const w = maze.walls[x][y];
      ctx.strokeStyle = C.wall;
      ctx.lineWidth = Math.max(2, cell * 0.09);
      if (w & 1) line(ctx, px(x), py(y), px(x + 1), py(y));
      if (w & 2) line(ctx, px(x + 1), py(y), px(x + 1), py(y + 1));
      if (w & 4) line(ctx, px(x), py(y + 1), px(x + 1), py(y + 1));
      if (w & 8) line(ctx, px(x), py(y), px(x), py(y + 1));
    }
  }

  // Start marker: a small cyan doorway.
  drawDoor(ctx, px(state.start.x) + cell / 2, py(state.start.y) + cell / 2, cell * 0.32, C.start);

  // Exit gate: emerald arch with a slow breathing glow.
  const ex = px(state.exit.x) + cell / 2, ey = py(state.exit.y) + cell / 2;
  const glow = 0.55 + 0.45 * Math.sin(state.pulse * Math.PI * 2);
  const gr = ctx.createRadialGradient(ex, ey, cell * 0.1, ex, ey, cell * (0.9 + 0.25 * glow));
  gr.addColorStop(0, C.exitGlow);
  gr.addColorStop(1, 'rgba(52, 211, 153, 0)');
  ctx.fillStyle = gr;
  ctx.fillRect(ex - cell, ey - cell, cell * 2, cell * 2);
  drawDoor(ctx, ex, ey, cell * 0.34, C.exit);

  // Embers: little flames in dead ends, worth the detour.
  for (const e of state.embers) {
    if (e.taken) continue;
    const cx = px(e.x) + cell / 2, cy = py(e.y) + cell / 2;
    const flick = 0.8 + 0.2 * Math.sin(state.pulse * Math.PI * 2 + e.x + e.y);
    ctx.fillStyle = C.ember;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.16 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 210, 140, 0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.07 * flick, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player: a lantern — warm halo, amber body, bright core.
  const pcx = px(state.player.x) + cell / 2, pcy = py(state.player.y) + cell / 2;
  const halo = ctx.createRadialGradient(pcx, pcy, cell * 0.05, pcx, pcy, cell * 0.85);
  halo.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
  halo.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(pcx - cell, pcy - cell, cell * 2, cell * 2);
  ctx.fillStyle = C.player;
  ctx.beginPath();
  ctx.arc(pcx, pcy, cell * 0.30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.playerCore;
  ctx.beginPath();
  ctx.arc(pcx, pcy, cell * 0.14, 0, Math.PI * 2);
  ctx.fill();

  return { cell, ox, oy };
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// A small doorway glyph: two posts and an arch.
function drawDoor(ctx, cx, cy, r, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.22);
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.25, r * 0.62, Math.PI, 0);
  ctx.moveTo(cx - r * 0.62, cy + r * 0.25);
  ctx.lineTo(cx - r * 0.62, cy + r * 0.85);
  ctx.moveTo(cx + r * 0.62, cy + r * 0.25);
  ctx.lineTo(cx + r * 0.62, cy + r * 0.85);
  ctx.stroke();
}

// Minimap: the whole maze as a thumbnail; visited cells lit, the rest dark —
// the map that fills as you go.
export function drawMinimap(ctx, W, H, state) {
  const { maze } = state;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0a0d13';
  ctx.fillRect(0, 0, W, H);
  const cell = Math.min(W / maze.cols, H / maze.rows);
  const ox = (W - cell * maze.cols) / 2;
  const oy = (H - cell * maze.rows) / 2;
  for (let x = 0; x < maze.cols; x++) {
    for (let y = 0; y < maze.rows; y++) {
      if (!state.visited.has(x + ',' + y)) continue;
      ctx.fillStyle = '#5b7196';
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  ctx.fillStyle = C.exit;
  ctx.fillRect(ox + state.exit.x * cell, oy + state.exit.y * cell, Math.ceil(cell), Math.ceil(cell));
  ctx.fillStyle = C.player;
  ctx.beginPath();
  ctx.arc(ox + (state.player.x + 0.5) * cell, oy + (state.player.y + 0.5) * cell, Math.max(2.5, cell * 0.7), 0, Math.PI * 2);
  ctx.fill();
}

export { C };
