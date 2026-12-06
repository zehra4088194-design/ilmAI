// Focused real-UI regressions for existing Campaign, Codex, Classroom and Settings/Look controls.
// Usage: node scripts/tune-support-checks.mjs URL [--vp desktop|mobile] [--shots DIR] [--only campaign,codex,classroom,settings|visuals]
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { browserLaunchOptions } from "./browser-launch.mjs";
import { captureViewport } from "./capture-viewport.mjs";

const args = process.argv.slice(2);
const url = args[0]?.startsWith("http") ? args[0] : "http://127.0.0.1:8080/?welcome=0";
const value = (flag) => args.includes(flag) ? args[args.indexOf(flag) + 1] : null;
const vp = value("--vp");
const shots = value("--shots");
const only = value("--only")?.split(",");
if (shots) mkdirSync(shots, { recursive: true });
const results = [];
const captureErrors = [];
class CaptureError extends Error {}
const downloadedText = async (download) => {
  const stream = await download.createReadStream();
  assert.ok(stream, "download stream exists");
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
};

async function run(label, viewport, mobile) {
  const browser = await chromium.launch(browserLaunchOptions());
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  page.setDefaultTimeout(18000);
  const errors = [];
  const optionalRequests = new Set();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("requestfailed", (request) => {
    if (/fonts\.(googleapis|gstatic)\.com|grok\.com\//.test(request.url())) optionalRequests.add(new URL(request.url()).hostname);
    else if (request.url().startsWith(new URL(url).origin) && !/ERR_ABORTED/.test(request.failure()?.errorText ?? "")) errors.push(`Local asset: ${request.url()}`);
  });
  const ok = (name, condition = true) => {
    assert.ok(condition, name);
    results.push({ ok: true, viewport: label, name });
    console.log(`ok [${label}] ${name}`);
  };
  const shot = async (name) => {
    if (!shots) return;
    let timer;
    try {
      await Promise.race([
        captureViewport(page, `${shots}/${label}-support-${name}.png`),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Capture cleanup exceeded 35 seconds")), 35000); }),
      ]);
    } catch (error) {
      throw new CaptureError(`Screenshot unavailable [${label}] ${name}: ${error.message}`);
    } finally { clearTimeout(timer); }
  };
  const targets = async (scope, name, required = mobile) => {
    if (!required) return;
    const undersized = await scope.evaluate((root) => Array.from(root.querySelectorAll("button, select, summary, input:not([type=hidden]), textarea")).flatMap((el) => {
      if (!el.getClientRects().length) return [];
      const target = el instanceof HTMLInputElement && /^(checkbox|radio)$/.test(el.type) ? el.closest("label") ?? el : el;
      const rect = target.getBoundingClientRect();
      return rect.width < 43.5 || rect.height < 43.5 ? [{ label: el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 70) || el.tagName, width: Math.round(rect.width), height: Math.round(rect.height) }] : [];
    }));
    assert.deepEqual(undersized, [], `${name}: undersized touch targets`);
    ok(`${name}: touch targets are at least 44 px`);
  };
  const fit = async (scope, name) => {
    ok(name, await scope.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    ok(`${name}: page width`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  };
  const boot = async () => {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__apsis?.engine && window.__apsisIds?.panels.includes("settings:panel") && window.__apsisCampaign?.tracker.getView().ready, null, { timeout: 60000 });
    await page.getByRole("button", { name: "Menu", exact: true }).waitFor();
  };
  const open = async (group, title, id) => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const menu = page.getByRole("menu", { name: "Menu", exact: true });
    await menu.locator("summary").filter({ hasText: /^More/ }).click();
    await menu.locator(`section[aria-label="${group}"]`).getByRole("button", { name: title, exact: true }).click();
    const panel = page.locator(`[data-apsis-panel="${id}"]`);
    await panel.waitFor();
    await targets(panel, title);
    return panel;
  };
  const close = async (panel) => {
    await panel.getByRole("button", { name: /^(Close( campaign| Codex| settings| Look panel)?|بند کریں)$/i }).first().click();
    await panel.waitFor({ state: "detached" });
  };
  const tab = async (panel, name) => {
    await panel.getByRole("tab", { name, exact: true }).click();
    await panel.getByRole("tab", { name, exact: true, selected: true }).waitFor();
    await targets(panel, name);
  };
  const download = async (button) => {
    const promised = page.waitForEvent("download");
    await button.click();
    return downloadedText(await promised);
  };
  await context.addInitScript(() => {
    if (window.top !== window) return;
    if (sessionStorage.getItem("apsis-support-qa-seeded")) return;
    sessionStorage.setItem("apsis-support-qa-seeded", "1");
    localStorage.setItem("apsis-polish-v1", JSON.stringify({ tutorialDone: true, muted: true, quality: "low", palette: "invalid", fontScale: "bad" }));
    localStorage.setItem("apsis:classroom:settings", JSON.stringify({ student: 42, largeText: "false", lite: false }));
    localStorage.setItem("apsis:codex:v1", JSON.stringify({ unlocked: { "codex:comet": 123, "codex:moon": "bad" }, favourites: ["codex:comet", "codex:comet"], quizBest: 99, quizPlayed: -1 }));
  });

  const suites = {
    async visuals() {
      const p = await open("Settings", "Settings", "settings:panel");
      await tab(p, "Access");
      const font = p.getByRole("slider", { name: "Text size", exact: true });
      await font.focus(); await font.press("Home");
      ok("Minimum text size is 85%", Number(await font.inputValue()) === 0.85);
      await targets(p, "Settings at 85% text", true);
      await tab(p, "Sky");
      await targets(p, "Sky at 85% text", true);
      await tab(p, "Access");
      await font.focus();
      for (let i = 0; i < 3; i++) await font.press("ArrowRight");
      ok("Minimum-text check restores 100%", Number(await font.inputValue()) === 1);
      await font.press("End");
      await fit(p, "Visual Settings at 140% text fits");
      await shot("large-text");
    },
    async campaign() {
      let p = await open("Campaign", "Campaign", "campaign:panel");
      ok("Campaign chapter disclosure works", await p.getByRole("button", { expanded: true }).count() >= 1);
      const chapter = p.locator("button[aria-expanded]").first();
      await chapter.click();
      ok("Campaign chapter collapses", await chapter.getAttribute("aria-expanded") === "false");
      await chapter.click();
      await tab(p, "Trophies");
      const groups = p.getByRole("tablist", { name: "Trophy groups" }).getByRole("tab");
      for (let i = 0; i < await groups.count(); i++) {
        await groups.nth(i).click();
        ok(`Campaign trophy filter ${await groups.nth(i).innerText()}`, await groups.nth(i).getAttribute("aria-selected") === "true");
      }
      await tab(p, "Stats");
      ok("Campaign all statistic groups render", /Time played/.test(await p.innerText()) && /Farthest escape/.test(await p.innerText()));
      await tab(p, "Save");
      await p.getByRole("textbox", { name: "Paste save JSON" }).fill("{invalid");
      await p.getByRole("button", { name: "Import pasted save" }).click();
      ok("Campaign rejects malformed pasted JSON", /not valid JSON/.test(await p.innerText()));
      const fixture = { v: 1, created: 1, updated: 1, missions: { "first-light": { stars: 3, plays: 1, completions: 1, bestTime: 8, bestSpawns: 1, firstAt: 1 } }, stats: {}, counts: {}, achievements: {}, daily: {}, settings: { welcomeSeen: true, baseImported: true } };
      await p.getByLabel("Choose a save file").setInputFiles({ name: "campaign.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fixture)) });
      await p.getByRole("status").filter({ hasText: "Save imported." }).waitFor();
      ok("Campaign file import loads mission records", await page.evaluate(() => window.__apsisCampaign.tracker.store.state.missions["first-light"]?.stars === 3));
      const backup = JSON.parse(await download(p.getByRole("button", { name: "Export file", exact: true })));
      ok("Campaign download contains complete save", backup.v === 1 && backup.missions["first-light"].stars === 3);
      await p.getByRole("button", { name: "Copy to clipboard" }).click();
      await p.getByRole("status").filter({ hasText: "Save copied" }).waitFor();
      ok("Campaign clipboard copy reports success");
      await tab(p, "Missions");
      ok("Campaign import updates the next mission immediately", await p.getByText("Pile-up", { exact: true }).count() > 0);
      await tab(p, "Save");
      await p.getByRole("button", { name: "Reset progress…" }).click();
      await p.getByRole("button", { name: "Cancel", exact: true }).click();
      ok("Campaign reset cancel preserves save", await page.evaluate(() => !!window.__apsisCampaign.tracker.store.state.missions["first-light"]));
      await p.getByRole("button", { name: "Reset progress…" }).click();
      await p.getByRole("button", { name: "Yes, delete everything" }).click();
      ok("Campaign confirmed reset clears missions", await page.evaluate(() => Object.keys(window.__apsisCampaign.tracker.store.state.missions).length === 0));
      await p.getByRole("button", { name: "Show welcome screen" }).click();
      const welcome = page.getByRole("dialog", { name: "Welcome to Apsis" });
      await welcome.waitFor();
      await targets(welcome, "Campaign Welcome");
      await shot("welcome");
      await welcome.getByRole("button", { name: "Free sandbox" }).click();
      await page.waitForFunction(() => window.__apsisSandboxActive === true && !document.querySelector('[data-world]'));
      ok("Campaign Welcome free sandbox opens above the side panel and navigates");
      p = await open("Campaign", "Campaign", "campaign:panel");
      await p.getByRole("button", { name: "Play", exact: true }).first().click();
      const hud = page.locator('aside[aria-label="Mission"]');
      await hud.waitFor();
      await targets(hud, "Campaign mission HUD");
      ok("Campaign Play prepares First Light and closes its panel", /First Light/.test(await hud.innerText()) && !(await p.count()));
      await page.locator('button[title="Pause (Space)"]').click();
      await page.waitForFunction(() => window.__apsisCampaign.tracker.getView().paused);
      const before = await page.evaluate(() => window.__apsisCampaign.tracker.getView().mission.elapsed);
      await page.waitForTimeout(650);
      ok("Campaign Pause holds mission time", before === await page.evaluate(() => window.__apsisCampaign.tracker.getView().mission.elapsed));
      await hud.getByRole("button", { name: "Retry", exact: true }).click();
      ok("Campaign Retry resets elapsed and increments attempts", await page.evaluate(() => window.__apsisCampaign.tracker.getView().mission.elapsed === 0 && window.__apsisCampaign.tracker.store.state.missions["first-light"].plays === 2));
      await page.locator('button[title="Play (Space)"]').click();
      await hud.getByRole("button", { name: "Quit", exact: true }).click();
      ok("Campaign Quit closes only mission HUD", !(await hud.count()) && await page.evaluate(() => window.__apsisSandboxActive));
      p = await open("Campaign", "Campaign", "campaign:panel");
      await tab(p, "Daily");
      await p.getByText("Current streak", { exact: true }).waitFor();
      ok("Campaign Daily has streak and seven-day history", /Current streak/i.test(await p.innerText()) && /Last 7 days/i.test(await p.innerText()));
      await p.getByRole("button", { name: "Play", exact: true }).click();
      await hud.waitFor();
      ok("Campaign Daily launch and Retry keep daily identity", await page.evaluate(() => window.__apsisCampaign.tracker.getView().mission.kind === "daily"));
      await hud.getByRole("button", { name: "Retry", exact: true }).click();
      ok("Campaign Daily Retry records another daily attempt", await page.evaluate(() => Object.values(window.__apsisCampaign.tracker.store.state.daily).some((r) => r.plays === 2)));
      await hud.getByRole("button", { name: "Quit", exact: true }).click();
      await page.getByRole("button", { name: "Back to the zoom", exact: true }).click();
      await page.waitForSelector("[data-world]");
    },

    async codex() {
      const p = await open("Codex", "Codex", "codex:panel");
      await p.getByRole("button", { name: "Locked", exact: true }).click();
      ok("Codex locked filter conceals titles", await p.getByRole("button", { name: /^Locked entry in/ }).count() > 0);
      await p.getByRole("button", { name: /^Locked entry in/ }).first().click();
      ok("Codex locked detail explains discovery", /Undiscovered/.test(await p.innerText()));
      await p.getByRole("button", { name: "All entries", exact: true }).click();
      await p.getByRole("button", { name: "All", exact: true }).click();
      await p.getByRole("combobox", { name: "Sort" }).selectOption("az");
      ok("Codex alphabetical sort selectable", await p.getByRole("combobox", { name: "Sort" }).inputValue() === "az");
      await p.getByRole("combobox", { name: "Sort" }).selectOption("newest");
      await tab(p, "Settings");
      await p.getByRole("switch", { name: "Reveal all entries" }).check();
      await tab(p, "Entries");
      await p.getByRole("searchbox", { name: "Search the Codex" }).fill("Saturn");
      await p.getByRole("button", { name: /^Saturn/ }).first().click();
      const title = await p.locator("article h3").innerText();
      await p.getByRole("button", { name: "Favourite", exact: true }).click();
      ok("Codex favourite toggles in detail", await p.getByRole("button", { name: "Favourited", exact: true }).getAttribute("aria-pressed") === "true");
      await p.getByRole("button", { name: "Copy", exact: true }).click();
      await p.getByRole("status").filter({ hasText: "Copied to clipboard" }).waitFor();
      ok("Codex detail copy includes its title", (await page.evaluate(() => navigator.clipboard.readText())).includes(title));
      await p.getByRole("button", { name: "Share", exact: true }).click();
      await p.getByRole("status").filter({ hasText: /Copied|Shared/ }).waitFor();
      ok("Codex share/copy path handles browser capability");
      await p.getByRole("button", { name: "All entries", exact: true }).click();
      await p.getByRole("searchbox").fill("");
      await p.getByRole("button", { name: "★ Favourites", exact: true }).click();
      ok("Codex favourites filter retains the saved entry", await p.getByRole("button", { name: new RegExp(`^${title}`) }).count() > 0);
      await p.getByRole("searchbox").fill("qzxvvzzzzzz");
      ok("Codex unmatched search has a readable empty state", /Nothing matches/.test(await p.innerText()));
      await tab(p, "Timeline");
      for (const year of ["1957", "1969", "1990", "2015", "Now"]) {
        await p.getByRole("button", { name: year, exact: true }).click();
        ok(`Codex timeline ${year} marker`, Number.isFinite(Number(await p.getByRole("slider", { name: "Timeline year" }).inputValue())));
      }
      await p.getByRole("button", { name: /^Show before 1957/ }).click();
      ok("Codex timeline earlier history expands", await p.getByRole("button", { name: /^Hide before 1957/ }).getAttribute("aria-expanded") === "true");
      await shot("codex-timeline");
      await tab(p, "Quiz");
      await p.getByRole("checkbox").check();
      await p.getByRole("button", { name: "Start quiz", exact: true }).click();
      for (let i = 0; i < 10; i++) {
        await p.getByRole("group", { name: "Answers" }).getByRole("button").first().click();
        ok(`Codex quiz question ${i + 1} locks answer after feedback`, await p.getByRole("group", { name: "Answers" }).getByRole("button").first().isDisabled());
        await p.getByRole("button", { name: i === 9 ? "Finish" : "Next", exact: true }).click();
      }
      ok("Codex quiz reaches result and persists play count", /Your score/.test(await p.innerText()) && await page.evaluate(() => JSON.parse(localStorage.getItem("apsis:codex:v1")).quizPlayed >= 1));
      await p.getByRole("button", { name: "Play again", exact: true }).click();
      ok("Codex quiz replay starts at question one", /Question 1 of/.test(await p.innerText()));
      await tab(p, "Settings");
      await p.getByRole("button", { name: "Reset discoveries", exact: true }).click();
      await p.getByRole("button", { name: "Cancel", exact: true }).click();
      ok("Codex reset cancel returns to its settings");
      await p.getByRole("button", { name: "Reset discoveries", exact: true }).click();
      await p.getByRole("button", { name: "Reset", exact: true }).click();
      await p.getByRole("switch", { name: "Reveal all entries" }).uncheck();
      ok("Codex reset preserves favourites and quiz scores", await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("apsis:codex:v1")); return s.favourites.length >= 1 && s.quizPlayed >= 1; }));
      await fit(p, "Codex panel fits");
      await close(p);
    },

    async settings() {
      let p = await open("Settings", "Settings", "settings:panel");
      for (const name of ["Nebula", "Parallax stars", "Twinkling", "Star bloom", "Film grain", "Extra vignette"]) {
        const control = p.getByRole("switch", { name, exact: true });
        const before = await control.getAttribute("aria-checked");
        await control.click();
        ok(`Look ${name} toggles`, before !== await control.getAttribute("aria-checked"));
        await control.click();
      }
      const palettes = p.getByRole("radiogroup", { name: "Nebula palette" }).getByRole("radio");
      for (let i = 0; i < await palettes.count(); i++) { await palettes.nth(i).click(); ok(`Look palette ${i + 1}`, await palettes.nth(i).getAttribute("aria-checked") === "true"); }
      for (const style of ["Classic", "Glow", "Comet", "Dotted", "Speed"]) {
        const control = p.getByRole("radiogroup", { name: "Trail style" }).getByRole("radio", { name: style, exact: true });
        await control.click();
        ok(`Look ${style} trail selection`, await control.getAttribute("aria-checked") === "true");
      }
      await tab(p, "Sound");
      const master = p.getByRole("slider", { name: "Master", exact: true });
      await master.focus(); await master.press("Home");
      ok("Look master volume reaches zero", await master.inputValue() === "0");
      await master.press("End");
      ok("Look master volume reaches full", await master.inputValue() === "1");
      await p.getByRole("switch", { name: "Mute", exact: true }).click();
      for (const scale of ["Sandbox", "Solar", "Stellar", "Galaxy", "Universe", "Black hole"]) await p.getByRole("button", { name: scale, exact: true }).first().click();
      for (const sound of ["Discovery", "Mission complete", "Star death"]) await p.getByRole("button", { name: sound, exact: true }).click();
      await p.getByRole("button", { name: "Black hole", exact: true }).last().click();
      ok("Look all existing sound previews execute without exceptions");
      await p.getByRole("switch", { name: "Mute", exact: true }).click();
      await tab(p, "Access");
      await p.getByRole("radio", { name: "Light", exact: true }).click();
      ok("Look light theme applies to the live document", await page.evaluate(() => document.documentElement.dataset.polishTheme === "light"));
      await p.getByRole("radio", { name: "Dark", exact: true }).click();
      for (const name of ["High contrast", "Colour-blind safe", "Reduce motion"]) {
        const control = p.getByRole("switch", { name, exact: true });
        await control.click();
        ok(`Look ${name} applies`, await control.getAttribute("aria-checked") === "true");
        if (name === "Reduce motion") {
          await page.emulateMedia({ reducedMotion: "reduce" });
          await page.emulateMedia({ reducedMotion: "no-preference" });
          ok("Look reduced-motion override survives an OS setting change", await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches));
        }
        await control.click();
      }
      const font = p.getByRole("slider", { name: "Text size", exact: true });
      await font.focus(); await font.press("End");
      ok("Look maximum text scale applies", Number(await font.inputValue()) === 1.4);
      await fit(p, "Settings at 140% text fits");
      await shot("large-text");
      await font.press("Home");
      await targets(p, "Settings at 85% text", true);
      await font.press("ArrowRight");
      await font.press("ArrowRight");
      await font.press("ArrowRight");
      ok("Look text size restores to 100%", Number(await font.inputValue()) === 1);
      await tab(p, "Perf");
      for (const quality of ["Low", "Med", "High", "Auto"]) {
        await p.getByRole("radiogroup", { name: "Quality", exact: true }).getByRole("radio", { name: quality, exact: true }).click();
        ok(`Look ${quality} quality control updates`, await p.getByRole("radio", { name: quality, exact: true }).getAttribute("aria-checked") === "true");
      }
      await p.getByRole("switch", { name: "FPS counter on screen", exact: true }).click();
      await p.getByRole("switch", { name: "Gamepad", exact: true }).click();
      const haptics = p.getByRole("switch", { name: "Haptics", exact: true });
      if (await haptics.isEnabled()) { await haptics.click(); await haptics.click(); ok("Look haptics preference toggles when browser supports it"); }
      else ok("Look unavailable haptics is explicitly disabled");
      await tab(p, "Help");
      await p.getByRole("switch", { name: "Gesture hints", exact: true }).click();
      await p.getByRole("button", { name: "Show controls and shortcuts (?)", exact: true }).click();
      const controls = page.getByRole("dialog", { name: "Controls", exact: true });
      await controls.waitFor();
      ok("Controls dialog displays above Settings", await controls.getByRole("button", { name: "Close controls" }).isVisible());
      await page.keyboard.press("Tab");
      ok("Controls dialog retains keyboard focus", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") === "Close controls"));
      await page.keyboard.press("Escape");
      ok("Controls Escape keeps the underlying Settings panel", await p.isVisible() && !(await controls.count()));
      await p.getByRole("button", { name: "Reset Look settings to defaults", exact: true }).click();
      ok("Look Reset restores defaults and preserves tutorial seen", await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("apsis-polish-v1")); return s.theme === "dark" && s.fontScale === 1 && s.volume === 0.5 && !s.muted && s.trailStyle === "classic" && s.tutorialDone; }));
      await p.getByRole("button", { name: "Replay the 5-step tutorial", exact: true }).click();
      const tutorial = page.getByRole("dialog", { name: "Tutorial", exact: true });
      await tutorial.waitFor();
      ok("Look Replay tutorial opens the visible sandbox", await page.evaluate(() => window.__apsisSandboxActive === true));
      for (let i = 0; i < 4; i++) await tutorial.getByRole("button", { name: "Next", exact: true }).click();
      await tutorial.getByRole("button", { name: "Finish", exact: true }).click();
      ok("Tutorial all five existing steps complete", /You are all set/.test(await tutorial.innerText()));
      await tutorial.getByRole("button", { name: "Close", exact: true }).click();
      p = await open("Settings", "Settings", "settings:panel");
      await tab(p, "Language, lite mode");
      for (const name of ["Large text (all screens)", "High contrast (all screens)", "Lite mode: 30 fps cap, fewer particles (Classroom)"]) {
        const control = p.getByRole("checkbox", { name, exact: true });
        await control.check(); ok(`Settings ${name} applies`, await control.isChecked()); await control.uncheck();
      }
      await p.getByRole("combobox", { name: "Language", exact: true }).selectOption("ur");
      await tab(p, "About");
      ok("Settings About describes all five scales", /Local \/ Voyager/.test(await p.innerText()));
      await close(p);
      let classroom = await open("Teacher / Student", "Classroom (teacher / student)", "classroom:panel");
      ok("Settings Urdu reaches Classroom with RTL layout", await classroom.locator('[dir="rtl"]').count() > 0);
      await classroom.getByRole("button", { name: "زبان", exact: true }).click();
      await close(classroom);
      await page.getByRole("button", { name: "Back to the zoom", exact: true }).click();
      await page.waitForSelector("[data-world]");
    },

    async classroom() {
      let p = await open("Teacher / Student", "Classroom (teacher / student)", "classroom:panel");
      ok("Classroom malformed optional name restores safely", await page.evaluate(() => !document.documentElement.classList.contains("cr-large")));
      for (const level of ["Class 6-8", "Class 9-10", "Class 11-12", "All"]) {
        await p.getByRole("button", { name: level, exact: true }).click();
        ok(`Classroom ${level} filter`, await p.getByRole("button", { name: level, exact: true }).getAttribute("aria-pressed") === "true");
      }
      await p.getByRole("button", { name: "Start lesson", exact: true }).first().click();
      let stage = page.locator("[data-classroom-stage]");
      await stage.waitFor();
      await targets(stage, "Classroom student stage");
      ok("Classroom student stage covers its setup panel", await stage.getByRole("button", { name: "Exit", exact: true }).isVisible());
      ok("Classroom stage suspends covered base artwork", await page.evaluate(() => document.documentElement.dataset.apsisClassroom === "true" && !window.__apsisPolish?.active));
      for (let i = 0; i < 30 && !(await stage.getByRole("button", { name: "Check", exact: true }).count()); i++) await stage.getByRole("button", { name: /^Next(?:\s*→)?$/ }).click();
      for (let i = 0; i < 3; i++) {
        await stage.getByRole("radio").first().click();
        await stage.getByRole("button", { name: "Check", exact: true }).click();
        ok(`Classroom student quiz ${i + 1} gives feedback`, await stage.getByRole("status").count() > 0);
        await stage.getByRole("button", { name: i === 2 ? "Finish" : "Next", exact: true }).click();
      }
      ok("Classroom student result records an attempt", await page.evaluate(() => JSON.parse(localStorage.getItem("apsis:classroom:progress"))["classroom:grav"].attempts === 1));
      await stage.getByRole("button", { name: "Try again", exact: true }).click();
      ok("Classroom retry resets quiz selection", await stage.getByRole("button", { name: "Check", exact: true }).isDisabled());
      await stage.getByRole("button", { name: "Exit", exact: true }).first().click();
      await stage.waitFor({ state: "detached" });
      ok("Classroom Exit retains the setup panel and clears modal activity", await p.isVisible() && await page.evaluate(() => !document.documentElement.dataset.apsisClassroom));
      await p.getByRole("radio", { name: "Teacher", exact: true }).click();
      await p.getByRole("button", { name: "Present", exact: true }).first().click();
      stage = page.locator("[data-classroom-stage]");
      await stage.waitFor();
      await targets(stage, "Classroom presenter stage");
      await stage.getByRole("button", { name: "Pause", exact: true }).click();
      ok("Classroom presentation Pause changes to Play", await stage.getByRole("button", { name: "Play", exact: true }).getAttribute("aria-pressed") === "true");
      await stage.getByRole("button", { name: "Play", exact: true }).click();
      await stage.getByRole("button", { name: /^Speed / }).click();
      ok("Classroom presentation speed cycles", /2/.test(await stage.getByRole("button", { name: /^Speed / }).innerText()));
      const scenarios = stage.getByRole("combobox", { name: "Activity in Apsis", exact: true });
      const options = await scenarios.locator("option").evaluateAll((els) => els.filter((e) => e.value).map((e) => ({ id: e.value, name: e.textContent })));
      for (const option of options) {
        await scenarios.selectOption(option.id);
        await stage.locator('canvas[role="img"]').waitFor();
        ok(`Classroom scenario ${option.name}`, await stage.locator('canvas[role="img"]').getAttribute("aria-label") === option.name);
        const slider = stage.getByRole("slider");
        if (await slider.count()) { await slider.focus(); await slider.press("End"); await slider.press("Home"); ok(`Classroom scenario ${option.name} slider endpoints`); }
      }
      await scenarios.selectOption("classroom:sc-solar");
      await stage.getByRole("button", { name: "Reset", exact: true }).click();
      await stage.getByRole("button", { name: "Laser", exact: true }).click();
      ok("Classroom laser toggles", await stage.getByRole("button", { name: "Laser", exact: true }).getAttribute("aria-pressed") === "true");
      await stage.getByRole("button", { name: "Laser", exact: true }).click();
      await stage.getByRole("button", { name: "Whiteboard", exact: true }).click();
      await targets(stage, "Classroom whiteboard toolbar");
      const board = stage.locator("canvas[aria-hidden]");
      const region = await stage.locator('canvas[role="img"]').boundingBox();
      await page.mouse.move(region.x + region.width * 0.25, region.y + region.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(region.x + region.width * 0.7, region.y + region.height * 0.6, { steps: 8 });
      await page.mouse.up();
      const ink = () => board.evaluate((el) => el.getContext("2d").getImageData(0, 0, el.width, el.height).data.some((value, i) => i % 4 === 3 && value > 0));
      ok("Classroom whiteboard draws a real stroke", await ink());
      await stage.getByRole("button", { name: "Pen size", exact: true }).click();
      await stage.getByRole("button", { name: "Eraser", exact: true }).click();
      ok("Classroom eraser mode selects", await stage.getByRole("button", { name: "Eraser", exact: true }).getAttribute("aria-pressed") === "true");
      await stage.getByRole("button", { name: "Undo", exact: true }).click();
      ok("Classroom whiteboard Undo removes the stroke", !(await ink()));
      await stage.getByRole("button", { name: "Clear", exact: true }).click();
      await stage.getByRole("button", { name: "Whiteboard", exact: true }).click();
      await stage.getByRole("button", { name: "Blank", exact: true }).click();
      await stage.locator("button.absolute.inset-0").click();
      ok("Classroom blank-screen cover dismisses");
      await stage.getByRole("button", { name: "Hide clutter", exact: true }).click();
      await stage.getByRole("button", { name: "Hide clutter", exact: true }).click();
      await stage.getByRole("button", { name: "Text size +", exact: true }).click();
      await stage.getByRole("button", { name: "Text size −", exact: true }).click();
      await stage.getByRole("button", { name: "Language", exact: true }).click();
      ok("Classroom presenter Urdu uses RTL", await stage.getAttribute("dir") === "rtl");
      await shot("classroom-urdu");
      await stage.getByRole("button", { name: "زبان", exact: true }).click();
      await stage.getByRole("button", { name: "Load in sandbox", exact: true }).click();
      ok("Classroom scenario transfers to the sandbox", await page.evaluate(() => window.__apsis.engine.bodies.length > 1));
      await stage.focus();
      await page.keyboard.press("Escape");
      await stage.waitFor({ state: "detached" });
      ok("Classroom presentation Escape leaves the setup panel open", await p.isVisible());
      await tab(p, "Worksheets");
      let preview = p.frameLocator('iframe[title="worksheet preview"]');
      await preview.getByText("Section A: Multiple choice", { exact: true }).waitFor();
      ok("Classroom worksheet preview contains questions");
      await p.getByRole("combobox", { name: "key", exact: true }).selectOption("with-key");
      await preview.getByText("Answer key (teacher copy)", { exact: true }).waitFor();
      await p.getByRole("combobox", { name: "key", exact: true }).selectOption("key-only");
      await preview.getByText("Section A: Multiple choice", { exact: true }).waitFor({ state: "detached" });
      ok("Classroom key-only preview hides student section", !(await preview.getByText("Section A: Multiple choice", { exact: true }).count()));
      await p.getByRole("combobox", { name: "Language", exact: true }).selectOption("ur");
      const worksheet = await download(p.getByRole("button", { name: "Download HTML", exact: true }));
      ok("Classroom worksheet downloads real RTL HTML", worksheet.includes('dir="rtl"') && worksheet.includes("جوابی کلید"));
      await tab(p, "Quiz builder");
      await p.locator("summary").click();
      await p.getByRole("textbox", { name: "Question", exact: true }).fill("Support QA custom question?");
      for (let i = 1; i <= 4; i++) await p.getByRole("textbox", { name: `Option ${i}`, exact: true }).fill(`Answer ${i}`);
      await p.getByRole("radio", { name: "correct 2", exact: true }).check();
      await p.locator("details").getByRole("button", { name: "＋", exact: true }).click();
      ok("Classroom custom question is saved", await page.evaluate(() => JSON.parse(localStorage.getItem("apsis:classroom:customq")).some((q) => q.q === "Support QA custom question?")));
      await p.getByRole("button", { name: "Worksheets", exact: true }).click();
      preview = p.frameLocator('iframe[title="worksheet preview"]');
      await preview.getByText(/Support QA custom question/).waitFor();
      ok("Classroom custom-only quiz opens a nonempty worksheet");
      await tab(p, "Quiz builder");
      await p.getByRole("checkbox", { name: /Support QA custom question/ }).check();
      await p.getByRole("button", { name: "Class code", exact: true }).click();
      const code = await p.getByRole("textbox", { name: "Class code", exact: true }).inputValue();
      ok("Classroom quiz builder emits a class code", code.startsWith("APS1."));
      await p.getByRole("button", { name: "Copy code", exact: true }).click();
      await p.getByRole("button", { name: "Copied", exact: true }).waitFor();
      await p.getByRole("textbox", { name: "Join", exact: true }).fill("APS1.invalid");
      await p.getByRole("button", { name: "Join", exact: true }).click();
      ok("Classroom malformed class code gives a readable error", await p.getByRole("alert").count() > 0);
      await p.getByRole("textbox", { name: "Join", exact: true }).fill(code);
      await p.getByRole("button", { name: "Join", exact: true }).click();
      ok("Classroom custom class code joins with four playable options", await p.getByRole("radiogroup", { name: "Support QA custom question?", exact: true }).getByRole("radio").count() === 4);
      await p.getByRole("radiogroup", { name: "Support QA custom question?", exact: true }).getByRole("radio", { name: /Answer 2/ }).click();
      await p.getByRole("button", { name: "Check", exact: true }).click();
      await p.getByRole("button", { name: "Finish", exact: true }).click();
      ok("Classroom joined custom quiz scores correctly", /Score: 1 \/ 1/.test(await p.innerText()));
      await tab(p, "Progress");
      const own = { app: "apsis-classroom", v: 1, student: "QA learner", exportedAt: 100, progress: { "classroom:grav": { done: true, score: 3, total: 3, best: 3, attempts: 2, stepsSeen: 3, lastAt: 100 } } };
      await p.locator('input[type="file"]').first().setInputFiles({ name: "progress.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(own)) });
      await page.waitForFunction(() => JSON.parse(localStorage.getItem("apsis:classroom:progress"))["classroom:grav"].best === 3);
      const progress = JSON.parse(await download(p.getByRole("button", { name: "Export progress", exact: true })));
      ok("Classroom progress export/import keeps higher best and completion", progress.progress["classroom:grav"].best === 3 && progress.progress["classroom:grav"].done);
      await p.locator('input[type="file"][multiple]').setInputFiles({ name: "learner.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(own)) });
      await p.getByRole("button", { name: "CSV", exact: true }).waitFor();
      const csv = await download(p.getByRole("button", { name: "CSV", exact: true }));
      ok("Classroom roster CSV contains imported learner", csv.includes('"QA learner"') && csv.includes("100"));
      await p.getByRole("button", { name: "Clear", exact: true }).click();
      ok("Classroom clear roster removes only roster entries", !(await p.getByRole("button", { name: "CSV", exact: true }).count()));
      await tab(p, "Settings");
      await p.getByRole("textbox", { name: "Your name (optional)", exact: true }).fill("Persisted learner");
      const reduced = p.getByRole("checkbox", { name: "Reduce motion", exact: true });
      await reduced.check();
      ok("Classroom reduced-motion setting applies", await page.evaluate(() => document.documentElement.classList.contains("cr-reduce")));
      await reduced.uncheck();
      await fit(p, "Classroom settings fit");
      await close(p);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__apsisIds?.panels.includes("classroom:panel"), null, { timeout: 60000 });
      p = await open("Teacher / Student", "Classroom (teacher / student)", "classroom:panel");
      await tab(p, "Settings");
      ok("Classroom settings survive reload", await p.getByRole("textbox", { name: "Your name (optional)", exact: true }).inputValue() === "Persisted learner");
      page.once("dialog", (dialog) => dialog.accept());
      await p.getByRole("button", { name: "Reset Progress", exact: true }).click();
      ok("Classroom reset clears lesson progress only", await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("apsis:classroom:progress"))).length === 0 && JSON.parse(localStorage.getItem("apsis:classroom:customq")).length > 0));
      await close(p);
    },
  };

  try {
    await boot();
    for (const name of ["campaign", "codex", "settings", "classroom", ...(only?.includes("visuals") ? ["visuals"] : [])]) {
      if (only && !only.includes(name)) continue;
      try { await suites[name](); }
      catch (error) {
        if (error instanceof CaptureError) throw error;
        results.push({ ok: false, viewport: label, name, error: error.message });
        console.error(`FAIL [${label}] ${name}: ${error.stack}`);
        await shot(`${name}-failure`);
        await boot();
      }
    }
    ok("Support flows have no page errors or missing local assets", errors.length === 0);
    if (optionalRequests.size) console.log(`[${label}] optional external requests unavailable: ${[...optionalRequests].join(", ")}`);
  } catch (error) {
    if (error instanceof CaptureError) {
      captureErrors.push({ viewport: label, error: error.message });
      console.warn(error.message);
      if (errors.length) results.push({ ok: false, viewport: label, name: "runtime", error: errors.join("; ") });
    } else {
      results.push({ ok: false, viewport: label, name: "boot/runtime", error: `${error.message}; ${errors.join("; ")}` });
      console.error(`FAIL [${label}] ${error.stack}\n${errors.join("\n")}`);
    }
  } finally {
    await context.close();
    await browser.close();
  }
}

if (!vp || vp === "desktop") await run("desktop", { width: 1280, height: 800 }, false);
if (!vp || vp === "mobile") await run("mobile", { width: 390, height: 844 }, true);
const failed = results.filter((r) => !r.ok);
console.log(`\nSupport tuning: ${results.length - failed.length} passed, ${failed.length} failed`);
if (captureErrors.length) console.log(`Support captures: ${captureErrors.length} unavailable; viewport sessions closed, remaining flows require a bounded rerun without --shots.`);
process.exitCode = failed.length || captureErrors.length ? 1 : 0;
