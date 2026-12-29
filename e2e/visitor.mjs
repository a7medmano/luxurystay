// The visitor's browser test: open the built app in a real Chrome, as a first-time visitor, and
// again as a visitor whose browser refuses storage. It exists because the API- and unit-level
// tests cannot see either of the two things that break a page for a real person:
//
//   * the page needs its own first paint and router to work, not just its components in isolation;
//   * a browser that denies localStorage throws on *access*, and an unguarded read kills the
//     component that reads it - the page goes blank while every unit test stays green.
//
// Usage: node e2e/visitor.mjs [baseUrl]
//   BASE=http://127.0.0.1:4313 (or the first argument) - where the built app is served.
//   CHROME=/usr/bin/google-chrome - the browser binary.
//   SHOTS=/tmp/ls-e2e-shots - where the screenshots go.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const BASE = (process.argv[2] || process.env.BASE || 'http://127.0.0.1:4313').replace(/\/$/, '');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const SHOTS = process.env.SHOTS || '/tmp/ls-e2e-shots';
mkdirSync(SHOTS, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** What a browser does when it will not let the page store anything: the property throws on read. */
const denyStorage = () => {
  for (const name of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(window, name, {
      configurable: true,
      get() {
        throw new DOMException(`Access to ${name} is denied for this document.`, 'SecurityError');
      },
    });
  }
};

const routes = [
  { path: '/', heading: /luxury/i, name: 'home' },
  // The router runs on the hash, so a view lives at /#/trips, not /trips.
  { path: '/#/trips', heading: /my trips/i, name: 'trips' },
];

const failures = [];
const check = (ok, label, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${label}${detail ? ' - ' + detail : ''}`);
  if (!ok) failures.push(`${label}${detail ? ': ' + detail : ''}`);
};

async function visit(browser, route, { blockStorage }) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message.split('\n')[0].slice(0, 200)));
  // Only the page's own failures count. A request the server refused is the server's business -
  // this test is about whether the page itself survives - so transport and CORS noise is skipped.
  const transport = /Failed to load resource|net::ERR|blocked by CORS policy|No 'Access-Control|HTTP failure response|\[object bi/;
  // A Content-Security-Policy refusal is a failure too: it means the page is missing something it
  // asked for - a map tile, a font, a script. The wording can sit past the 200 characters kept for
  // the report, so the whole message is what gets matched.
  page.on('console', m => {
    if (m.type() !== 'error' || transport.test(m.text())) return;
    errors.push(m.text().slice(0, 200));
  });
  if (blockStorage) await page.evaluateOnNewDocument(denyStorage);

  // A phone-sized viewport, because that is where most of these pages are read.
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(BASE + route.path, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);

  const seen = await page.evaluate(() => ({
    path: location.pathname,
    h1: document.querySelector('h1')?.textContent?.trim() || '',
    rootChildren: document.querySelector('app-root')?.children.length ?? 0,
    skeletons: document.querySelectorAll('.sk').length,
    bodyText: (document.body.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 200),
  }));
  const tag = `${route.name}-${blockStorage ? 'storage-denied' : 'storage-ok'}`;
  await page.screenshot({ path: `${SHOTS}/${tag}.png`, fullPage: false });
  await page.close();
  return { tag, seen, errors };
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  args: ['--no-sandbox', '--disable-gpu'],
  headless: 'new',
});

for (const route of routes) {
  for (const blockStorage of [false, true]) {
    const { tag, seen, errors } = await visit(browser, route, { blockStorage });
    check(seen.rootChildren > 0, `${tag}: the app booted`, `${seen.rootChildren} root children`);
    check(route.heading.test(seen.h1), `${tag}: the page rendered its heading`, `h1="${seen.h1}"`);
    check(seen.skeletons === 0, `${tag}: nothing is left on a loading skeleton`, `${seen.skeletons} skeletons`);
    check(errors.length === 0, `${tag}: no uncaught error in the page`, errors.join(' | '));
  }
}

await browser.close();

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed:`);
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}
console.log('\nevery check passed');
