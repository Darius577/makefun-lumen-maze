// Keyboard and pointer input: arrows/WASD to walk, click a cell to walk there
// along the shortest path, and the on-screen pad for mouse-only play.
import { findPath } from './maze.js';

export const ACTION_CONFIRM = 1;
export const ACTION_NEW = 2;
export const ACTION_REPLAY = 4;
export const ACTION_MUTE = 8;

const KEY_DIRECTIONS = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyW: { dx: 0, dy: -1 },
  KeyS: { dx: 0, dy: 1 },
  KeyA: { dx: -1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
};

/**
 * `callbacks` gets: onStep(dx, dy), onPath(cells), onAction(ACTION_*),
 * cellAt(clientX, clientY) is supplied by the renderer so a click maps to a
 * maze cell. Returns { destroy }.
 */
export function createInput(canvas, callbacks) {
  let held = null;

  function onKeyDown(event) {
    if (event.repeat) return;
    const dir = KEY_DIRECTIONS[event.code];
    if (dir) {
      event.preventDefault();
      held = dir;
      callbacks.onStep(dir.dx, dir.dy);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      callbacks.onAction(ACTION_CONFIRM);
    } else if (event.code === 'KeyN') callbacks.onAction(ACTION_NEW);
    else if (event.code === 'KeyR') callbacks.onAction(ACTION_REPLAY);
    else if (event.code === 'KeyM') callbacks.onAction(ACTION_MUTE);
  }

  function onKeyUp(event) {
    if (held && KEY_DIRECTIONS[event.code] === held) held = null;
  }

  function onPointerDown(event) {
    const cell = callbacks.cellAt(event.clientX, event.clientY);
    if (!cell) return;
    const path = findPath(callbacks.game().maze, { x: callbacks.game().x, y: callbacks.game().y }, cell);
    if (path && path.length > 0) callbacks.onPath(path);
  }

  function bindPad() {
    document.querySelectorAll('[data-pad]').forEach((button) => {
      button.addEventListener('click', () => {
        const dir = KEY_DIRECTIONS[button.dataset.pad];
        if (dir) callbacks.onStep(dir.dx, dir.dy);
      });
    });
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  bindPad();

  return {
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
    },
  };
}
