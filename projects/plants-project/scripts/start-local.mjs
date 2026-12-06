/** Start the app and open the browser when Next is ready, on Windows/macOS/Linux. */
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:net';

const project = fileURLToPath(new URL('..', import.meta.url));
const port = process.env.PORT || '3000';
if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw new Error('PORT must be a number from 1 to 65535.');
const url = `http://127.0.0.1:${Number(port)}`;
// Never open an unrelated service that is already using the requested port.
await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once('error', (error) => reject(new Error(`Cannot start Life Zoom at ${url}: ${error.message}`)));
  probe.listen(Number(port), '127.0.0.1', () => probe.close(resolve));
});
const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', port], {
  cwd: project, stdio: 'inherit', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
});
let stopped = false;
server.on('error', (error) => { stopped = true; console.error(error.message); process.exitCode = 1; });
server.on('exit', (code) => { stopped = true; process.exitCode = code ?? 0; });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stopped = true; server.kill(signal); });
console.log(`\nLife Zoom: ${url}\nKeep this window open. Your browser opens when the scene is ready.\n`);
for (let attempt = 0; attempt < 120 && !stopped; attempt++) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    if (response.ok && !stopped) {
      const [command, args] = process.platform === 'win32'
        ? ['cmd.exe', ['/c', 'start', '', url]]
        : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
      const browser = spawn(command, args, { stdio: 'ignore', detached: true });
      browser.on('error', () => console.log(`Open ${url} in your browser.`));
      browser.unref();
      break;
    }
  } catch { /* Still starting or compiling. */ }
  await delay(700);
}
