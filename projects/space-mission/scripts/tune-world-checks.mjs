// Focused regression checks for existing world/sandbox controls. No new product surfaces.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { browserLaunchOptions } from './browser-launch.mjs';
import { captureViewport } from './capture-viewport.mjs';
const args = process.argv.slice(2);
const url = args.find(x => x.startsWith('http')) ?? 'http://127.0.0.1:8080/?welcome=0';
const option = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const vp = option('--vp', 'both'), shots = option('--shots', null), only = option('--only', '').toLowerCase().split(',').filter(Boolean);
if (shots) mkdirSync(shots, { recursive: true });
let passed = 0, failed = 0;
class CaptureError extends Error {}
async function run(label) {
  const mobile = label === 'mobile';
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
    await context.addInitScript(() => {
      localStorage.setItem('apsis-polish-v1', JSON.stringify({ tutorialDone: true }));
      localStorage.setItem('galaxy:missions-done', '{"broken":true}');
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url);
    await page.waitForFunction(() => window.__apsisEarth && window.__apsis?.engine);
    let layer;
    const ok = (name, value) => { assert.ok(value, name); passed++; console.log(`PASS [${label}] ${name}`); };
    const open = async (id) => {
      await page.evaluate(id => window.dispatchEvent(new CustomEvent('apsis:open-scene', { detail: { id, full: true } })), id);
      if (id === 'sandbox') {
        await page.waitForFunction(() => window.__apsisSandbox?.active && !document.querySelector('[data-apsis-scenes]'));
        layer = page.locator('body');
      } else {
        layer = page.locator(`[data-scene="${id}"]:not([data-world] *)`);
        await layer.waitFor();
        await page.waitForFunction(id => document.querySelectorAll('[data-scene]:not([data-world] *)').length === 1 && !document.querySelector(`[data-scene="${id}"]`)?.getAttribute('data-anim'), id);
      }
    };
    const hitArea = async (loc) => {
      if (!mobile) return;
      await loc.waitFor({ state: 'visible' });
      const box = await loc.boundingBox();
      assert.ok(box && box.width >= 43.5 && box.height >= 43.5,
        `Mobile control needs a 44px hit area: ${await loc.getAttribute('aria-label') || await loc.textContent() || await loc.getAttribute('type')} (${box?.width} × ${box?.height})`);
    };
    const click = async name => {
      const loc = layer.getByRole('button', { name, exact: typeof name === 'string' });
      await hitArea(loc);
      await loc.click();
    };
    const range = async (loc, value) => {
      await hitArea(loc);
      const bounds = await loc.evaluate(el => ({ min: Number(el.min || 0), max: Number(el.max || 100), step: Number(el.step || 1) }));
      const snapped = Math.max(bounds.min, Math.min(bounds.max, bounds.min + Math.round((Number(value) - bounds.min) / bounds.step) * bounds.step));
      // Use the browser's own range serialization before Playwright's exact
      // string comparison. Logarithmic minima and decimal steps round in DOM.
      const serialized = await loc.evaluate((el, value) => {
        const probe = el.cloneNode(); probe.value = String(value); return probe.value;
      }, snapped);
      await loc.fill(serialized); await loc.dispatchEvent('change');
    };
    const shot = async name => {
      if (!shots) return;
      let timer;
      try {
        await Promise.race([
          captureViewport(page, `${shots}/${label}-${name}.png`),
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Capture/cleanup exceeded 40 seconds')), 40000); }),
        ]);
      } catch (e) {
        throw new CaptureError(`${label} ${name}: ${e.message}`);
      } finally { clearTimeout(timer); }
    };
    const section = async (name, fn) => {
      if (only.length && !only.some(filter => name.toLowerCase().includes(filter))) return;
      try { await fn(); ok(`${name}: no document overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); }
      catch (e) {
        failed++; console.error(`FAIL [${label}] ${name}: ${e.stack}`);
        if (e instanceof CaptureError) throw e;
        console.error('DIAGNOSTIC', JSON.stringify(await page.evaluate(() => {
          const g = window.__galaxy;
          return { scenes: [...document.querySelectorAll('[data-scene]:not([data-world] *)')].map(el => ({ id: el.dataset.scene, animation: el.dataset.anim })),
            galaxy: g ? { k: g.cam.k, x: g.cam.cx, y: g.cam.cy, rate: g.rate, s2Clock: g.s2Clock, reduced: g.reduced, flight: g.flight, frameMs: g.frameMs } : null,
            cosmosMissions: JSON.parse(localStorage.getItem('apsis:cosmos:missions') || '[]') };
        })));
      }
    };

    await section('sandbox', async () => {
      await open('sandbox');
      const cv = page.getByRole('application', { name: 'Gravity field. Drag to fling a world.', exact: true });
      const box = await cv.boundingBox();
      await click('Remove every body');
      await page.waitForFunction(() => window.__apsis.count() === 0);
      ok('Clear empties sandbox', true);
      const before = await page.evaluate(() => window.__apsis.count());
      await cv.dispatchEvent('pointerdown', { button: 0, pointerId: 61, pointerType: 'touch', clientX: box.x + box.width * .8, clientY: box.y + box.height * .28, bubbles: true });
      await cv.dispatchEvent('pointercancel', { pointerId: 61, pointerType: 'touch', clientX: box.x + box.width * .8, clientY: box.y + box.height * .28, bubbles: true });
      ok('cancelled sandbox touch creates no body', await page.evaluate(n => window.__apsis.count() === n, before));
      await click('Restore the sample system');
      await page.waitForFunction(() => window.__apsis.count() > 1);
      await click('Pause');
      const snapshot = await page.evaluate(() => JSON.stringify(window.__apsis.snapshot()));
      await page.waitForTimeout(200);
      ok('Pause holds sandbox physics', await page.evaluate(s => JSON.stringify(window.__apsis.snapshot()) === s, snapshot));
      const point = await page.evaluate(() => { const b = window.__apsis.engine.bodies[0]; return window.__apsis.toScreen(b.x, b.y); });
      await cv.dispatchEvent('pointerdown', { pointerId: 62, button: 0, pointerType: 'mouse', clientX: point.x, clientY: point.y, bubbles: true });
      ok('sandbox pointer holds the selected body before blur', await page.evaluate(() => window.__apsis.engine.pinId !== null));
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      ok('blur releases a held sandbox body', await page.evaluate(() => window.__apsis.engine.pinId === null));
      const groups = page.getByRole('tablist', { name: 'Preset group' });
      for (const group of await groups.getByRole('tab').all()) {
        await group.click();
        const buttons = await page.getByRole('group', { name: 'Preset', exact: true }).getByRole('button').all();
        for (const button of buttons) { await button.click(); assert.equal(await button.getAttribute('aria-pressed'), 'true'); }
        ok(`sandbox catalogue group: ${await group.innerText()}`, buttons.length > 0);
      }
      for (const label of ['Time scale','Epoch time-lapse']) {
        const slider = page.getByLabel(label, { exact: true });
        await range(slider, await slider.getAttribute('max')); await range(slider, await slider.getAttribute('min'));
        ok(`sandbox slider boundaries: ${label}`, true);
      }
      await click('Trails'); await click('Trails');
      await click('Pan instead of flinging'); await click('Pan instead of flinging');
      await click('Play');
      await shot('sandbox');
    });

    await section('Earth orbit', async () => {
      await open('orbit:earth-orbit');
      for (const name of ['LEO', 'MEO', 'GEO', 'Moon']) { await click(name); }
      ok('all four Earth camera presets respond', await page.evaluate(() => window.__apsisEarth.camera().viewKm === 440000));
      await click('Layers & orbits');
      const constellationButtons = layer.locator('button').filter({ hasText: /^(GPS|Galileo|GLONASS|BeiDou|Starlink-style|Iridium|OneWeb|Weather|Recon|Stations)/ });
      for (const button of await constellationButtons.all()) { if (await button.isVisible()) { await button.click(); await button.click(); } }
      await range(layer.getByLabel('Swarm density'), .5);
      await click('Lagrange L1–L5'); await click('Continents'); await click('Continents');
      ok('Earth layers and density remain usable', (await layer.innerText()).includes('Lagrange points'));
      await click('Kessler syndrome demo');
      await click('Smash a satellite'); await click('Reset'); await click('Leave Kessler demo');
      ok('Kessler demo starts, triggers and resets', true);
      await click('Hide');
      await click('Fly');
      await page.waitForFunction(() => window.__apsisFlight?.snapshot());
      const heading = () => page.evaluate(() => window.__apsisFlight.snapshot().heading);
      const a0 = await heading(); await page.keyboard.down('a');
      await page.waitForFunction(h => { const d = window.__apsisFlight.snapshot().heading - h; return Math.atan2(Math.sin(d), Math.cos(d)) > .05; }, a0);
      await page.keyboard.up('a'); const a1 = await heading();
      ok('A rotates the ship left on the top-down view', Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) > .05);
      const d0 = await heading(); await page.keyboard.down('d');
      await page.waitForFunction(h => { const d = window.__apsisFlight.snapshot().heading - h; return Math.atan2(Math.sin(d), Math.cos(d)) < -.05; }, d0);
      await page.keyboard.up('d'); const d1 = await heading();
      ok('D rotates the ship right on the top-down view', Math.atan2(Math.sin(d1 - d0), Math.cos(d1 - d0)) < -.05);
      await page.keyboard.down('w'); await page.keyboard.down('ArrowUp'); await page.keyboard.up('w');
      ok('releasing one thrust key preserves the other held key', await page.evaluate(() => window.__apsisFlight.snapshot().pad.thrust));
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      ok('blur releases all flight controls', await page.evaluate(() => { const p = window.__apsisFlight.snapshot().pad; return !p.thrust && !p.left && !p.right && !p.up && !p.down; }));
      await page.keyboard.up('ArrowUp');
      const flyTime = await page.evaluate(() => window.__apsisFlight.snapshot().time);
      await click('Fly');
      ok('reselecting Fly preserves the current flight', await page.evaluate(t => window.__apsisFlight.snapshot().time >= t, flyTime));
      await click('Planner');
      ok('manual flight planner opens', (await layer.innerText()).includes('Circularize'));
      for (const name of ['Circularize @ Ap','@ Pe','Hohmann → GEO','Trans-lunar']) {
        await click(name); ok(`existing flight planner: ${name}`, !(await layer.innerText()).includes('NaN'));
      }
      await click('Planner');
      await layer.getByRole('button', { name: /Dock.*practice/ }).click();
      await page.waitForFunction(() => !!window.__apsisFlight.snapshot().dock);
      ok('manual docking practice opens', true);
      await click('Leave');
      await click('Missions');
      const missionTitles = await layer.locator('button b.text-sm').allTextContents();
      ok('all seven existing flight setup cards are listed', missionTitles.length === 7);
      for (const title of missionTitles) {
        if (!await layer.locator('button b.text-sm').count()) await click('Missions');
        await layer.locator('button').filter({ has: page.locator('b.text-sm').filter({ hasText: title }) }).first().click();
        ok(`Earth flight mission setup: ${title}`, await page.evaluate(() => Number.isFinite(window.__apsisFlight.snapshot()?.heading)));
      }
      await click('Launch');
      await range(layer.getByLabel('Pitch kick'), 2.5);
      await click(/🚀 Launch/);
      await layer.getByRole('button', { name: 'Reset', exact: true }).waitFor({ state: 'visible' });
      await click('Pause'); await click('Reset');
      await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent === '🚀 Launch'));
      ok('Earth launch resets to a configurable pad', await layer.getByLabel('Pitch kick').isEnabled());
      await click('Re-entry');
      const sliders = layer.locator('input[type=range]');
      if (await sliders.count()) await range(sliders.first(), await sliders.first().getAttribute('min'));
      ok('re-entry controls render finite readouts', !(await layer.innerText()).includes('NaN'));
      await click('Begin entry'); await click('Up'); await click('Down'); await click('Deploy chute'); await click('Reset');
      ok('re-entry lift, chute and reset remain usable', await layer.getByRole('button', { name: 'Begin entry', exact: true }).isVisible());
      await shot('orbit-reentry');
    });

    await section('Solar System', async () => {
      await open('solar:scene');
      await page.waitForFunction(() => window.__apsisSolar?.snapshot);
      const solarFooter = layer.getByRole('button', { name: 'Bodies', exact: true }).locator('..');
      ok('solar footer labels retain their width in the scrolling row', await solarFooter.locator('button').evaluateAll(buttons => buttons.every(b => b.scrollWidth <= b.clientWidth + 1)));
      await click('View'); await click('Habitable zone');
      ok('habitable zone toggle changes the simulation', await page.evaluate(() => window.__apsisSolar.snapshot().hz));
      await click('Bodies'); await click('Real Solar System (one click)');
      ok('solar reset synchronizes the habitable-zone flag', await page.evaluate(() => !window.__apsisSolar.snapshot().hz));
      await click('Clear');
      ok('solar Clear removes all bodies', await page.evaluate(() => window.__apsisSolar.snapshot().bodies === 0));
      await click('Earth');
      ok('catalogue Earth adds its required Sun', await page.evaluate(() => { const s = window.__apsisSolar.snapshot(); return s.ids.includes('earth') && s.ids.includes('sun'); }));
      await click('Follow');
      ok('Follow targets the selected world', await page.evaluate(() => window.__apsisSolar.snapshot().follow));
      await click('Fit all');
      ok('Fit all clears Follow consistently', await page.evaluate(() => !window.__apsisSolar.snapshot().follow));
      await click('Pause');
      const time = await page.evaluate(() => window.__apsisSolar.snapshot().time);
      await page.waitForTimeout(220);
      ok('solar Pause holds its clock', await page.evaluate(t => window.__apsisSolar.snapshot().time === t, time));
      await click('Missions');
      for (const name of ['Moon orbit', 'Capture a comet', 'Jupiter slingshot', 'Keep the Solar System stable for 60 s', 'Make Earth habitable-zone safe']) {
        if (!await layer.getByRole('button', { name: new RegExp('^' + name) }).count()) await click('Missions');
        await layer.getByRole('button', { name: new RegExp('^' + name) }).click();
        await page.waitForFunction(() => !!window.__apsisSolar.snapshot().mission);
        await layer.locator('strong').filter({ hasText: name }).waitFor({ state: 'visible' });
        ok(`solar mission setup: ${name}`, await page.evaluate(() => !window.__apsisSolar.snapshot().paused && window.__apsisSolar.snapshot().bodies > 0));
      }
      const mission = await page.evaluate(() => window.__apsisSolar.snapshot().mission);
      await click('Retry');
      ok('Retry preserves the currently displayed Solar mission', await page.evaluate(id => window.__apsisSolar.snapshot().mission === id, mission));
      await click('Hint');
      await click('Bodies'); await click('Earth'); await click('Bodies');
      await click('More');
      await shot('solar-mission-info');
      const cards = await layer.getByRole('button', { name: 'Close info', exact: true }).evaluate(close => {
        const info = close.parentElement.parentElement;
        const scene = close.closest('[data-scene]');
        const retry = [...scene.querySelectorAll('button')].find(b => b.textContent === 'Retry');
        const mission = retry.parentElement.parentElement;
        const m = mission.getBoundingClientRect(), i = info.getBoundingClientRect();
        return { missionBottom: m.bottom, infoTop: i.top };
      });
      ok('solar mission and expanded body cards do not overlap', !mobile || cards.infoTop >= cards.missionBottom);
      await click('Less'); await click('Close info');
      ok('solar expanded body details collapse and close', await layer.getByRole('button', { name: 'Close info', exact: true }).count() === 0);
      await click('Leave');
      ok('leaving a solar mission restores the catalogue', await page.evaluate(() => !window.__apsisSolar.snapshot().mission && window.__apsisSolar.snapshot().tool === 'fling'));
      await shot('solar');
    });

    await section('Beyond planets', async () => {
      await open('local:scene');
      await page.waitForFunction(() => window.__apsisLocal?.markers().length);
      const cv = layer.locator('canvas');
      const p = await page.evaluate(() => ({ x: window.__apsisLocal.x, y: window.__apsisLocal.y }));
      const b = await cv.boundingBox();
      const touch = await context.newCDPSession(page);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 55, x: b.x + 200, y: b.y + 300 }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 55, x: b.x + 250, y: b.y + 320 }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await touch.detach();
      ok('Local touch drag follows pointer coordinates', await page.evaluate(p => window.__apsisLocal.x === p.x + 50 && window.__apsisLocal.y === p.y + 20, p));
      const marker = await page.evaluate(() => window.__apsisLocal.markers().find(m => m.id === 'voyager-1'));
      await cv.click({ position: { x: marker.x, y: marker.y } });
      ok('Voyager marker opens its existing details', (await layer.innerText()).includes('Position is approximate'));
      await shot('local');
    });

    await section('Milky Way', async () => {
      await open('galaxy:milky-way');
      await page.waitForFunction(() => window.__galaxy);
      await click('Pause time');
      await click('Layers');
      for (const [name, key] of [['Dark matter','dm'],['Region labels','labels'],['Famous objects','objects'],['Dust lanes','dust'],['Clusters','clusters'],['Distance rings','rings']]) {
        const before = await page.evaluate(k => window.__galaxy.layers[k], key);
        await click(name);
        ok(`galaxy layer: ${name}`, await page.evaluate(([k,b]) => window.__galaxy.layers[k] !== b, [key, before]));
      }
      await range(layer.getByLabel(/^Tilt:/), 45); await range(layer.getByLabel(/^Rotate:/), 80);
      ok('galaxy orientation sliders set the camera', await page.evaluate(() => Math.abs(window.__galaxy.cam.tilt - Math.PI / 4) < .01));
      await click('Show rotation curve'); await click('Hide rotation curve');
      await click('Reset time'); await click('Clear clusters'); await click('Clusters'); await click('Layers');
      await click('Fling');
      const flingHint = layer.getByRole('button', { name: 'Press on the disc, drag backwards, release to launch a cluster', exact: true });
      ok('galaxy Fling hint stays above its cluster controls', await flingHint.evaluate(el => {
        const footer = el.closest('[data-scene]').querySelector('.dock-safe');
        return el.getBoundingClientRect().bottom <= footer.getBoundingClientRect().top;
      }));
      await click('Press on the disc, drag backwards, release to launch a cluster');
      await page.waitForFunction(() => {
        const scene = document.querySelector('[data-scene="galaxy:milky-way"]:not([data-world] *)');
        const footer = scene?.querySelector('.dock-safe');
        const scale = scene?.querySelector('[style*="bottom: max(8.25rem"]');
        return footer && scale && scale.getBoundingClientRect().height > 0 && scale.getBoundingClientRect().bottom <= footer.getBoundingClientRect().top;
      });
      ok('galaxy scale stays above the extra Fling controls', true);
      await shot('galaxy-fling');
      const galaxyCanvas = layer.getByLabel('Interactive map of the Milky Way', { exact: true });
      const gbox = await galaxyCanvas.boundingBox();
      const touch = await context.newCDPSession(page);
      const start = { id: 81, x: gbox.x + gbox.width * .6, y: gbox.y + gbox.height * .52 };
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...start, x: start.x - 30, y: start.y + 20 }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      ok('galaxy touch fling launches a visible cluster and resumes its clock', await page.evaluate(() => window.__galaxy.clusters.clusters.length === 1 && window.__galaxy.layers.clusters && window.__galaxy.rate > 0));
      await click('Pause time');
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...start, id: 82 }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...start, id: 82, x: start.x - 20 }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await touch.detach();
      ok('cancelled galaxy touch adds no cluster and leaves time paused', await page.evaluate(() => window.__galaxy.clusters.clusters.length === 1 && window.__galaxy.rate === 0));
      for (const name of ['Tilt','Fling','Wave','Explore']) { await click(name); }
      ok('all existing galaxy tools can be selected', await page.evaluate(() => window.__galaxy.tool === 'pan'));
      await click('Galactic year');
      await page.waitForFunction(() => window.__galaxy.t > 0);
      await click('Pause time');
      ok('galactic-year demo can be paused', await page.evaluate(() => window.__galaxy.rate === 0));
      await click('Reset view');
      await page.waitForFunction(() => !window.__galaxy.flight && Math.abs(window.__galaxy.cam.cx) < 1 && Math.abs(window.__galaxy.cam.cy) < 1);
      const core = await page.evaluate(() => { const p = [0, 0, 0]; window.__galaxy.cam.project(0, 0, 0, p); return { x: p[0], y: p[1] }; });
      await galaxyCanvas.click({ position: core });
      await click('Watch S2');
      await page.waitForFunction(() => window.__galaxy.s2Clock > .4 && window.__galaxy.cam.k >= 2500);
      ok('Watch S2 opens and advances the existing stellar orbit', true);
      await click('Pause time');
      const s2Clock = await page.evaluate(() => window.__galaxy.s2Clock);
      await page.waitForTimeout(220);
      ok('galaxy Pause holds the visible S2 clock', await page.evaluate(t => window.__galaxy.s2Clock === t, s2Clock));
      await click('Watch S2');
      await page.waitForFunction(t => window.__galaxy.s2Clock > t, s2Clock);
      ok('explicit Watch S2 resumes the paused stellar orbit', true);
      await click('Close info card'); await click('Reset view');
      await click('Find the Sun'); await click('Hint'); await click('Close');
      ok('galaxy mission hint and dismissal work with malformed saved progress', await page.evaluate(() => window.__galaxy.mission === null));
      await shot('galaxy');
    });

    await section('Universe', async () => {
      await open('cosmos:universe');
      for (const name of ['Labels','Hubble sphere','Horizon & CMB']) { await click(name); await click(name); }
      await range(layer.getByLabel('Zoom level (logarithmic)'), 2.5);
      ok('universe logarithmic zoom stays finite', await page.evaluate(() => Number.isFinite(window.__apsisCosmos?.l)));
      await click('Collision');
      if (await layer.getByRole('button', { name: '❚❚ Pause', exact: true }).count()) await click('❚❚ Pause');
      await range(layer.getByLabel('Time from now (billions of years)'), 7);
      await page.waitForFunction(() => document.body.textContent.includes('Merged: one giant elliptical'));
      ok('collision scrubbing reaches the merger', true);
      await click('↺ Now');
      await page.waitForFunction(() => document.body.textContent.includes('+0.00 billion years'));
      ok('collision reset returns to today', true);
      for (const speed of ['0.25 Gyr/s', '0.5 Gyr/s', '1 Gyr/s', '2 Gyr/s']) {
        await click(speed);
        ok(`collision rate: ${speed}`, await layer.getByRole('button', { name: speed, exact: true }).getAttribute('aria-pressed') === 'true');
      }
      await click('Exotic Zoo');
      const variants = {
        Pulsar: ['Crab (33 ms)', 'B1919+21 (1.337 s)', 'Millisecond (716 Hz)'],
        'Gamma-ray burst': ['Long (collapsar)', 'Short (merger)'],
        'Supermassive black holes': ['Sgr A*', 'M87*'],
      };
      for (const name of ['Quasar','Blazar','Pulsar','Magnetar','Gamma-ray burst','Kilonova','Merging black holes','Supermassive black holes',"Hoag's Object",'Bullet Cluster']) {
        await click(name);
        ok(`existing exotic view: ${name}`, await layer.locator('canvas').getAttribute('aria-label') === `Illustration: ${name}`);
        for (const variant of variants[name] ?? []) {
          await click(variant);
          ok(`exotic variant: ${variant}`, await layer.getByRole('button', { name: variant, exact: true }).getAttribute('aria-pressed') === 'true');
        }
        const codex = layer.getByRole('button', { name: /^Codex:/ });
        if (await codex.count()) {
          await click(await codex.innerText());
          const hide = layer.getByRole('button', { name: /^Hide:/ });
          ok(`existing exotic explanation: ${name}`, await hide.getAttribute('aria-expanded') === 'true');
          await click(await hide.innerText());
        }
      }
      await click('Merging black holes'); await click('🔊 Hear the chirp');
      await click('❚❚ Pause'); await click('▶ Animate');
      ok('exotic pause and explicit animation controls respond', await layer.getByRole('button', { name: '❚❚ Pause', exact: true }).getAttribute('aria-pressed') === 'true');
      await click('Zoom out');
      await layer.getByTitle('Missions', { exact: true }).click();
      ok('existing Cosmos mission list opens', await layer.getByRole('dialog', { name: 'Missions', exact: true }).isVisible());
      await layer.getByTitle('Close missions', { exact: true }).click();
      await click('10ⁿ');
      const dialog = layer.getByRole('dialog', { name: 'Powers of ten scale ladder' });
      for (const button of (await dialog.locator('[data-rung]').all()).slice(0, 10)) await button.click();
      await dialog.getByRole('button', { name: 'Close scale ladder' }).click();
      ok('scale ladder opens, selects ten existing rungs and closes', true);
      ok('Cosmos collision, zoo, chirp and ladder actions save their existing missions', await page.evaluate(() => {
        const done = JSON.parse(localStorage.getItem('apsis:cosmos:missions') || '[]');
        return ['milkomeda', 'zoo', 'chirp', 'ladder'].every(id => done.includes(`cosmos:m-${id}`));
      }));
      await shot('cosmos');
    });

    await section('Cosmic Timeline', async () => {
      await open('cosmos:timeline');
      const input = layer.getByLabel('Cosmic time (logarithmic: seconds as a power of ten)');
      for (const value of [-40, -32, 3, 13.1, 17.64, 30, 100, 108]) {
        await range(input, value); await page.waitForTimeout(130);
        const expectedMission = value === 13.1 ? 'cosmos:m-cmb' : value === 108 ? 'cosmos:m-heat' : null;
        if (expectedMission) await page.waitForFunction(id => JSON.parse(localStorage.getItem('apsis:cosmos:missions') || '[]').includes(id), expectedMission);
        ok(`timeline at 10^${value} seconds has no NaN`, !(await layer.innerText()).includes('NaN'));
      }
      for (const name of ['Expansion','Dark matter','Dark energy']) { await click(name); await click(name); }
      ok('timeline CMB, heat-death and dark-matter actions save their existing missions', await page.evaluate(() => {
        const done = JSON.parse(localStorage.getItem('apsis:cosmos:missions') || '[]');
        return ['cmb', 'heat', 'nodm'].every(id => done.includes(`cosmos:m-${id}`));
      }));
      await layer.getByRole('button', { name: 'Today', exact: true }).first().click(); await click('▶ Tour all epochs'); await click('❚❚ Stop tour');
      ok('timeline toggles, Today and tour controls respond', true);
      await shot('timeline');
    });
    ok('no JavaScript page errors', errors.length === 0 || (console.error(errors), false));
  } finally { await browser.close(); }
}
for (const label of vp === 'both' ? ['desktop','mobile'] : [vp]) await run(label);
console.log(JSON.stringify({ suite: 'world-tuning', passed, failed }));
if (failed) process.exitCode = 1;
