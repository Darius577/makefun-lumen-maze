// Boot and the one loop: the maze is drawn every frame, the header clock
// ticks while a run is live, and the auto-walk queue advances one cell at a
// time. The game moves between three screens: title, play and win.
//
// ?seed=N fixes the maze. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import {
  DIFFICULTIES,
  EVENT_BUMP,
  EVENT_EMBER,
  EVENT_WIN,
  createGame,
  createMaze,
  difficultyById,
  elapsedMs,
  exploredPercent,
  starsFor,
  step,
} from './maze.js';
import { seedFrom } from './rng.js';
import { createRenderer } from './render.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_NEW, ACTION_REPLAY, createInput } from './input.js';
import { createAudio } from './audio.js';
import { SHOT_NOW_MS, stageShot } from './shots.js';

/** Milliseconds between auto-walk steps on a click-to-move path. */
const WALK_MS = 110;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : seedFrom(`${Date.now()}-${Math.random()}`);
const diffParam = params.get('diff') ?? 'easy';

const canvas = document.getElementById('board');
const minimap = document.getElementById('minimap');
const status = document.getElementById('status');
const clockEl = document.getElementById('clock');
const movesEl = document.getElementById('moves');
const exploredEl = document.getElementById('explored');
const embersEl = document.getElementById('embers');
const bestEl = document.getElementById('best');
const titleCard = document.getElementById('title-card');
const winCard = document.getElementById('win-card');
const muteButton = document.getElementById('mute');
const newButton = document.getElementById('new-maze');
const replayButton = document.getElementById('replay');
const startButton = document.getElementById('start');
const againButton = document.getElementById('again');

const audio = createAudio();
const renderer = createRenderer(canvas, minimap);

function bestKey(diffId) {
  return `lumen-maze-best-${diffId}`;
}

