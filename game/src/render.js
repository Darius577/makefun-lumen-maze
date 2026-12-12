// Painting the lantern-lit maze: the board, the breathing exit gate, the
// embers, the player's halo, and the minimap that fills in as you explore.
import { WALL_TOP, WALL_RIGHT, WALL_BOTTOM, WALL_LEFT, cellIndex } from './maze.js';

const FLOOR_DARK = '#141922';
const FLOOR_LIT = '#2a2113';
const WALL_COLOR = '#7d5f33';
const WALL_HI = '#a8874f';
const GATE_COLOR = '#3ddc84';
const EMBER_COLOR = '#ff9a3c';
const PLAYER_HALO = 'rgba(255, 190, 90, 0.30)';

/**
 * `view` is { game, screen, nowMs, path }. `nowMs` drives the gate's
 * breathing glow and the ember flicker; pass a fixed value for a still shot.
 */
export function createRenderer(canvas, minimap) {
  const ctx = canvas.getContext('2d');
  const mapCtx = minimap.getContext('2d');
  let layout = null;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    const mapRect = minimap.getBoundingClientRect();
    minimap.width = Math.max(1, Math.round(mapRect.width * dpr));
    minimap.height = Math.max(1, Math.round(mapRect.height * dpr));
  }

  function computeLayout(game) {
    const w = canvas.width;
    const h = canvas.height;
    const cell = Math.floor(Math.min(w / game.maze.cols, h / game.maze.rows));
    const ox = Math.floor((w - cell * game.maze.cols) / 2);
    const oy = Math.floor((h - cell * game.maze.rows) / 2);
    layout = { cell, ox, oy, w, h };
    return layout;
  }

  function drawGate(l, exit, nowMs) {
    const cx = l.ox + exit.x * l.cell + l.cell / 2;
    const cy = l.oy + exit.y * l.cell + l.cell / 2;
    const breathe = 0.55 + 0.35 * Math.sin(nowMs / 380);
    const glow = ctx.createRadialGradient(cx, cy, l.cell * 0.1, cx, cy, l.cell * 1.15);
    glow.addColorStop(0, `rgba(61, 220, 132, ${0.5 * breathe})`);
    glow.addColorStop(1, 'rgba(61, 220, 132, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - l.cell * 1.2, cy - l.cell * 1.2, l.cell * 2.4, l.cell * 2.4);
    const pad = l.cell * 0.18;
    ctx.strokeStyle = GATE_COLOR;
    ctx.lineWidth = Math.max(2, l.cell * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(l.ox + exit.x * l.cell + pad, l.oy + (exit.y + 1) * l.cell - pad * 0.4);
    ctx.lineTo(l.ox + exit.x * l.cell + pad, l.oy + exit.y * l.cell + l.cell * 0.32);
    ctx.quadraticCurveTo(cx, l.oy + exit.y * l.cell + pad * 0.2, l.ox + (exit.x + 1) * l.cell - pad, l.oy + exit.y * l.cell + l.cell * 0.32);
    ctx.lineTo(l.ox + (exit.x + 1) * l.cell - pad, l.oy + (exit.y + 1) * l.cell - pad * 0.4);
    ctx.stroke();
  }

  function drawEmber(l, ember, index, nowMs, collected) {
    if (collected) return;
    const cx = l.ox + ember.x * l.cell + l.cell / 2;
    const cy = l.oy + ember.y * l.cell + l.cell / 2;
    const flicker = 0.7 + 0.3 * Math.sin(nowMs / 240 + index * 1.7);
    const r = l.cell * 0.22;
    const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 3.2);
    glow.addColorStop(0, `rgba(255, 154, 60, ${0.55 * flicker})`);
    glow.addColorStop(1, 'rgba(255, 154, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - r * 3.4, cy - r * 3.4, r * 6.8, r * 6.8);
    ctx.fillStyle = EMBER_COLOR;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe6bf';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(l, game, nowMs) {
    const cx = l.ox + game.x * l.cell + l.cell / 2;
    const cy = l.oy + game.y * l.cell + l.cell / 2;
    const haloR = l.cell * 1.7;
    const halo = ctx.createRadialGradient(cx, cy, l.cell * 0.1, cx, cy, haloR);
    halo.addColorStop(0, PLAYER_HALO);
    halo.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - haloR, cy - haloR, haloR * 2, haloR * 2);
    const flicker = 0.9 + 0.1 * Math.sin(nowMs / 170);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(cx, cy, l.cell * 0.3 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4d12';
    ctx.lineWidth = Math.max(1.5, l.cell * 0.05);
    ctx.beginPath();
    ctx.arc(cx, cy, l.cell * 0.3 * flicker, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawBoard(game, nowMs, path) {
    const maze = game.maze;
    const l = computeLayout(game);
    ctx.fillStyle = '#0a0d13';
    ctx.fillRect(0, 0, l.w, l.h);

    // Floors: lit where the lantern has been, dark where it has not.
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        const lit = game.visited.has(cellIndex(maze, x, y));
        ctx.fillStyle = lit ? FLOOR_LIT : FLOOR_DARK;
        ctx.fillRect(l.ox + x * l.cell, l.oy + y * l.cell, l.cell, l.cell);
      }
    }

    // Click-to-move path preview, dotted amber.
    if (path && path.length > 0) {
      ctx.strokeStyle = 'rgba(255, 200, 110, 0.75)';
      ctx.lineWidth = Math.max(2, l.cell * 0.08);
      ctx.setLineDash([2, l.cell * 0.22]);
      ctx.beginPath();
      ctx.moveTo(l.ox + game.x * l.cell + l.cell / 2, l.oy + game.y * l.cell + l.cell / 2);
      for (const cell of path) {
        ctx.lineTo(l.ox + cell.x * l.cell + l.cell / 2, l.oy + cell.y * l.cell + l.cell / 2);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Walls, drawn as warm stone bars with a lighter top edge.
    ctx.lineCap = 'square';
    const thick = Math.max(2, Math.round(l.cell * 0.14));
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        const walls = maze.walls[cellIndex(maze, x, y)];
        const px = l.ox + x * l.cell;
        const py = l.oy + y * l.cell;
        ctx.strokeStyle = WALL_COLOR;
        ctx.lineWidth = thick;
        if (walls & WALL_TOP) {
          ctx.beginPath();
          ctx.moveTo(px - thick / 2, py);
          ctx.lineTo(px + l.cell + thick / 2, py);
          ctx.stroke();
        }
        if (walls & WALL_LEFT) {
          ctx.beginPath();
          ctx.moveTo(px, py - thick / 2);
          ctx.lineTo(px, py + l.cell + thick / 2);
          ctx.stroke();
        }
        if (x === maze.cols - 1 && walls & WALL_RIGHT) {
          ctx.beginPath();
          ctx.moveTo(px + l.cell, py - thick / 2);
          ctx.lineTo(px + l.cell, py + l.cell + thick / 2);
          ctx.stroke();
        }
        if (y === maze.rows - 1 && walls & WALL_BOTTOM) {
          ctx.beginPath();
          ctx.moveTo(px - thick / 2, py + l.cell);
          ctx.lineTo(px + l.cell + thick / 2, py + l.cell);
          ctx.stroke();
        }
      }
    }
    // A faint highlight along the top of every wall, for depth.
    ctx.strokeStyle = WALL_HI;
    ctx.lineWidth = Math.max(1, Math.round(l.cell * 0.04));
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        const walls = maze.walls[cellIndex(maze, x, y)];
        const px = l.ox + x * l.cell;
        const py = l.oy + y * l.cell;
        if (walls & WALL_TOP) {
          ctx.beginPath();
          ctx.moveTo(px, py + thick / 2 + 1);
          ctx.lineTo(px + l.cell, py + thick / 2 + 1);
          ctx.stroke();
        }
      }
    }

    // Start doorway: a pale threshold at the entrance cell.
    ctx.fillStyle = 'rgba(240, 220, 170, 0.55)';
    ctx.fillRect(l.ox + maze.start.x * l.cell + l.cell * 0.2, l.oy + maze.start.y * l.cell + l.cell * 0.78, l.cell * 0.6, Math.max(2, l.cell * 0.08));

    drawGate(l, maze.exit, nowMs);
    maze.embers.forEach((ember, i) => drawEmber(l, ember, i, nowMs, game.collected.has(i)));
    drawPlayer(l, game, nowMs);

    // A whisper of darkness at the board's edge, so the lantern feels lit.
    const vignette = ctx.createRadialGradient(l.w / 2, l.h / 2, Math.min(l.w, l.h) * 0.35, l.w / 2, l.h / 2, Math.max(l.w, l.h) * 0.72);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, l.w, l.h);
  }

  function drawMinimap(game) {
    const maze = game.maze;
    const w = minimap.width;
    const h = minimap.height;
    const cell = Math.min(w / maze.cols, h / maze.rows);
    const ox = (w - cell * maze.cols) / 2;
    const oy = (h - cell * maze.rows) / 2;
    mapCtx.fillStyle = '#0d1117';
    mapCtx.fillRect(0, 0, w, h);
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        mapCtx.fillStyle = game.visited.has(cellIndex(maze, x, y)) ? '#c98a2e' : '#202634';
        mapCtx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
    mapCtx.fillStyle = GATE_COLOR;
    mapCtx.fillRect(ox + maze.exit.x * cell, oy + maze.exit.y * cell, Math.ceil(cell), Math.ceil(cell));
    mapCtx.fillStyle = EMBER_COLOR;
    for (let i = 0; i < maze.embers.length; i += 1) {
      if (game.collected.has(i)) continue;
      const e = maze.embers[i];
      mapCtx.fillRect(ox + e.x * cell, oy + e.y * cell, Math.ceil(cell), Math.ceil(cell));
    }
    mapCtx.fillStyle = '#ffffff';
    mapCtx.beginPath();
    mapCtx.arc(ox + (game.x + 0.5) * cell, oy + (game.y + 0.5) * cell, Math.max(2, cell * 0.7), 0, Math.PI * 2);
    mapCtx.fill();
  }

  return {
    resize,
    draw(view) {
      resize();
      drawBoard(view.game, view.nowMs, view.path);
      drawMinimap(view.game);
      if (view.screen === 'title') {
        ctx.fillStyle = 'rgba(5, 7, 10, 0.45)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    },
    /** Map a pointer position on the canvas to a maze cell, or null. */
    cellAt(clientX, clientY) {
      if (!layout) return null;
      const rect = canvas.getBoundingClientRect();
      const dpr = canvas.width / Math.max(1, rect.width);
      const px = (clientX - rect.left) * dpr;
      const py = (clientY - rect.top) * dpr;
      const x = Math.floor((px - layout.ox) / layout.cell);
      const y = Math.floor((py - layout.oy) / layout.cell);
      return { x, y };
    },
  };
}
