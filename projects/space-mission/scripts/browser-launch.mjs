import { existsSync } from "node:fs";
import { chromium } from "playwright";

/** Prefer Playwright's browser; accept an explicit or installed Chromium for CI. */
export function browserLaunchOptions() {
  const requested = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const fallback = !existsSync(chromium.executablePath())
    ? ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"].find(existsSync)
    : undefined;
  return {
    ...(requested || fallback ? { executablePath: requested || fallback } : {}),
    args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  };
}
