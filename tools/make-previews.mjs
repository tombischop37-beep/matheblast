// Vorschaubilder für die Startseite automatisch erzeugen.
//
// Nutzung:
//   cd tools
//   npm install playwright sharp
//   npx playwright install chromium
//   node make-previews.mjs
//
// Ergebnis: assets/preview/blast.webp und assets/preview/einhorn.webp
// (Breite 600 px, WebP, Ziel < 80 KB). node_modules NICHT committen.
//
// Das Skript startet selbst einen kleinen statischen Server im Projekt-Root,
// damit die absoluten Pfade (/assets/…, /sw.js) wie live funktionieren.

import { chromium } from 'playwright';
import sharp from 'sharp';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Projekt-Root: eine Ebene über tools/ (per PREVIEW_ROOT überschreibbar).
const ROOT = process.env.PREVIEW_ROOT ? path.resolve(process.env.PREVIEW_ROOT) : path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'assets', 'preview');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon'
};

function startServer(root) {
  const server = http.createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.join(root, p);
      if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404).end('not found'); }
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Playwright-Screenshot als PNG-Buffer -> WebP (Breite 600, Qualität sinkt bis < 80 KB)
async function toWebp(pngBuffer, outPath) {
  for (const q of [80, 72, 65, 58, 50]) {
    const buf = await sharp(pngBuffer).resize({ width: 600 }).webp({ quality: q }).toBuffer();
    if (buf.length <= 80 * 1024 || q === 50) {
      await writeFile(outPath, buf);
      console.log(`  ${path.basename(outPath)}: ${(buf.length / 1024).toFixed(1)} KB (q${q})`);
      return;
    }
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function run() {
  const server = await startServer(ROOT);
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();

  try {
    // ── MatheBlast: echte Spielszene (nicht das Menü) ──
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
        serviceWorkers: 'block', reducedMotion: 'no-preference'
      });
      const page = await ctx.newPage();
      await page.goto(`${base}/blast/index.html`, { waitUntil: 'load' });
      await page.click('.btn-play');                 // ▶ SPIELEN
      await sleep(2200);                              // Frage + anfliegende Antworten abwarten
      const png = await page.screenshot({ type: 'png' });
      await toWebp(png, path.join(OUT, 'blast.webp'));
      await ctx.close();
    }

    // ── Einhorn-Mathe: Einhorn-Pfad mit Landschaft, ein paar Stationen mit Sternen ──
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
        serviceWorkers: 'block', reducedMotion: 'no-preference'
      });
      await ctx.addInitScript(() => {
        localStorage.setItem('einhornMathe_v1', JSON.stringify({
          path: { 0: 3, 1: 2, 2: 3 }, rewards: 2, read: true, sound: false
        }));
      });
      const page = await ctx.newPage();
      await page.goto(`${base}/einhorn/index.html`, { waitUntil: 'load' });
      // force: die Figuren auf der Startseite animieren dauerhaft ("not stable").
      await page.click('#splash', { force: true });  // Start-Splash schließen
      await sleep(300);
      await page.click('#pathBtn', { force: true }); // zum Einhorn-Pfad
      await sleep(1600);                             // Landschaft + Luna rendern lassen
      const png = await page.screenshot({ type: 'png' });
      await toWebp(png, path.join(OUT, 'einhorn.webp'));
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  console.log('Fertig.');
}

run().catch(e => { console.error(e); process.exit(1); });
