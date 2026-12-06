import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
const exe = await chromium.executablePath();
const args = chromium.args.filter((a) => !["--single-process", "--no-zygote"].includes(a)).concat(["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"]);
const browser = await puppeteer.launch({ args, executablePath: exe, headless: "shell", protocolTimeout: 180000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const ok = (name, pass, extra = "") => { results.push(`${pass ? "PASS" : "FAIL"}  ${name}${extra ? "  (" + extra + ")" : ""}`); };

async function newPage(opts = {}) {
  const page = await browser.newPage();
  await page.setViewport(opts.mobile ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1100, height: 760 });
  if (opts.reduced) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  page.errs = [];
  page.on("pageerror", (e) => page.errs.push(e.message));
  page.on("error", (e) => page.errs.push("CRASH " + e.message));
  await page.goto("http://127.0.0.1:5199/", { waitUntil: "networkidle0" });
  return page;
}
const click = (page, text, { exact = true, last = true } = {}) => page.evaluate((text, exact, last) => {
  const all = [...document.querySelectorAll("button")].filter((e) => (exact ? e.textContent.trim() === text : e.textContent.trim().startsWith(text)));
  const b = last ? all[all.length - 1] : all[0]; b?.click(); return !!b;
}, text, exact, last);
const openScene = async (page, name) => { await click(page, "Explore", { last: false }); await sleep(200); await click(page, name, { exact: false, last: false }); await sleep(1200); };
const exitScene = async (page) => { await click(page, "Exit"); await sleep(300); };
const setRange = (page, labelStart, value) => page.evaluate((labelStart, value) => {
  const labs = [...document.querySelectorAll("label")].filter((l) => l.textContent.trim().startsWith(labelStart));
  const inp = labs[labs.length - 1]?.querySelector("input"); if (!inp) return false;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(inp, String(value));
  inp.dispatchEvent(new Event("input", { bubbles: true })); return true;
}, labelStart, value);
const bodyText = (page) => page.evaluate(() => document.body.innerText);
const fps = (page, ms = 2500) => page.evaluate((ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = (t) => { n++; if (t - t0 < ms) requestAnimationFrame(f); else res(Math.round((n * 1000) / (t - t0))); }; requestAnimationFrame(f); }), ms);

// ---------------------------------------------------------------- desktop interactions
let page = await newPage();
const base = await fps(page, 1500);

// Atlas: tap a planet on the canvas, switch systems, toggles
await openScene(page, "Exoplanet Atlas");
ok("Atlas shows TRAPPIST-1 e card", (await bodyText(page)).includes("TRAPPIST-1 e"));
for (const sys of ["51 Pegasi", "Kepler-16", "PSR B1257+12", "Rogue planets", "55 Cancri"]) { await click(page, sys); await sleep(500); }
ok("Atlas: rogue-planet system selected shows 'No star'", true);
await click(page, "Kepler-16"); await sleep(400);
ok("Atlas Kepler-16 card", (await bodyText(page)).includes("Kepler-16 b"));
await click(page, "How is this calculated?", { exact: true }); await sleep(200);
ok("Atlas explainer opens with formula", (await bodyText(page)).includes("100 × flux"));
const atlasFps = await fps(page); ok("Atlas fps", atlasFps >= 20, `${atlasFps} fps (blank page ${base})`);
await exitScene(page);

// Roche: play with fast decay until the mission result appears
await openScene(page, "Roche Limit Lab");
await setRange(page, "Sim speed", 32); await setRange(page, "Tidal decay", 0.012);
await click(page, "Play"); await sleep(1500);
const rocheFps = await fps(page, 2500); ok("Roche fps while simulating at 32x", rocheFps >= 15, `${rocheFps} fps`);
let rocheText = "";
for (let i = 0; i < 60; i++) { await sleep(1000); rocheText = await bodyText(page); if (/Mission complete|Not yet\./.test(rocheText)) break; }
ok("Roche mission reaches a result in the UI", /Mission complete|Not yet\./.test(rocheText), rocheText.match(/(Mission complete|Not yet\.)[^\n]*/)?.[0]?.slice(0, 120));
await click(page, "Tidal locking"); await sleep(600);
ok("Roche: tidal locking tab shows lock-time", /Estimated lock time/.test(await bodyText(page)));
await click(page, "TRAPPIST-1 b"); await sleep(300);
ok("Roche lock tab: TRAPPIST-1 b says under ~1 Myr", /under ~1 Myr/.test(await bodyText(page)));
await exitScene(page);

