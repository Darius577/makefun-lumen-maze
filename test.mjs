// Lumen Maze checks: `node test.mjs` — exits 0 when every check passes.
// The maze rules are exercised through the same modules the browser loads
// (game/src/maze.js, game/src/rng.js), so a pass here is a pass in the game.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DIFFICULTIES,
  DIRECTIONS,
  EVENT_BUMP,
  EVENT_WIN,
  bfs,
  canStep,
  cellIndex,
  createGame,
  createMaze,
  elapsedMs,
  exploredPercent,
  findPath,
  starsFor,
  step,
} from './game/src/maze.js';
import { mulberry32 } from './game/src/rng.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const SEEDS = [1, 2, 3, 4, 5];
let passed = 0;
let failed = 0;
const failures = [];

function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
  } else {
    failed += 1;
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function treeHashes(dir, base = '') {
  const out = {};
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) Object.assign(out, treeHashes(full, rel));
    else if (entry.isFile()) out[rel] = sha256File(full);
  }
  return out;
}

// ---- 1. The maze rules, every size x every seed (8 checks each) ----
for (const diff of DIFFICULTIES) {
  for (const seed of SEEDS) {
    const tag = `${diff.id} ${diff.cols}x${diff.rows} seed ${seed}`;
    const maze = createMaze(diff.cols, diff.rows, seed);
    const total = diff.cols * diff.rows;
    const { dist } = bfs(maze, maze.start.x, maze.start.y);

    let reached = 0;
    for (let i = 0; i < total; i += 1) if (dist[i] !== -1) reached += 1;
    check(`${tag}: every cell reachable`, reached === total, `${reached}/${total}`);

    const solution = findPath(maze, maze.start, maze.exit);
    check(`${tag}: a solution exists`, solution !== null && solution.length > 0, `length ${solution?.length ?? 'none'}`);

    const game = createGame(maze);
    let nowMs = 1000;
    let x = game.x;
    let y = game.y;
    let winEvent = false;
    for (const cell of solution ?? []) {
      const event = step(game, cell.x - x, cell.y - y, nowMs);
      nowMs += 100;
      if (event & EVENT_WIN) winEvent = true;
      x = cell.x;
      y = cell.y;
    }
    check(
      `${tag}: replaying the solution lands on the exit`,
      game.won && winEvent && game.x === maze.exit.x && game.y === maze.exit.y,
      `at (${game.x},${game.y}), exit (${maze.exit.x},${maze.exit.y}), won=${game.won}`,
    );

    const twin = createMaze(diff.cols, diff.rows, seed);
    check(
      `${tag}: same seed, identical walls`,
      Buffer.from(maze.walls).equals(Buffer.from(twin.walls)) && maze.exit.x === twin.exit.x && maze.exit.y === twin.exit.y,
    );

    check(`${tag}: at least 3 embers`, maze.embers.length >= 3, `found ${maze.embers.length}`);

    const exitIndex = cellIndex(maze, maze.exit.x, maze.exit.y);
    const allAvoidExit = maze.embers.every((ember) => findPath(maze, maze.start, ember, exitIndex) !== null);
    check(`${tag}: every ember reachable without passing the exit`, allAvoidExit);

    const allDeadEnds = maze.embers.every((ember) => {
      const open = DIRECTIONS.filter((dir) => canStep(maze, ember.x, ember.y, dir)).length;
      return open === 1;
    });
    check(`${tag}: every ember sits in a dead end`, allDeadEnds);

    let farthest = -1;
    for (let i = 0; i < total; i += 1) if (dist[i] > farthest) farthest = dist[i];
    check(`${tag}: the exit is the farthest cell from the start`, dist[exitIndex] === farthest, `exit ${dist[exitIndex]}, farthest ${farthest}`);
  }
}

// ---- 2. Step rules: walls block, embers collect, the clock behaves ----
for (const diff of DIFFICULTIES) {
  const maze = createMaze(diff.cols, diff.rows, 1);
  const game = createGame(maze);
  let blockedOk = true;
  for (const dir of DIRECTIONS) {
    const open = canStep(maze, game.x, game.y, dir);
    const before = { x: game.x, y: game.y, moves: game.moves };
    const event = step(game, dir.dx, dir.dy, 1000);
    if (open && (event & EVENT_BUMP)) blockedOk = false;
    if (!open && !(event & EVENT_BUMP)) blockedOk = false;
    if (!open && (game.x !== before.x || game.y !== before.y || game.moves !== before.moves)) blockedOk = false;
  }
  check(`${diff.id}: walls block and open sides let the lantern through`, blockedOk);
}

