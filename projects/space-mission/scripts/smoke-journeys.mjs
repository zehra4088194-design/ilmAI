// End-to-end checks using real user buttons and the read-only Journeys snapshot.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { browserLaunchOptions } from "./browser-launch.mjs";
import { captureViewport } from "./capture-viewport.mjs";

const args = process.argv.slice(2);
const url = args.find((arg) => arg.startsWith("http")) ?? "http://127.0.0.1:8080/?welcome=0";
const shots = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
const only = args.includes("--vp") ? args[args.indexOf("--vp") + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });
let passed = 0;
let failed = 0;
const check = (label, value) => {
  if (value) { passed++; console.log(`ok   ${label}`); }
  else { failed++; console.error(`FAIL ${label}`); }
};

async function run(label, viewport, mobile) {
  const browser = await chromium.launch(browserLaunchOptions());
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("requestfailed", (request) => {
    if (request.url().startsWith(new URL(url).origin) && !/ERR_ABORTED/.test(request.failure()?.errorText ?? "")) errors.push(`Local asset failed: ${request.url()}`);
  });
  const state = () => page.evaluate(() => window.__apsisJourneys?.snapshot());
  const waitPhase = (phase, timeout = 5000) => page.waitForFunction((value) => window.__apsisJourneys?.snapshot().phase === value, phase, { timeout });
  const shot = async (name) => { if (shots) await captureViewport(page, `${shots}/${label}-journeys-${name}.png`); };
  const open = async () => {
    await page.waitForFunction(() => window.__apsisEarth && window.__apsisIds?.scenes.includes("journeys:scene"), null, { timeout: 45000 });
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.getByRole("menu", { name: "Menu", exact: true }).waitFor({ state: "visible" });
    await page.getByRole("menu").getByRole("button", { name: /^Journeys/ }).first().click();
    await waitPhase("choose");
    await page.waitForTimeout(1000); // finish scene transition before interacting
  };
  const choose = async (id) => {
    await page.locator(`[data-journey-destination="${id}"]`).click();
    await waitPhase("ready");
  };
  const windowButton = () => page.getByRole("button", { name: "Wait for the best window", exact: true });
  const launch = async () => {
    const start = Date.now();
    await page.getByRole("button", { name: "Launch", exact: true }).click();
    await waitPhase("flying");
    await waitPhase("result", 25000);
    return (Date.now() - start) / 1000;
  };
  try {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-world]");
    await open();
    check(`[${label}] all seven destinations`, await page.locator("[data-journey-destination]").count() === 7);
    await shot("destinations");
    check(`[${label}] destination cards fit the viewport`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

    await choose("moon");
    await windowButton().click();
    await page.waitForFunction(() => window.__apsisJourneys?.snapshot().windowGood === true);
    let s = await state();
    check(`[${label}] Moon best window is a three-star arrival`, s.windowGood && Math.abs(s.phaseErrorDeg) < 2);
    check(`[${label}] Moon trip is about five days`, s.durationDays > 4.8 && s.durationDays < 5.2);
    const prepButtons = await page.locator('[data-journey-phase="ready"] button:visible').evaluateAll((elements) => elements.map((element) => ({ text: element.textContent, height: element.getBoundingClientRect().height })));
    check(`[${label}] preparation buttons have 44 px tap targets`, prepButtons.length >= 2 && prepButtons.every((button) => button.height >= 43.5));
    await shot("moon-window");
    const flightSeconds = await launch();
    s = await state();
    check(`[${label}] Moon arrives successfully and saves three stars`, s.stars === 3 && s.savedStars.moon === 3);
    check(`[${label}] flight lasts 12–20 real seconds (${flightSeconds.toFixed(1)} s)`, flightSeconds >= 12 && flightSeconds <= 20.5);
    check(`[${label}] Moon quest completed on arrival`, await page.evaluate(() => JSON.parse(localStorage.getItem("apsis:quests:v1") ?? "{}").done?.["quest:moon"] === true));
    await shot("moon-arrival");

    await page.getByRole("button", { name: "Destinations", exact: true }).click();
    await choose("venus");
    s = await state();
    check(`[${label}] an unprepared Venus launch can miss`, !s.windowGood);
    await launch();
    s = await state();
    check(`[${label}] missed trip awards no stars`, s.stars === 0 && !s.savedStars.venus);
    check(`[${label}] miss explains the distance and how to retry`, /Missed by/i.test(await page.locator('[data-journey-phase="result"]').innerText()));
    await shot("miss");
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await waitPhase("ready");
    await windowButton().click();
    check(`[${label}] retry returns to a good launch window`, (await state()).windowGood);

    await page.getByRole("button", { name: "Destinations", exact: true }).click();
    await choose("mars");
    await windowButton().click();
    s = await state();
    check(`[${label}] Mars transfer is about 259 days`, Math.abs(s.durationDays - 259) / 259 < 0.02 && s.windowGood);
    await launch();
    s = await state();
    check(`[${label}] Mars arrives and completes its quest`, s.stars === 3 && await page.evaluate(() => JSON.parse(localStorage.getItem("apsis:quests:v1") ?? "{}").done?.["quest:mars"] === true));
    await shot("mars-arrival");
    await page.getByRole("button", { name: "Next: Jupiter", exact: true }).click();
    await waitPhase("ready");
    check(`[${label}] next destination opens Jupiter`, (await state()).destination === "jupiter");
    check(`[${label}] journeys have no horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector('[data-scene="journeys:scene"]'), null, { timeout: 6000 });
    check(`[${label}] Escape returns to the zoom`, await page.locator("[data-world]").isVisible());
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-world]");
    await open();
    s = await state();
    check(`[${label}] Moon and Mars stars survive reload`, s.savedStars.moon === 3 && s.savedStars.mars === 3);
    await page.getByRole("button", { name: /Exit/ }).first().click();
    await page.waitForFunction(() => !document.querySelector('[data-scene="journeys:scene"]'), null, { timeout: 6000 });
    check(`[${label}] Exit returns to the zoom`, await page.locator("[data-world]").isVisible());
    check(`[${label}] no runtime or local asset errors`, errors.length === 0);
    if (errors.length) console.error(errors.join("\n"));
  } catch (error) {
    check(`[${label}] complete interaction flow: ${error.message}`, false);
    await shot("failure").catch(() => {});
    console.error(error.stack);
  } finally {
    await context.close();
    await browser.close();
  }
}

if (!only || only === "desktop") await run("desktop", { width: 1280, height: 800 }, false);
if (!only || only === "mobile") await run("mobile", { width: 390, height: 844 }, true);
console.log(`\n${passed} passed, ${failed} failed`);
assert.equal(failed, 0, "Journeys smoke checks failed");
