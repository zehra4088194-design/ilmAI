#!/usr/bin/env node
// Start and stop the app around browser checks. Keeps server/browser together in isolated CI jobs.
import { spawn } from "node:child_process";
import { projectRoot } from "./with-app-env.mjs";

const input = process.argv.slice(2);
const built = input.includes("--built");
const suiteIndex = input.indexOf("--suite");
const suite = suiteIndex < 0 ? "all" : input[suiteIndex + 1];
const forwarding = input.filter((arg, index) => arg !== "--built" && !(suiteIndex >= 0 && (index === suiteIndex || index === suiteIndex + 1)));
const suites = {
  all: ["smoke-all.mjs", "smoke-ladder.mjs", "smoke-earth.mjs", "smoke-handoffs.mjs", "smoke-journeys.mjs"],
  scenes: ["smoke-all.mjs"],
  ladder: ["smoke-ladder.mjs"],
  journeys: ["smoke-journeys.mjs"],
  earth: ["smoke-earth.mjs"],
  handoffs: ["smoke-handoffs.mjs"],
  render: ["browser-smoke.mjs"],
  worlds: ["tune-world-checks.mjs"],
  physics: ["tune-physics-checks.mjs"],
  missions: ["tune-missions-checks.mjs"],
  support: ["tune-support-checks.mjs"],
  profile: ["profile-mobile.mjs"],
};
if (!suites[suite]) {
  console.error("Use --suite all|scenes|ladder|earth|handoffs|journeys|worlds|physics|missions|support|render|profile, optionally --built.");
  process.exit(2);
}
const root = projectRoot();
const port = built ? 8081 : 8080;
const url = `http://127.0.0.1:${port}/?welcome=0`;
let serverOutput = "";
const server = spawn(process.execPath, [
  "scripts/with-app-env.mjs", "vite", built ? "preview" : "dev", "--host", "127.0.0.1", "--port", String(port),
], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
server.stdout.on("data", (chunk) => { serverOutput = (serverOutput + chunk).slice(-30000); });
server.stderr.on("data", (chunk) => { serverOutput = (serverOutput + chunk).slice(-30000); });
let serverError;
server.on("error", (error) => { serverError = error; });
const stop = () => { if (server.exitCode === null) server.kill("SIGTERM"); };
process.once("SIGINT", () => { stop(); process.exit(130); });
process.once("SIGTERM", () => { stop(); process.exit(143); });

try {
  const deadline = Date.now() + 45000;
  let ready = false;
  while (Date.now() < deadline) {
    if (serverError) throw serverError;
    if (server.exitCode !== null) throw new Error(`App exited ${server.exitCode}.\n${serverOutput}`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2500) });
      await response.arrayBuffer();
      if (response.ok) { ready = true; break; }
    } catch { /* wait for Vite's first render */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (!ready) throw new Error(`App did not become ready.\n${serverOutput}`);
  console.log(`Checking ${built ? "production build" : "development app"}: ${suite}`);
  for (const file of suites[suite]) {
    const code = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [`scripts/${file}`, url, ...forwarding], { cwd: root, stdio: "inherit" });
      child.on("error", reject);
      child.on("exit", (status) => resolve(status ?? 1));
    });
    if (code !== 0) { process.exitCode = code; break; }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  stop();
}
