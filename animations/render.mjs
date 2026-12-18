// Renders one library scene (HTML + paused GSAP timeline) to MP4, frame by frame.
// Works in the cloud session without extra downloads: uses playwright-core + gsap from motion/node_modules
// and the headless Chrome that Remotion already keeps for its own renders.
// Usage: node animations/render.mjs <scene-dir> <out.mp4> [fps=30] [scale=1]
import { createRequire } from 'module';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const motion = path.join(here, '..', 'motion');
const req = createRequire(path.join(motion, 'package.json'));
const [, , sceneDir, out, fpsArg = '30', scaleArg = '1'] = process.argv;
if (!sceneDir || !out) { console.log('usage: node animations/render.mjs <scene-dir> <out.mp4> [fps] [scale]'); process.exit(1); }

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const roots = [path.join(motion, 'node_modules', '.remotion'), path.join(motion, 'node_modules', '@remotion')];
  const names = new Set(['chrome-headless-shell', 'chrome-headless-shell.exe', 'headless_shell', 'headless_shell.exe']);
  const walk = (d, depth) => {
    if (depth > 6 || !fs.existsSync(d)) return null;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isFile() && names.has(e.name)) return p;
      if (e.isDirectory()) { const r = walk(p, depth + 1); if (r) return r; }
    }
    return null;
  };
  for (const r of roots) { const f = walk(r, 0); if (f) return f; }
  // булуттагы сессияда даяр турган браузер
  const cloud = '/opt/pw-browsers/chromium_headless_shell';
  return fs.existsSync(cloud) ? cloud : null;
}

let chrome = findChrome();
if (!chrome) {
  const { ensureBrowser } = req('@remotion/renderer');
  const st = await ensureBrowser();
  chrome = (st && st.path) || findChrome();
}
if (!chrome) throw new Error('Chrome not found. Run: cd motion && npx remotion browser ensure');

const { chromium } = req('playwright-core');
const GSAP = fs.readFileSync(req.resolve('gsap/dist/gsap.min.js'));
const fps = +fpsArg, scale = +scaleArg;
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });

const browser = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: scale });
// scenes load GSAP from a CDN: serve the local copy so renders work offline
await page.route(/gsap(\.min)?\.js/, r => r.fulfill({ body: GSAP, contentType: 'application/javascript' }));
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(pathToFileURL(path.resolve(sceneDir, 'index.html')).href);
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
});
const dur = await page.evaluate(() => +document.querySelector('[data-composition-id="main"]').dataset.duration);
const n = Math.round(dur * fps);
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
  '-vf', 'scale=1080:1920', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
  { stdio: ['pipe', 'inherit', 'inherit'] });
for (let i = 0; i < n; i++) {
  await page.evaluate(t => { window.__timelines.main.seek(t, false); }, i / fps);
  const buf = await page.screenshot({ type: 'jpeg', quality: 93, clip: { x: 0, y: 0, width: 1080, height: 1920 } });
  if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
}
ff.stdin.end();
await new Promise(r => ff.on('close', r));
await browser.close();
console.log(`rendered ${n} frames (${dur}s) -> ${out}`);
