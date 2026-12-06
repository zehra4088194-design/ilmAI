/**
 * Local-only browser smoke for the two REAL Next apps against an in-memory
 * Supabase HTTP fixture. It does not connect to Supabase/Paddle/OpenRouter.
 *
 * Both apps must first be built with the inert public env values in README.md.
 * Usage: node tests/smoke/shared-wallet-smoke.mjs ../ilmai.online-main
 * A single parent owns all processes so this also works in isolated executors.
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const studyRoot = path.resolve(here, '../..');
const onlineRoot = path.resolve(process.argv[2] || path.join(studyRoot, '../ilmai.online-main'));
const outputDir = path.resolve(process.env.SMOKE_OUTPUT_DIR || path.join(studyRoot, '.smoke-output'));
fs.mkdirSync(outputDir, { recursive: true });
const origins = { stub: 'http://127.0.0.1:54321', study: 'http://127.0.0.1:3100', online: 'http://127.0.0.1:3200' };
for (const origin of Object.values(origins)) assert.equal(new URL(origin).hostname, '127.0.0.1');

const adminId = '10000000-0000-4000-8000-000000000001';
const userId = '10000000-0000-4000-8000-000000000002';
const stamp = new Date().toISOString();
const authUser = (admin) => ({
  id: admin ? adminId : userId, aud: 'authenticated', role: 'authenticated',
  email: admin ? 'smoke-admin@example.test' : 'smoke-user@example.test',
  app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {},
  identities: [], created_at: stamp, email_confirmed_at: stamp,
});
const jwt = (admin) => [
  Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'),
  Buffer.from(JSON.stringify({ sub: admin ? adminId : userId, exp: 4102444800, aud: 'authenticated', role: 'authenticated' })).toString('base64url'),
  'fixture-signature-not-a-real-credential',
].join('.');
const sessionCookie = (admin) => 'base64-' + Buffer.from(JSON.stringify({
  access_token: jwt(admin), refresh_token: 'local-fixture-refresh-token', token_type: 'bearer',
  expires_at: 4102444800, expires_in: 3600, user: authUser(admin),
})).toString('base64url');
const seedPlan = (id, name, tier, cycle, amount, credits, order) => ({
  id, name, description: 'Local smoke fixture', family: 'student', cycle, tier_granted: tier,
  credits_per_period: credits, period_days: cycle === 'annual' ? 365 : 30,
  display_features: ['Shared AI credits', 'One account across both apps'], show_on_online: true,
  active: true, sort_order: order, archived_at: null, created_at: stamp, updated_at: stamp,
});
const plans = [
  seedPlan('student-free', 'Free', 'FREE', 'none', 0, 0, 0),
  seedPlan('student-pro-monthly', 'Pro', 'PRO', 'monthly', 2.99, 12000, 1),
  seedPlan('student-pro-annual', 'Pro Annual', 'PRO', 'annual', 28.7, 144000, 2),
];
const prices = [
  { plan_id: 'student-pro-monthly', currency: 'USD', provider: 'paddle', amount: 2.99, provider_price_id: null, enabled: true },
  { plan_id: 'student-pro-annual', currency: 'USD', provider: 'paddle', amount: 28.7, provider_price_id: null, enabled: true },
];
const tables = {
  billing_plans: plans, billing_plan_prices: prices, admin_actions: [],
  settings: [
    { key: 'credits_per_usd', value: 10000 }, { key: 'default_credits', value: 500 },
    { key: 'daily_free_credits', value: 100 }, { key: 'min_credits_per_msg', value: 1 },
    { key: 'study_credit_weight', value: 20 },
  ],
  platform_settings: [{ key: 'subscription_plans', value: { subscriptionPlans: {
    PRO: { price: { USD: { monthly: 2.99, annual: 28.7 }, PKR: { monthly: 849, annual: 8150 } } },
    ELITE: { price: { USD: { monthly: 4.99, annual: 47.9 }, PKR: { monthly: 1399, annual: 13430 } } },
  } }, updated_at: stamp }],
  profiles: [adminId, userId].map((id) => ({ id, role: id === adminId ? 'admin' : 'student',
    email: id === adminId ? 'smoke-admin@example.test' : 'smoke-user@example.test',
    full_name: 'Local smoke fixture', subscription_tier: id === adminId ? 'ELITE' : 'FREE',
    subscription_expires_at: null, preferred_language: 'en', grade_level: 10,
    education_level: 'school', onboarding_completed: true,
  })),
};
const requests = [];
const checks = [];
function record(name, detail = {}) { checks.push({ name, passed: true, ...detail }); process.stdout.write(`PASS ${name}\n`); }
function matching(row, params) {
  for (const [key, value] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict'].includes(key)) continue;
    if (value.startsWith('eq.') && String(row[key]) !== value.slice(3)) return false;
    if (value === 'is.null' && row[key] != null) return false;
    if (value.startsWith('in.(') && !value.slice(4, -1).split(',').map((s) => s.replace(/^"|"$/g, '')).includes(String(row[key]))) return false;
  }
  return true;
}
function publicPlans() {
  return tables.billing_plans.filter((p) => p.active && !p.archived_at).map((p) => ({
    ...p, tier: p.tier_granted,
    prices: tables.billing_plan_prices.filter((v) => v.plan_id === p.id && v.enabled)
      .map(({ currency, provider, amount }) => ({ currency, provider, amount })),
  }));
}
const fixture = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const url = new URL(req.url, origins.stub);
  const schema = req.headers['accept-profile'] || req.headers['content-profile'] || 'public';
  requests.push({ method: req.method, path: url.pathname, schema });
  const send = (data, status = 200) => { res.statusCode = status; res.end(JSON.stringify(data)); };
  if (url.pathname === '/auth/v1/user') {
    const bearer = req.headers.authorization?.replace(/^Bearer /, '');
    if (bearer === jwt(true)) return send(authUser(true));
    if (bearer === jwt(false)) return send(authUser(false));
    return send({ code: 'bad_jwt', message: 'Local test session required' }, 401);
  }
  if (url.pathname === '/auth/v1/logout') return send({});
  if (!url.pathname.startsWith('/rest/v1/')) return send({ error: 'Fixture path not implemented' }, 404);
  const table = url.pathname.slice('/rest/v1/'.length);
  if (table.startsWith('rpc/')) return send({ error: `Unexpected RPC ${table}; this smoke does not model SQL` }, 500);
  let rows = table === 'public_plans' ? publicPlans() : (tables[table] ?? []);
  if (req.method === 'POST' || req.method === 'PATCH') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const data = JSON.parse(Buffer.concat(chunks).toString() || '{}');
    if (req.method === 'POST') {
      if (!(table in tables)) tables[table] = [];
      const incoming = Array.isArray(data) ? data : [data];
      const keys = (url.searchParams.get('on_conflict') || 'id').split(',');
      for (const value of incoming) {
        const existing = tables[table].find((row) => keys.every((key) => value[key] != null && row[key] === value[key]));
        if (existing) Object.assign(existing, value); else tables[table].push({ id: `fixture-${tables[table].length}`, ...value });
      }
      rows = incoming;
    } else {
      rows = rows.filter((row) => matching(row, url.searchParams));
      rows.forEach((row) => Object.assign(row, data));
    }
  } else if (req.method === 'DELETE') {
    rows = rows.filter((row) => matching(row, url.searchParams));
    tables[table] = (tables[table] || []).filter((row) => !rows.includes(row));
  } else {
    rows = rows.filter((row) => matching(row, url.searchParams));
  }
  if (req.headers.accept?.includes('application/vnd.pgrst.object+json')) return send(rows[0] ?? null);
  return send(rows);
});

const children = [];
let browser;
async function restrictToLoopback(context) {
  await context.route('**/*', (route) => {
    const hostname = new URL(route.request().url()).hostname;
    return hostname === '127.0.0.1' || hostname === 'localhost' ? route.continue() : route.abort();
  });
}
async function waitFor(url, child) {
  const deadline = Date.now() + 180000;
  while (Date.now() < deadline) {
    if (child.exitCode != null) throw new Error(`App exited ${child.exitCode} before ${url} became ready; see logs.`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (response.ok) return;
    } catch { /* server startup */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Timed out waiting for ${url}`);
}
function startApp(root, port, name) {
  const fd = fs.openSync(path.join(outputDir, `${name}.log`), 'w');
  const env = {
    ...process.env, NEXT_TELEMETRY_DISABLED: '1', NEXT_PUBLIC_SUPABASE_URL: origins.stub,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'local-smoke-anon-key', SUPABASE_SERVICE_ROLE_KEY: 'local-smoke-service-key',
    NEXT_PUBLIC_SITE_URL: origins[name], NEXT_PUBLIC_APP_URL: origins[name], STUDY_APP_URL: origins.study,
    ADMIN_EMAILS: 'smoke-admin@example.test', PUBLIC_PLANS_ALLOWED_ORIGINS: origins.online,
    WALLET_CHARGING_ENABLED: 'false', WALLET_BILLING_ENABLED: 'true', CRON_SECRET: 'local-smoke-cron-secret',
    PADDLE_API_KEY: '', PADDLE_WEBHOOK_SECRET: '', NEXT_PUBLIC_PADDLE_CLIENT_TOKEN: '',
    AI_GATEWAY_URL: origins.stub, AI_ROUTER_URL: origins.stub, REDIS_URL: '',
  };
  const child = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'start', '-H', '127.0.0.1', '-p', String(port)], {
    cwd: root, env, stdio: ['ignore', fd, fd],
  });
  fs.closeSync(fd); children.push(child); return child;
}

try {
  await new Promise((resolve) => fixture.listen(54321, '127.0.0.1', resolve));
  const study = startApp(studyRoot, 3100, 'study');
  await waitFor(`${origins.study}/api/public/plans?audience=online`, study);
  browser = await chromium.launch({ headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '/usr/bin/chromium',
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const adminContext = await browser.newContext();
  await restrictToLoopback(adminContext);
  await adminContext.addCookies([
    { name: 'sb-127-auth-token', value: sessionCookie(true), domain: '127.0.0.1', path: '/' },
    { name: 'NEXT_LOCALE', value: 'en', domain: '127.0.0.1', path: '/' },
  ]);
  const anonymous = await browser.newContext();
  await restrictToLoopback(anonymous);
  const unauthorized = await anonymous.request.get(`${origins.study}/api/admin/billing/plans`);
  assert.equal(unauthorized.status(), 403);
  record('Study admin API denies logged-out callers', { status: unauthorized.status() });

  const admin = await adminContext.newPage();
  await admin.goto(`${origins.study}/admin/billing-plans`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await admin.getByRole('heading', { name: 'Billing plans & credits' }).waitFor({ timeout: 30000 });
  await admin.getByRole('button').filter({ hasText: 'student-pro-monthly - click to edit' }).click();
  await admin.getByLabel('Amount', { exact: true }).first().fill('3.49');
  const saved = admin.waitForResponse((response) => response.url().endsWith('/api/admin/billing/plans') && response.request().method() === 'POST');
  await admin.getByRole('button', { name: 'Save plan', exact: true }).click();
  const savedResponse = await saved;
  assert.equal(savedResponse.status(), 200, await savedResponse.text());
  record('Study admin browser editor saves changed USD price', { before: 2.99, after: 3.49 });

  const publicResponse = await anonymous.request.get(`${origins.study}/api/public/plans?audience=online`, { headers: { 'Cache-Control': 'no-cache', Origin: origins.online } });
  assert.equal(publicResponse.status(), 200);
  const payload = await publicResponse.json();
  const changed = payload.plans.find((plan) => plan.id === 'student-pro-monthly');
  assert.equal(changed.prices.find((price) => price.currency === 'USD').amount, 3.49);
  assert.equal(changed.checkoutUrl, `${origins.study}/checkout?plan=student-pro-monthly`);
  assert.equal(payload.transactionFeeRate, 0.05);
  assert.equal(publicResponse.headers()['access-control-allow-origin'], origins.online);
  assert.equal(JSON.stringify(payload).includes('provider_price_id'), false);
  record('Public plans API returns edited price, centralized fee and safe checkout link');
  assert.equal(tables.platform_settings[0].value.subscriptionPlans.PRO.price.USD.monthly, 3.49);
  record('Study legacy displayed price mirrors wallet catalogue');

  const regular = await browser.newContext();
  await restrictToLoopback(regular);
  await regular.addCookies([{ name: 'sb-127-auth-token', value: sessionCookie(false), domain: '127.0.0.1', path: '/' }]);
  const denied = await regular.request.post(`${origins.study}/api/admin/billing/plans`, { data: { id: 'student-pro-monthly' } });
  assert.equal(denied.status(), 403);
  record('Study admin API denies authenticated non-admin callers', { status: denied.status() });

  // Start online after the edit: no previous app fetch cache can hide the new price.
  fs.rmSync(path.join(onlineRoot, '.next/cache/fetch-cache'), { recursive: true, force: true });
  const online = startApp(onlineRoot, 3200, 'online');
  await waitFor(`${origins.online}/pricing`, online);
  const visitor = await anonymous.newPage();
  await visitor.goto(`${origins.online}/pricing`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await visitor.getByRole('heading', { name: 'Clear plans. More room to create.' }).waitFor();
  const card = visitor.locator('article').filter({ has: visitor.getByRole('heading', { name: 'Pro', exact: true }) });
  assert.match(await card.innerText(), /\$3\.49/);
  const choose = card.getByRole('link', { name: 'Choose Pro', exact: true });
  assert.equal(await choose.getAttribute('href'), `${origins.study}/checkout?plan=student-pro-monthly`);
  assert.match(await visitor.locator('body').innerText(), /5%/);
  record('Online pricing renders updated price and fee from real study API');

  await visitor.setViewportSize({ width: 390, height: 844 });
  assert.equal(await visitor.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true);
  record('Online pricing mobile viewport has no horizontal overflow');

  await choose.click();
  await visitor.waitForURL((url) => url.origin === origins.study && url.pathname === '/login', { timeout: 60000 });
  assert.equal(new URL(visitor.url()).searchParams.get('redirect'), '/checkout?plan=student-pro-monthly');
  record('Online Choose link reaches study login preserving selected checkout plan');

  const report = { status: 'passed', at: new Date().toISOString(), checks,
    fixture: 'Real Next apps + actual browser; Supabase HTTP/Auth/REST in-memory fixture. No live billing, SQL RLS, OAuth or provider calls.',
    requests,
  };
  fs.writeFileSync(path.join(outputDir, 'shared-wallet-smoke.json'), JSON.stringify(report, null, 2));
  process.stdout.write(`ALL ${checks.length} BROWSER SMOKE CHECKS PASSED\n`);
} catch (error) {
  fs.writeFileSync(path.join(outputDir, 'shared-wallet-smoke.json'), JSON.stringify({ status: 'failed', at: new Date().toISOString(), checks, error: String(error), requests }, null, 2));
  process.stderr.write(`${error.stack || error}\n`);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  for (const child of children) child.kill('SIGTERM');
  await new Promise((resolve) => fixture.close(resolve));
  // Next children can keep inherited handles alive briefly; do not leak test servers.
  for (const child of children) if (child.exitCode === null) child.kill('SIGKILL');
}
