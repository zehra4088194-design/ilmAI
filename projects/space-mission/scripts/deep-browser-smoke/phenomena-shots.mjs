import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import fs from "node:fs";
const exe = await chromium.executablePath();
const args = chromium.args.filter((a) => !["--single-process", "--no-zygote"].includes(a)).concat(["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"]);
const browser = await puppeteer.launch({ args, executablePath: exe, headless: "shell", protocolTimeout: 120000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = { Nova: 0.55, Kilonova: 0.5, Pulsar: 0.18, "Magnetar flare": 0.62, "Stellar flare and CME": 0.7, "Solar cycle": 0.5, "Wolf-Rayet winds": 0.5, "X-ray binary": 0.3, "Black hole merger": 0.72, "Tidal disruption event": 0.62, "Hypernova and GRB jet": 0.6 };
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 640, deviceScaleFactor: 1 });
const errs = [];
page.on("pageerror", (e) => errs.push(e.message));
page.on("error", (e) => errs.push("CRASH " + e.message));
await page.goto("http://127.0.0.1:5199/", { waitUntil: "networkidle0" });
const click = (t, exact = true) => page.evaluate((t, exact) => { const b = [...document.querySelectorAll("button")].find((e) => exact ? e.textContent.trim() === t : e.textContent.trim().startsWith(t)); b?.click(); return !!b; }, t, exact);
await click("Explore"); await sleep(150); await click("Phenomena Theatre", false); await sleep(1200);
let i = 0;
for (const [name, u] of Object.entries(KEY)) {
  await click(name); await sleep(400);
  await page.evaluate((u) => {
    const pauses = [...document.querySelectorAll("button")].filter((e) => e.textContent.trim() === "Pause"); pauses[pauses.length - 1]?.click();
    const lab = [...document.querySelectorAll("label")].find((l) => /^Time\d+%/.test(l.textContent.trim()));
    const inp = lab?.querySelector("input");
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    set.call(inp, String(u)); inp.dispatchEvent(new Event("input", { bubbles: true }));
  }, u);
  await sleep(900);
  const cdp = await page.createCDPSession();
  const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 72, fromSurface: false });
  fs.writeFileSync(`shots/ph${String(i++).padStart(2, "0")}-${name.replace(/\W+/g, "_")}.jpg`, Buffer.from(data, "base64"));
  await page.evaluate(() => { const pl = [...document.querySelectorAll("button")].filter((e) => e.textContent.trim() === "Play"); pl[pl.length - 1]?.click(); });
}
console.log("done", i, "errors:", errs.length ? errs.join(" | ") : "none");
await browser.close();
