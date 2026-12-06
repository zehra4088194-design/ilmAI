import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

/** Capture the current Chromium viewport after a caller has checked UI readiness. */
export async function captureViewport(page, path) {
  // Direct CDP avoids Playwright's extra animation/font settling pass, which can
  // stall on continuously animated canvases in software-rendered CI browsers.
  const session = await page.context().newCDPSession(page);
  let timeout;
  let activity;
  try {
    // Keep the last rendered pixels while the software compositor captures them.
    // Retain the actual elements so a scene change cannot restore a different layer.
    activity = await page.evaluateHandle(() => Array.from(document.querySelectorAll(".apsis-world-layer, [data-apsis-scenes] [data-scene]"), (layer) => ({
      layer, value: layer.getAttribute("data-apsis-paused"),
    })));
    await page.evaluate((states) => {
      for (const { layer } of states) layer.setAttribute("data-apsis-paused", "true");
    }, activity);
    const result = await Promise.race([
      (async () => {
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        return session.send("Page.captureScreenshot", { format: "png", fromSurface: false, captureBeyondViewport: false });
      })(),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error("Viewport capture exceeded 30 seconds")), 30000); }),
    ]);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, Buffer.from(result.data, "base64"));
  } finally {
    clearTimeout(timeout);
    try {
      if (activity) await page.evaluate((states) => {
        for (const { layer, value } of states) {
          if (value === null) layer.removeAttribute("data-apsis-paused");
          else layer.setAttribute("data-apsis-paused", value);
        }
      }, activity);
    } finally {
      await Promise.all([activity?.dispose(), session.detach()]);
    }
  }
}