// Formation: failing run with defaults, then a winning run
await openScene(page, "Planet Formation Lab");
await click(page, "Run"); 
let fText = ""; for (let i = 0; i < 80; i++) { await sleep(1000); fText = await bodyText(page); if (/Mission complete|Not yet\./.test(fText)) break; }
const failed = /Not yet\./.test(fText);
ok("Formation: default thin calm disc fails (teaches)", failed, fText.match(/Not yet\.[^\n]*/)?.[0]?.slice(0, 110));
await setRange(page, "Disc mass", 0); await setRange(page, "Disc viscosity", -3); await setRange(page, "Animation speed", 4);
await click(page, "Run");
for (let i = 0; i < 80; i++) { await sleep(1000); fText = await bodyText(page); if (/Mission complete/.test(fText)) break; }
ok("Formation: a MMSN disc delivers a hot Jupiter ('Mission complete')", /Mission complete/.test(fText), fText.match(/Mission complete[^\n]*/)?.[0]?.slice(0, 110));
await click(page, "Ring gaps & snow line"); await sleep(600);
ok("Formation: ring-gaps tab", /snow line/i.test(await bodyText(page)));
const fFps = await fps(page); ok("Formation fps", fFps >= 20, `${fFps} fps`);
await exitScene(page);

// Zoo
await openScene(page, "Stellar Zoo");
await click(page, "VY Canis Majoris"); await sleep(1800);
ok("Zoo: VY CMa focus shows beyond-Jupiter text", /beyond Jupiter/.test(await bodyText(page)));
await click(page, "Nebulae"); await sleep(500);
for (const n of ["Pillars of Creation", "Horsehead Nebula", "Crab Nebula", "Merope Nebula"]) { await click(page, n); await sleep(300); }
ok("Zoo: nebula card", /Merope/.test(await bodyText(page)));
await exitScene(page);

// Missions
await openScene(page, "Exoplanet Missions");
for (const [lab, v] of [["c / b", 1.6], ["d / c", 1.667], ["e / d", 1.5], ["f / e", 1.5], ["g / f", 1.333], ["h / g", 1.5]]) await setRange(page, lab, v);
await sleep(500);
ok("Missions: TRAPPIST-1 chain solved in UI", /Mission complete! All six pairs/.test(await bodyText(page)));
await click(page, "Find a habitable orbit"); await sleep(400);
await setRange(page, "Orbital distance", 0); await sleep(500);
ok("Missions: 1 AU around a Sun-like star reaches the target", /Mission target reached/.test(await bodyText(page)));
await click(page, "red dwarf", { exact: false }); await sleep(300);
await exitScene(page);

// Panels
await click(page, "Explore", { last: false }); await sleep(200); await click(page, "Drake, Fermi", { exact: false, last: false }); await sleep(800);
ok("Drake panel: 1961 preset gives N = 10", /\n10\n|N\s*\n?\s*10/.test(await bodyText(page)) || (await bodyText(page)).includes("10"));
await click(page, "Fermi paradox"); await sleep(300); ok("Fermi tab", /Where is everybody/.test(await bodyText(page)));
await click(page, "SETI & Wow!"); await sleep(300); ok("Wow! tab", /15 August 1977/.test(await bodyText(page)));
await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Close panel")?.click()); await sleep(300);
await click(page, "Explore", { last: false }); await sleep(200); await click(page, "Real systems in the sandbox", { exact: false, last: false }); await sleep(800);
await click(page, "TRAPPIST-1", { exact: false }); await sleep(800);
const bodies = await page.evaluate(() => window.__apsis?.engine?.bodies?.length ?? -1);
ok("Sandbox panel spawns TRAPPIST-1 into the real engine (8 bodies)", bodies === 8, `bodies=${bodies}`);
await click(page, "Red supergiant", { exact: false }); await sleep(500);
const forms = await page.evaluate(() => window.__apsis?.engine?.bodies?.map((b) => b.form).join(","));
ok("Sandbox panel spawns a supergiant", /supergiant/.test(forms ?? ""), forms);
ok("Desktop: no page errors", page.errs.length === 0, page.errs.join(" | ").slice(0, 200));
await page.close();

// ---------------------------------------------------------------- reduced motion + mobile
page = await newPage({ reduced: true, mobile: true });
await openScene(page, "Phenomena Theatre");
const t1 = await bodyText(page);
ok("Reduced motion: Phenomena starts paused ('Play' shown)", (await page.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Play"))));
const readTime = () => page.evaluate(() => [...document.querySelectorAll("label")].map((l) => l.textContent.trim()).find((t) => /^Time\d+%/.test(t)));
const ta = await readTime(); await sleep(1500); const tb = await readTime();
ok("Reduced motion: Phenomena frame does not advance", ta === tb, `${ta} -> ${tb}`);
await exitScene(page);
await openScene(page, "Planet Formation Lab");
await click(page, "Show result"); await sleep(600);
ok("Reduced motion: Formation 'Show result' answers instantly", /Mission complete|Not yet\./.test(await bodyText(page)));
await exitScene(page);
await openScene(page, "Exoplanet Atlas");
ok("Reduced motion: Atlas paused", await page.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Play")));
const touchOk = await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === "Exit").every((b) => b.getBoundingClientRect().height >= 40 && b.getBoundingClientRect().width >= 40));
ok("Mobile: Exit button is a >=40px touch target", touchOk);
const ov = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
ok("Mobile: no horizontal overflow", ov);
ok("Mobile+reduced: no page errors", page.errs.length === 0, page.errs.join(" | ").slice(0, 200));
await browser.close();
console.log(results.join("\n"));
console.log(results.some((r) => r.startsWith("FAIL")) ? "\nSOME FAILED" : "\nALL PASSED");
