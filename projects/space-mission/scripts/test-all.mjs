// Keep npm test portable: shells on Windows do not expand Unix-style quoted globs.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { projectRoot } from "./with-app-env.mjs";

const root = projectRoot();
const scriptTests = readdirSync(join(root, "scripts"), { recursive: true })
  .filter((name) => name.endsWith(".test.mjs"))
  .map((name) => join("scripts", name)).sort();
for (const args of [
  ["--test", ...scriptTests],
  ["--experimental-strip-types", "--test", "src/lib/app-data/app-data.test.ts", "src/lib/app-data/readiness-schedule.test.ts", "src/lib/auth/gate-identity.test.ts", "src/lib/auth/sign-in-gate.test.ts", "src/lib/preview-path-prefix.test.ts"],
  ["scripts/test-modules.mjs"],
]) {
  const child = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
  if (child.error) console.error(child.error.message);
  if (child.status !== 0) process.exit(child.status ?? 1);
}