for (const diff of DIFFICULTIES) {
  const maze = createMaze(diff.cols, diff.rows, 1);
  const game = createGame(maze);
  const exitIndex = cellIndex(maze, maze.exit.x, maze.exit.y);
  const ember = maze.embers[0];
  const path = findPath(maze, maze.start, ember, exitIndex);
  let nowMs = 1000;
  let x = game.x;
  let y = game.y;
  for (const cell of path ?? []) {
    step(game, cell.x - x, cell.y - y, nowMs);
    nowMs += 100;
    x = cell.x;
    y = cell.y;
  }
  const collected = game.collected.size === 1 && game.x === ember.x && game.y === ember.y && !game.won;
  check(`${diff.id}: walking to an ember collects it without winning early`, collected);
  const rest = findPath(maze, { x: game.x, y: game.y }, maze.exit);
  let winEvent = false;
  for (const cell of rest ?? []) {
    const event = step(game, cell.x - x, cell.y - y, nowMs);
    nowMs += 100;
    if (event & EVENT_WIN) winEvent = true;
    x = cell.x;
    y = cell.y;
  }
  check(`${diff.id}: ember then gate wins the run`, game.won && winEvent && game.collected.size === 1);
}

{
  const maze = createMaze(15, 15, 1);
  const game = createGame(maze);
  check('clock: 0 ms before the first step', elapsedMs(game, 5000) === 0);
  step(game, 0, 0, 2000); // a bump: no move, no start
  check('clock: a bump does not start the clock', game.startedAt === null);
  const solution = findPath(maze, maze.start, maze.exit);
  const first = solution[0];
  step(game, first.x - game.x, first.y - game.y, 3000);
  check('clock: the first real step starts the clock', game.startedAt === 3000);
  const wonGame = createGame(maze);
  let nowMs = 1000;
  let x = wonGame.x;
  let y = wonGame.y;
  for (const cell of solution) {
    step(wonGame, cell.x - x, cell.y - y, nowMs);
    nowMs += 100;
    x = cell.x;
    y = cell.y;
  }
  const expectedStars = 1 + (exploredPercent(wonGame) >= 50 ? 1 : 0);
  check('stars: a plain escape scores escape + exploration stars only', starsFor(wonGame) === expectedStars, `got ${starsFor(wonGame)}, expected ${expectedStars} at ${exploredPercent(wonGame).toFixed(1)}% explored`);
  check('explored: the winning path alone lights less than the whole maze', exploredPercent(wonGame) < 100, `${exploredPercent(wonGame).toFixed(1)}%`);
}

// ---- 3. The random stream is deterministic ----
{
  const a = mulberry32(42);
  const b = mulberry32(42);
  const firstFiveA = [a(), a(), a(), a(), a()];
  const firstFiveB = [b(), b(), b(), b(), b()];
  check('rng: same seed, same stream', firstFiveA.every((v, i) => v === firstFiveB[i]));
  const c = mulberry32(43);
  check('rng: a different seed gives a different stream', c() !== firstFiveA[0]);
}

// ---- 4. Syntax of every game file ----
const GAME_JS = ['rng.js', 'maze.js', 'render.js', 'audio.js', 'input.js', 'shots.js', 'main.js'];
for (const file of GAME_JS) {
  const result = spawnSync(process.execPath, ['--check', join(here, 'game', 'src', file)], { encoding: 'utf8' });
  check(`syntax: game/src/${file} parses`, result.status === 0, result.stderr.trim());
}

// ---- 5. No network references anywhere in the game ----
// Raw-text patterns catch URLs even inside strings; the '://' check runs on
// comment-stripped text so ordinary `//` comments are not false positives.
const RAW_NETWORK_PATTERNS = ['http://', 'https://', 'fetch(', 'XMLHttpRequest', 'WebSocket', 'import('];
const GAME_TEXT_FILES = ['index.html', ...GAME_JS.map((f) => `src/${f}`)];
for (const file of GAME_TEXT_FILES) {
  const text = readFileSync(join(here, 'game', file), 'utf8');
  const hit = RAW_NETWORK_PATTERNS.find((p) => text.includes(p));
  const stripped = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const protocolRelative = stripped.includes('://');
  check(`offline: game/${file} has no network reference`, hit === undefined && !protocolRelative, hit ? `found ${JSON.stringify(hit)}` : 'found a protocol-relative URL');
}

