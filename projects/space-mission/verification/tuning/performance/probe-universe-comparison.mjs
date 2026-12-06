import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [previousDir, currentDir, outputFile] = process.argv.slice(2);
if (!previousDir || !currentDir || !outputFile) throw new Error('Usage: node probe-universe-comparison.mjs PREVIOUS_PROJECT CURRENT_PROJECT OUTPUT_JSON');
const require = createRequire(resolve(currentDir, 'package.json'));
const { chromium } = require('playwright');
const { browserLaunchOptions } = await import(pathToFileURL(resolve(currentDir, 'scripts/browser-launch.mjs')));
const results = [];
const sequence = [['previous', previousDir], ['tuned', currentDir]];
if (process.argv.includes('--reverse')) sequence.reverse();

for (const [label, directory] of sequence) {
  const url = 'http://127.0.0.1:8083/?welcome=0';
  let serverText = '';
  const server = spawn(process.execPath, ['scripts/with-app-env.mjs', 'vite', 'preview', '--host', '127.0.0.1', '--port', '8083'], { cwd: directory, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', chunk => { serverText = (serverText + chunk).slice(-10000); });
  server.stderr.on('data', chunk => { serverText = (serverText + chunk).slice(-10000); });
  let browser;
  try {
    let ready = false;
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (server.exitCode !== null) throw new Error(serverText);
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
        await response.arrayBuffer();
        if (response.ok) { ready = true; break; }
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    if (!ready) throw new Error('Preview did not become ready: ' + serverText);
    browser = await chromium.launch(browserLaunchOptions());
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await context.addInitScript(() => localStorage.setItem('apsis-polish-v1', JSON.stringify({ tutorialDone: true })));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__apsisEarth && window.__apsisPolish, null, { timeout: 45000 });
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('apsis:open-scene', { detail: { id: 'cosmos:universe' } })));
    await page.waitForFunction(() => window.__apsisZ === 4 && window.__apsisCosmos && document.querySelectorAll('[data-world] [data-scene]').length === 1, null, { timeout: 45000 });
    await page.waitForTimeout(5000);
    const state = await page.evaluate(() => {
      const layer = document.querySelector('[data-world] [data-scene="cosmos:universe"]');
      return {
        camera: { l: window.__apsisCosmos.l, ox: window.__apsisCosmos.ox, oy: window.__apsisCosmos.oy },
        visibleHud: [...layer.querySelectorAll('[data-hud="1"]')].filter(el => el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none').length,
        canvases: [...layer.querySelectorAll('canvas')].map(canvas => ({ width: canvas.width, height: canvas.height, cssWidth: canvas.clientWidth, cssHeight: canvas.clientHeight })),
      };
    });
    const samples = [];
    for (let sample = 0; sample < 3; sample++) {
      const result = await page.evaluate(() => new Promise(resolve => {
        const initial = performance.now();
        let previous = initial;
        const times = [];
        const sandbox = window.__apsisSandbox?.frames ?? 0;
        const polish = window.__apsisPolish?.frames ?? 0;
        const frame = now => {
          times.push(now - previous);
          previous = now;
          if (now - initial < 3000) { requestAnimationFrame(frame); return; }
          const sorted = [...times].sort((a, b) => a - b);
          resolve({ frames: times.length, seconds: (now - initial) / 1000,
            fps: times.length * 1000 / (now - initial),
            medianMs: sorted[Math.floor(sorted.length * 0.5)],
            p95Ms: sorted[Math.floor(sorted.length * 0.95)],
            over50ms: times.filter(time => time > 50).length,
            hiddenSandboxFrames: (window.__apsisSandbox?.frames ?? 0) - sandbox,
            hiddenPolishFrames: (window.__apsisPolish?.frames ?? 0) - polish,
          });
        };
        requestAnimationFrame(frame);
      }));
      samples.push(result);
      console.log(`${label} ${sample + 1}: ${result.fps.toFixed(1)} fps; p95 ${result.p95Ms.toFixed(1)} ms`);
    }
    const report = { label, state, samples, pageErrors: errors };
    results.push(report);
    if (errors.length || state.visibleHud !== 0 || samples.some(s => s.hiddenSandboxFrames || s.hiddenPolishFrames)) throw new Error('Unexpected page error, visible HUD or hidden animation work: ' + JSON.stringify(report));
  } finally {
    if (browser) await browser.close();
    if (server.exitCode === null) {
      const exited = new Promise(resolve => server.once('exit', resolve));
      server.kill('SIGTERM');
      await exited;
    }
  }
}
if (JSON.stringify(results[0].state) !== JSON.stringify(results[1].state)) throw new Error('Compared views or buffer dimensions differ');
const report = { environment: { viewport: '390x844', dpr: 2, cpuThrottle: 4, cleanMode: true, warmupSeconds: 5, samplesPerBuild: 3, secondsPerSample: 3, renderer: 'Headless Chromium/software graphics; not a physical phone' }, order: sequence.map(([label]) => label), results };
await writeFile(outputFile, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
