// Takes the entry's screenshots: serves game/ locally, loads each staged scene
// (?shot=start|play|end&seed=…) in headless Chrome and captures 1280x480 JPEGs.
// Run: node shots.mjs
// Needs a Chrome binary: CHROME_PATH, else /home/hatch/workspace/.tmp/chrome-test/chrome-linux64/chrome,
// else the playwright chromium in ~/.cache/ms-playwright.
// The screenshots are real renders of the game's own code: the game stages a
// deterministic scene from the URL (?shot=…&seed=…) and the browser draws it.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = dirname(fileURLToPath(import.meta.url));
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
const gameDir = join(here, 'game');
const outDir = join(here, 'screenshots');
mkdirSync(outDir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let path = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const file = join(gameDir, path);
  if (!file.startsWith(gameDir) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const cands = ['/home/hatch/workspace/.tmp/chrome-test/chrome-linux64/chrome'];
  const pw = join(process.env.HOME || '', '.cache/ms-playwright');
  if (existsSync(pw)) {
    for (const d of readdirSync(pw)) {
      const p = join(pw, d, 'chrome-linux/chrome');
      if (existsSync(p)) cands.push(p);
    }
  }
  return cands.find((p) => existsSync(p));
}
const exe = findChrome();
if (!exe) {
  console.error('No Chrome binary found. Set CHROME_PATH or place one at /home/hatch/workspace/.tmp/chrome-test/chrome-linux64/chrome.');
  process.exit(1);
}
console.log('Chrome:', exe);

const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-gpu'] });
for (const s of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 480 } });
  page.on('console', (m) => { if (m.type() === 'error') console.log('  console error:', m.text().slice(0, 200)); });
  page.on('pageerror', (e) => console.log('  page error:', String(e).slice(0, 200)));
  await page.goto(`http://127.0.0.1:${port}/${s.query}`, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  const buf = await page.screenshot({ type: 'jpeg', quality: 82 });
  writeFileSync(join(outDir, s.name), buf);
  console.log('shot', s.name, (buf.length / 1024).toFixed(1) + ' KiB');
  await page.close();
}
await browser.close();
server.close();
console.log('done.');
