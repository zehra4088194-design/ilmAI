import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const space = resolve(root, 'projects/space-mission');
const plants = resolve(root, 'projects/plants-project');
const npmCli = process.env.npm_execpath;
function runNode(args, cwd, env = process.env) {
  const result = spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Project build failed: ' + args[0]);
}
if (!process.argv.includes('--skip-install')) {
  if (!npmCli) throw new Error('Run npm run build:projects (or use --skip-install after npm ci in both projects).');
  for (const dir of [space, plants]) runNode([npmCli, 'ci', '--include=dev', '--no-audit', '--no-fund'], dir);
}
// Prevent the Study directory from drifting away from the actual mission catalogue.
runNode(['--experimental-strip-types', resolve(space, 'study-entry/generate-craft-directory.mjs'), '--check'], space);
const vite = resolve(space, 'node_modules/vite/bin/vite.js');
for (const slug of ['space-exploration', 'plants']) {
  const env = { ...process.env, ILMAI_BUILD_PROJECT: slug };
  for (const key of Object.keys(env)) if (key.startsWith('ILMAI_EXPERIENCE_PUBLIC_')) delete env[key];
  runNode([vite, 'build', '--config', resolve(space, 'study-vite.config.mjs'), '--mode', 'production'], space, env);
  const prefix = '/project-experiences/' + slug + '/';
  const html = readFileSync(resolve(root, 'public', prefix.slice(1), 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*>/gi)].map((match) => match[0]);
  if (scripts.length === 0 || scripts.some((tag) => !tag.includes('src="' + prefix))) throw new Error(slug + ': invalid script base or inline script');
  for (const match of html.matchAll(/(?:src|href)="(\/project-experiences\/[^"]+)"/g)) {
    if (!match[1].startsWith(prefix) || !existsSync(resolve(root, 'public', match[1].slice(1)))) throw new Error(slug + ': missing asset ' + match[1]);
  }
  console.log('Built and checked asset references: ' + slug);
}