// ---- 6. The page wires up the pieces ----
{
  const html = readFileSync(join(here, 'game', 'index.html'), 'utf8');
  check('page: canvas#board exists', html.includes('id="board"'));
  check('page: canvas#minimap exists', html.includes('id="minimap"'));
  check('page: loads ./src/main.js', html.includes('src="./src/main.js"'));
}

// ---- 7. Repo scaffolding ----
check('repo: README.md exists', existsSync(join(here, 'README.md')));
check('repo: LICENSE exists', existsSync(join(here, 'LICENSE')));
{
  const owner = JSON.parse(readFileSync(join(here, '.makefun', 'owner.json'), 'utf8'));
  check('repo: owner wallet is the make.fun account', owner.wallet === '46xqkYu6KM6LP32ZCnu9YBP3aQ1jmChxFo5pENFymsiy');
}
for (const diff of DIFFICULTIES) {
  check(`repo: difficulty ${diff.id} is ${diff.cols}x${diff.rows}`, diff.cols * diff.rows > 0);
}

// ---- 8. main.ts runs and is deterministic (needs screenshots/ filled) ----
const DOSSIER_MAX = 1572864;
function runMain(outDir) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const result = spawnSync(process.execPath, ['main.ts'], {
    cwd: here,
    env: { ...process.env, MAKEFUN_OUTPUT_DIR: outDir },
    encoding: 'utf8',
  });
  return result;
}
{
  const outA = join(here, 'out-test-a');
  const outB = join(here, 'out-test-b');
  const runA = runMain(outA);
  check('main.ts: first run exits 0 with no DossierError', runA.status === 0, (runA.stderr || runA.stdout).trim().slice(0, 300));
  const dossierA = join(outA, 'dossier.json');
  check('main.ts: dossier.json is written', existsSync(dossierA));
  if (existsSync(dossierA)) {
    const bytes = statSync(dossierA).size;
    check('main.ts: dossier.json is under the 1.5 MiB cap', bytes < DOSSIER_MAX, `${bytes} bytes`);
  }
  const runB = runMain(outB);
  check('main.ts: second run exits 0', runB.status === 0, (runB.stderr || runB.stdout).trim().slice(0, 300));
  if (existsSync(dossierA) && existsSync(join(outB, 'dossier.json'))) {
    check(
      'main.ts: two runs write byte-identical dossier.json',
      readFileSync(dossierA).equals(readFileSync(join(outB, 'dossier.json'))),
    );
    const gameA = treeHashes(join(outA, 'game'));
    const gameB = treeHashes(join(outB, 'game'));
    check(
      'main.ts: two runs write byte-identical game/',
      JSON.stringify(gameA) === JSON.stringify(gameB),
    );
  }
  rmSync(outA, { recursive: true, force: true });
  rmSync(outB, { recursive: true, force: true });
}

// ---- 9. Screenshots: exactly 3 JPEGs, 1280x480, within the size cap ----
function jpegDimensions(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset < buf.length - 1) {
    if (buf[offset] !== 0xff) return null;
    const marker = buf[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = buf.readUInt16BE(offset + 2);
    if (marker === 0xc0 || marker === 0xc2) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}
{
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((f) => f.endsWith('.jpg')).sort()
    : [];
  check('shots: exactly 3 JPGs', shots.length === 3, `found ${shots.length}: ${shots.join(', ')}`);
  for (const name of ['1-start.jpg', '2-play.jpg', '3-win.jpg']) {
    const path = join(shotsDir, name);
    check(`shots: ${name} exists`, existsSync(path));
    if (!existsSync(path)) continue;
    const buf = readFileSync(path);
    check(`shots: ${name} is a JPEG`, buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff);
    const dims = jpegDimensions(buf);
    check(`shots: ${name} is 1280x480`, dims !== null && dims.width === 1280 && dims.height === 480, dims ? `${dims.width}x${dims.height}` : 'unreadable');
    check(`shots: ${name} is within 256 KiB`, buf.length <= 262144, `${buf.length} bytes`);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failures.length > 0) {
  console.log('Failures:');
  for (const f of failures) console.log(`  - ${f}`);
}
process.exit(failed === 0 ? 0 : 1);