function readBest(diffId) {
  try {
    const value = Number.parseInt(window.localStorage.getItem(bestKey(diffId)) ?? '', 10);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function saveBest(diffId, ms) {
  try {
    window.localStorage.setItem(bestKey(diffId), String(ms));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function runShot(name) {
  const difficulty = difficultyById(diffParam);
  const maze = createMaze(difficulty.cols, difficulty.rows, seed);
  const scene = stageShot(name, maze, SHOT_NOW_MS);
  clockEl.textContent = formatTime(scene.elapsedMs);
  movesEl.textContent = String(scene.game.moves);
  exploredEl.textContent = `${Math.floor(exploredPercent(scene.game))}%`;
  embersEl.textContent = `${scene.game.collected.size}/${scene.game.maze.embers.length}`;
  const best = readBest(difficulty.id);
  bestEl.textContent = best === null ? '--:--' : formatTime(best);
  if (scene.screen === 'win') showWin(scene.game, scene.elapsedMs);
  let painted = 0;
  function paint() {
    renderer.draw({ game: scene.game, screen: scene.screen, nowMs: SHOT_NOW_MS, path: [] });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function showWin(game, elapsed) {
  document.getElementById('win-time').textContent = formatTime(elapsed);
  document.getElementById('win-moves').textContent = String(game.moves);
  document.getElementById('win-explored').textContent = `${Math.floor(exploredPercent(game))}%`;
  document.getElementById('win-embers').textContent = `${game.collected.size}/${game.maze.embers.length}`;
  const stars = starsFor(game);
  document.getElementById('win-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  winCard.hidden = false;
}

function runGame() {
  let difficulty = difficultyById(diffParam);
  let game = createGame(createMaze(difficulty.cols, difficulty.rows, seed));
  let screen = 'title';
  let path = [];
  let lastWalk = 0;
  let best = readBest(difficulty.id);

  function announce(message) {
    status.textContent = message;
  }

  function refreshHeader(nowMs) {
    clockEl.textContent = formatTime(elapsedMs(game, nowMs));
    movesEl.textContent = String(game.moves);
    exploredEl.textContent = `${Math.floor(exploredPercent(game))}%`;
    embersEl.textContent = `${game.collected.size}/${game.maze.embers.length}`;
    bestEl.textContent = best === null ? '--:--' : formatTime(best);
  }

  function newMaze(newSeed) {
    const mazeSeed = newSeed ?? seedFrom(`${Date.now()}-${Math.random()}`);
    game = createGame(createMaze(difficulty.cols, difficulty.rows, mazeSeed));
    path = [];
    screen = 'play';
    titleCard.hidden = true;
    winCard.hidden = true;
    refreshHeader(performance.now());
    announce(`New ${difficulty.label} maze. Find the green gate.`);
  }

  function replayMaze() {
    game = createGame(createMaze(difficulty.cols, difficulty.rows, game.maze.seed));
    path = [];
    screen = 'play';
    titleCard.hidden = true;
    winCard.hidden = true;
    refreshHeader(performance.now());
    announce(`Replaying seed ${game.maze.seed}. Same maze, fresh run.`);
  }

  function setDifficulty(id) {
    difficulty = difficultyById(id);
    best = readBest(difficulty.id);
    document.querySelectorAll('[data-diff]').forEach((button) => {
      button.classList.toggle('active', button.dataset.diff === difficulty.id);
    });
    newMaze();
  }

  function endRun(nowMs) {
    screen = 'win';
    const elapsed = elapsedMs(game, nowMs);
    if (best === null || elapsed < best) {
      best = elapsed;
      saveBest(difficulty.id, elapsed);
    }
    audio.win();
    showWin(game, elapsed);
    announce(`You escaped in ${formatTime(elapsed)} with ${game.moves} moves and ${game.collected.size} embers.`);
  }

  function doStep(dx, dy, nowMs) {
    if (screen !== 'play') return;
    audio.unlock();
    path = [];
    const event = step(game, dx, dy, nowMs);
    if (event & EVENT_BUMP) {
      audio.bump();
      return;
    }
    audio.step();
    if (event & EVENT_EMBER) {
      audio.ember();
      announce(`Ember ${game.collected.size} of ${game.maze.embers.length}.`);
    }
    if (event & EVENT_WIN) endRun(nowMs);
    refreshHeader(nowMs);
  }

  const input = createInput(canvas, {
    game: () => game,
    cellAt: (x, y) => {
      const cell = renderer.cellAt(x, y);
      if (!cell) return null;
      const maze = game.maze;
      if (cell.x < 0 || cell.y < 0 || cell.x >= maze.cols || cell.y >= maze.rows) return null;
      return cell;
    },
    onStep: (dx, dy) => doStep(dx, dy, performance.now()),
    onPath: (cells) => {
      if (screen === 'play') {
        path = cells;
        lastWalk = performance.now();
      }
    },
    onAction: (action) => {
      audio.unlock();
      if (action & ACTION_CONFIRM && screen === 'title') newMaze();
      else if (action & ACTION_NEW) newMaze();
      else if (action & ACTION_REPLAY) replayMaze();
      else if (action & ACTION_MUTE) toggleMute();
    },
  });
  void input;

  function toggleMute() {
    audio.setMuted(!audio.muted);
    muteButton.textContent = audio.muted ? '🔇 Sound off' : '🔊 Sound on';
    muteButton.setAttribute('aria-pressed', String(!audio.muted));
  }

  document.querySelectorAll('[data-diff]').forEach((button) => {
    button.addEventListener('click', () => {
      audio.unlock();
      setDifficulty(button.dataset.diff);
    });
    button.classList.toggle('active', button.dataset.diff === difficulty.id);
  });
  newButton.addEventListener('click', () => newMaze());
  replayButton.addEventListener('click', () => replayMaze());
  muteButton.addEventListener('click', () => toggleMute());
  startButton.addEventListener('click', () => {
    audio.unlock();
    newMaze();
  });
  againButton.addEventListener('click', () => {
    audio.unlock();
    newMaze();
  });
  titleCard.hidden = false;

  document.addEventListener('visibilitychange', () => {
    // Leaving the tab stops the auto-walk queue; the clock keeps honest time.
    if (document.hidden) path = [];
  });

  function frame(now) {
    requestAnimationFrame(frame);
    if (screen === 'play' && path.length > 0 && now - lastWalk >= WALK_MS) {
      const next = path.shift();
      doStep(next.x - game.x, next.y - game.y, now);
      lastWalk = now;
    }
    renderer.draw({ game, screen, nowMs: now, path });
    refreshHeader(now);
  }

  announce('Lumen Maze. Pick a difficulty and press Start, then find the green gate.');
  refreshHeader(performance.now());
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
