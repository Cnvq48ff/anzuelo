// node generar.mjs fotos salida.jpg [ancha] t1 t2…  ·  node generar.mjs video salida.mp4 [ancha]   (Brave + ffmpeg + puppeteer-core)
import { createRequire } from 'node:module'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { spawn, execFileSync } from 'node:child_process'; import { mkdtempSync, rmSync } from 'node:fs';
const pp = createRequire(process.env.PUPPETEER_DESDE ?? os.homedir() + '/Proyectos/cyber-content/tools/')('puppeteer-core'), aqui = path.dirname(fileURLToPath(import.meta.url));
let [modo, sal, ...r] = process.argv.slice(2); const ancha = r[0] === 'ancha'; if (ancha) r.shift();
const b = await pp.launch({ executablePath: process.env.NAVEGADOR ?? '/usr/bin/brave', headless: true, args: ['--allow-file-access-from-files', '--hide-scrollbars'] }), p = await b.newPage(); p.on('pageerror', (e) => console.error('ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await p.setViewport({ width: ancha ? 1280 : 1080, height: ancha ? 640 : 1920 }); await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await p.goto(pathToFileURL(aqui + '/escena.html').href + (ancha ? '?ancha' : '')); await p.waitForFunction(() => window.OPENER?.ready); await new Promise((x) => setTimeout(x, 400));
if (modo === 'fotos') { const d = mkdtempSync(os.tmpdir() + '/promo-'), f = []; for (const t of r) { await p.evaluate((x) => OPENER.seek(x), +t); f.push(`${d}/${f.length}.png`); await p.screenshot({ path: f.at(-1) }); }
  execFileSync('montage', [...f, '-tile', ancha ? '2x' : '6x', '-geometry', ancha ? '800x+8+8' : '330x+8+8', '-background', '#888', sal]); rmSync(d, { recursive: true }); }
else { const D = await p.evaluate(() => OPENER.DURATION), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '19', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', sal], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let k = 0; k < Math.round(D * 30); k++) { await p.evaluate((x) => OPENER.seek(x), k / 30); if (!ff.stdin.write(Buffer.from(await p.screenshot({ type: 'jpeg', quality: 96 })))) await new Promise((x) => ff.stdin.once('drain', x)); }
  ff.stdin.end(); await new Promise((x) => ff.on('close', x)); }
await b.close();
