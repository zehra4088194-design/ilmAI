// Tests the actual built static frontends, not hosted Auth.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const publicDir = resolve(dirname(fileURLToPath(import.meta.url)), '../public');
const assetRoot = resolve(publicDir, 'project-experiences');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
const csp = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; media-src 'self' data: blob:; worker-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    const file = resolve(publicDir, '.' + decodeURIComponent(path));
    if (!file.startsWith(assetRoot + sep)) { res.writeHead(404).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Content-Security-Policy': csp });
    res.end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    for (const slug of ['space-exploration', 'plants']) {
      const context = await browser.newContext({ viewport, isMobile: viewport.width < 500, hasTouch: viewport.width < 500 });
      try {
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('response', (response) => { if (response.url().startsWith(origin) && response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
        const response = await page.goto(origin + '/project-experiences/' + slug + '/index.html?' + (slug === 'plants' ? 'debug=1&level=L02' : 'welcome=0'), { waitUntil: 'domcontentloaded' });
        if (!response?.ok()) throw new Error('Missing built document ' + slug);
        if (slug === 'space-exploration') await page.waitForFunction(() => window.__apsisEarth && window.__apsisSandbox && window.__apsisZ === 0, null, { timeout: 45000 });
        else await page.waitForFunction(() => window.__lz && window.__lzEngine && window.__lzEngine.getState().webgl === 'ok', null, { timeout: 60000 });
        await page.locator('canvas').first().waitFor({ state: 'visible', timeout: 20000 });
        if (errors.length) throw new Error(slug + ': ' + errors.join('; '));
        console.log('PASS ' + slug + ' ' + viewport.width + 'x' + viewport.height);
      } finally { await context.close(); }
    }
  }
  // Make sure that the direct links load the selected real activity, not the default zoom scene.
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, isMobile: viewport.width < 500, hasTouch: viewport.width < 500, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const open = async (entry) => {
        const response = await page.goto(origin + '/project-experiences/space-exploration/index.html?' + new URLSearchParams({ welcome: '0', entry }), { waitUntil: 'domcontentloaded' });
        if (!response?.ok()) throw new Error('Missing direct entry ' + entry);
      };
      await open('spacetime-curvature');
      await page.waitForFunction(() => window.__apsisSandbox?.active === true);
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.getByRole('button', { name: /Spacetime fabric/ }).and(page.locator('[aria-pressed="true"]')).waitFor();
      await open('3d-space-fabric');
      await page.getByRole('img', { name: /3D spacetime fabric/ }).waitFor({ timeout: 40000 });
      await open('gravitational-lensing');
      await page.getByRole('button', { name: 'Lensing', exact: true }).and(page.locator('[aria-pressed="true"]')).waitFor({ timeout: 40000 });
      await open('journey-mars');
      await page.waitForFunction(() => window.__apsisJourneys?.snapshot().destination === 'mars' && window.__apsisJourneys?.snapshot().phase === 'ready');
      await open('craft:voyager-1');
      await page.getByRole('article', { name: 'Voyager 1 details' }).waitFor({ timeout: 40000 });
      await open('not-a-real-entry');
      await page.waitForFunction(() => window.__apsisEarth && window.__apsisZ === 0);
      if (errors.length) throw new Error('Space directory: ' + errors.join('; '));
      console.log('PASS direct space entries ' + viewport.width + 'x' + viewport.height);
    } finally { await context.close(); }
  }

} finally {
  if (browser) await browser.close();
  await new Promise((done) => server.close(done));
}
