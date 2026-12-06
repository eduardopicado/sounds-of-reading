/* Renders the app icons from one piece of markup: "goal", with a football as
   its o, on the pitch, and the oa underlined the way the app marks a sound.
   Reading and football, the two things the app is most about. The real Andika
   face, so the single-storey a and g are the letters he reads inside.

   iOS and Android round the corners themselves, so every icon fills its whole
   square, with no frame or corners of its own. The maskable one keeps the word
   inside the safe circle; the pitch runs out to the edges.

   Run: node tools/make-icons.mjs
   (PLAYWRIGHT_CHROMIUM=/path/to/chrome to use a browser of your own) */
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const andika = readFileSync(join(root, 'src/styles/fonts/andika-700.woff2')).toString('base64');

/* the ball from the Futebol de Botão picture (public/icons/futebol-de-botao.svg):
   one patch in the middle, five round the edge, centred at (cx, cy), radius r */
const ball = (cx, cy, r, id) => `<g transform="translate(${cx} ${cy}) scale(${r / 11}) translate(-67 -31)">
  <defs><radialGradient id="b${id}" cx="34%" cy="30%" r="75%"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D3D8DB"/></radialGradient>
  <clipPath id="e${id}"><circle cx="67" cy="31" r="11"/></clipPath></defs>
  <circle cx="67" cy="31" r="11" fill="url(#b${id})"/>
  <g fill="#1E2A2A" clip-path="url(#e${id})">
    <path d="M67.00 27.40 L70.42 29.89 L69.12 33.91 L64.88 33.91 L63.58 29.89Z"/>
    <path d="M70.64 25.98 L69.41 22.18 L72.64 19.83 L75.88 22.18 L74.64 25.98Z M72.90 32.92 L76.13 30.57 L79.36 32.92 L78.13 36.72 L74.13 36.72Z M67.00 37.20 L70.23 39.55 L69.00 43.35 L65.00 43.35 L63.77 39.55Z M61.10 32.92 L59.87 36.72 L55.87 36.72 L54.64 32.92 L57.87 30.57Z M63.36 25.98 L59.36 25.98 L58.12 22.18 L61.36 19.83 L64.59 22.18Z"/>
  </g>
  <circle cx="67" cy="31" r="11" fill="none" stroke="#0B302F" stroke-width=".8" opacity=".45"/>
</g>`;

/** the icon, drawn on a 1024 square and scaled to `size`; `word` shrinks the
    word towards the middle, for the maskable icon's safe circle */
const page = (size, word = 1) => `<!doctype html><meta charset="utf-8"><style>
  @font-face { font-family: 'Andika'; src: url(data:font/woff2;base64,${andika}) format('woff2'); font-weight: 700; }
  html, body { margin: 0; width: ${size}px; height: ${size}px; overflow: hidden; }
  .icon {
    position: relative; width: 1024px; height: 1024px; transform: scale(${size / 1024}); transform-origin: 0 0;
    /* the pitch, mown in bands */
    background: repeating-linear-gradient(180deg, #2E8F4E 0 128px, #2A8447 128px 256px);
  }
  .middle { position: absolute; inset: 0; display: grid; place-items: center; transform: scale(${word}); }
  .row { display: flex; align-items: baseline; transform: translateY(-40px); }
  .w { font-family: 'Andika'; font-weight: 700; line-height: 1; color: #FFF6E7; font-size: 330px; }
  /* oa, underlined in the app's own way: a thick line under the sound */
  .oa { display: inline-flex; align-items: baseline; gap: 8px; padding: 0 6px 18px; margin: 0 6px; border-bottom: 40px solid #F3B229; }
  .o { width: 205px; height: 205px; transform: translateY(22px); }
  /* the halfway line and the centre circle */
  .line { position: absolute; left: 0; right: 0; bottom: 128px; height: 14px; background: #FFF6E78C; }
  .circ { position: absolute; left: 312px; bottom: -265px; width: 372px; height: 372px; border-radius: 50%; border: 14px solid #FFF6E78C; }
</style><div class="icon"><div class="line"></div><div class="circ"></div>
  <div class="middle"><div class="row"><span class="w">g</span><span class="oa"><svg class="o" viewBox="0 0 24 24">${ball(12, 12, 11.6, 'o')}</svg><span class="w">a</span></span><span class="w">l</span></div></div>
</div>`;

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {});
for (const [name, size, word] of [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  /* the safe circle is the middle 80%: the word fits inside it with room */
  ['icon-maskable-512.png', 512, 0.78],
  /* iOS takes this one for the home screen, and rounds its corners itself */
  ['apple-touch-icon.png', 180, 1],
]) {
  const p = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await p.setContent(page(size, word));
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(250);
  await p.screenshot({ path: join(root, 'public/icons', name) });
  await p.close();
  console.log('wrote', name, size);
}
await browser.close();

/* the browser tab's icon is too small for a word: the ball on the pitch */
writeFileSync(join(root, 'public/icons/favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#2E8F4E"/>
  <rect y="40" width="64" height="3" fill="#FFF6E7" opacity=".55"/>
  ${ball(32, 30, 20, 'f')}
</svg>
`);
console.log('wrote favicon.svg');
