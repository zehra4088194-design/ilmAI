// Enumerate tests in Node instead of Unix ls/grep so npm run test:modules works on Windows too.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { projectRoot } from "./with-app-env.mjs";

const root = projectRoot();
const tests = ["src/lib/sim/engine.test.ts", "src/modules/quests.test.ts", "src/modules/explore.test.ts"];
for (const dir of readdirSync(join(root, "src/modules"), { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  for (const file of readdirSync(join(root, "src/modules", dir.name))) {
    if (file.endsWith(".test.ts")) tests.push(join("src/modules", dir.name, file));
  }
}
for (const args of [
  ["--experimental-strip-types", "--no-warnings", "--test", ...tests.sort()],
  ["--import", "./scripts/ts-loader.mjs", "--no-warnings", "--test", "src/modules/registry.test.ts"],
]) {
  const child = spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
  if (child.error) console.error(child.error.message);
  if (child.status !== 0) process.exit(child.status ?? 1);
}
