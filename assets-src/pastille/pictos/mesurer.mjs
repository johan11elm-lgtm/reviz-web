// Mesure la zone réellement peinte de chaque picto (rendu 480 px, fond transparent) → cadrage.json.
// Depuis ce dossier : python3 exporter.py && node mesurer.mjs && python3 generer.py
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const ICONES = JSON.parse(readFileSync('icones.json', 'utf8'));
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 480, height: 480 } });
const out = {};
for (const [cle, corps] of Object.entries(ICONES)) {
  await p.setContent(`<body style="margin:0;background:transparent"><svg width="480" height="480" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">${corps}</svg></body>`);
  const png = await p.screenshot({ omitBackground: true });
  out[cle] = await p.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, aire = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const a = d[(y * c.width + x) * 4 + 3];
      if (a > 40) { aire++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    const k = 48 / c.width;
    return { x: x0 * k, y: y0 * k, l: (x1 - x0 + 1) * k, h: (y1 - y0 + 1) * k, aire: aire * k * k };
  }, png.toString('base64'));
}
writeFileSync('cadrage.json', JSON.stringify(out, null, 1));
await b.close();
