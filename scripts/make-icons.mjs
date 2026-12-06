// Draws the app icons from brand.ts with the installed Chrome (via Playwright). Run: node scripts/make-icons.mjs
// The mark is a drop with two link loops. No cross or plus shape anywhere.
import { chromium } from '@playwright/test';
import { brand } from '../src/config/brand.ts';

const DROP = 'M16 3.5C16 3.5 7 14 7 20a9 9 0 0 0 18 0C25 14 16 3.5 16 3.5z';
const c = brand.colors;
const svg = (bg, fg, loops, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="100%" height="100%">
${bg ? `<rect width="32" height="32" fill="${bg}"/>` : ''}<g transform="translate(16 16) scale(${scale}) translate(-16 -16)">
<path d="${DROP}" fill="${fg}"/>
<rect x="10.2" y="17.2" width="7.6" height="4.6" rx="2.3" fill="none" stroke="${loops}" stroke-width="1.6"/>
<rect x="14.2" y="17.2" width="7.6" height="4.6" rx="2.3" fill="none" stroke="${loops}" stroke-width="1.6"/></g></svg>`;

const jobs = [
  ['icons/icon-192.png', 192, svg(c.paper, c.blood, c.paper, 0.9), false],
  ['icons/icon-512.png', 512, svg(c.paper, c.blood, c.paper, 0.9), false],
  // Maskable: the artwork must sit inside the central 80% circle, so it is drawn smaller on a full-bleed square.
  ['icons/icon-maskable-512.png', 512, svg(c.paper, c.blood, c.paper, 0.62), false],
  ['icons/apple-touch-icon.png', 180, svg(c.paper, c.blood, c.paper, 0.78), false],
  // Badge: a white silhouette on transparent, which Android tints.
  ['icons/badge-72.png', 72, svg(null, '#ffffff', 'rgba(0,0,0,0)', 1), true],
];
const b = await chromium.launch({ channel: 'chrome' });
for (const [file, size, markup, transparent] of jobs) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<body style="margin:0;background:${transparent ? 'transparent' : c.paper}">${markup}</body>`);
  await p.screenshot({ path: `public/${file}`, omitBackground: transparent });
  await p.close();
}
await b.close();
