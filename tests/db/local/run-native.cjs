#!/usr/bin/env node
// Disposable native PostgreSQL 16 bench. Never connects to a caller-supplied DB URL.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events');
if (!process.env.WALLET_PG_TOOL_DIR) throw new Error('Set WALLET_PG_TOOL_DIR; see tests/db/local/README.md');
const toolsRoot = path.resolve(process.env.WALLET_PG_TOOL_DIR);
const { Client } = require(path.join(toolsRoot, 'node_modules/pg'));
const pgRoot = path.join(toolsRoot, 'node_modules/@embedded-postgres/linux-x64');
const repo = path.resolve(__dirname, '../../..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilmai-wallet-test-'));
const logfile = path.join(temp, 'postgres.log');
let server, client, logfd;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function expect(cond, message) { if (!cond) throw new Error('ASSERT FAILED: ' + message); }
function command(exe, args, options = {}) {
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 120000, ...options });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error((r.stderr || r.stdout || exe + ' failed').trim());
  return r.stdout;
}
async function freePort() {
  const probe = net.createServer();
  probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve)); return port;
}
async function sqlFile(relative) {
  const sql = fs.readFileSync(path.join(repo, relative), 'utf8').replace(/^\\set ON_ERROR_STOP on\s*$/gm, '');
  return client.query(sql);
}
(async () => {
  try {
    command(process.execPath, [path.join(pgRoot, 'scripts/hydrate-symlinks.js')]);
    command(path.join(pgRoot, 'native/bin/initdb'), ['-D', path.join(temp, 'data'), '-A', 'trust', '-U', 'postgres', '--locale=C', '--encoding=UTF8']);
    const port = await freePort();
    const uri = 'postgresql://postgres@127.0.0.1:' + port;
    logfd = fs.openSync(logfile, 'a');
    server = spawn(path.join(pgRoot, 'native/bin/postgres'), ['-D', path.join(temp, 'data'), '-h', '127.0.0.1', '-p', String(port), '-c', 'unix_socket_directories='], { stdio: ['ignore', logfd, logfd] });
    for (let i = 0; i < 80; i++) {
      client = new Client({ connectionString: uri + '/postgres' });
      try { await client.connect(); break; }
      catch (error) {
        await client.end(); client = null;
        if (i === 79 || server.exitCode !== null) throw error;
        await sleep(100);
      }
    }
    console.log((await client.query('select version()')).rows[0].version);
    await client.query('create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;');
    await client.query('create database study_test');
    await client.end();
    client = new Client({ connectionString: uri + '/study_test' }); await client.connect();
    for (const file of ['01_auth_storage_stub.sql', '02_study_stub.sql']) {
      await sqlFile('tests/db/local/' + file); console.log('STUB ' + file);
    }
    const migrationDir = path.join(repo, 'database/migrations');
    const migrations = fs.readdirSync(migrationDir).filter(n => /^(01[5-9]|02[0-3])_.*\.sql$/.test(n)).sort();
    expect(migrations.length === 9, 'expected migrations 015 through 023');
    const baseline = (await client.query('select (select count(*) from auth.users) as users, (select count(*) from public.profiles) as profiles')).rows[0];
    for (let pass = 1; pass <= 2; pass++) {
      for (const file of migrations) {
        await sqlFile('database/migrations/' + file);
        const counts = (await client.query('select (select count(*) from auth.users) as users, (select count(*) from public.profiles) as profiles')).rows[0];
        expect(counts.users === baseline.users && counts.profiles === baseline.profiles, file + ' changed existing user/profile counts');
        console.log('APPLY ' + pass + ' ' + file + ' (user/profile counts unchanged)');
      }
      if (pass === 1) await client.query(`
        update wallet.billing_plan_prices set amount=8.88 where plan_id='student-pro-monthly' and currency='USD';
        update online.app_settings set value='"Edited site name"' where key='site_name';
        insert into wallet.billing_plans(id,name,active) values ('custom-review-plan','Admin custom plan',false);
      `);
    }
    expect((await client.query("select amount::text from wallet.billing_plan_prices where plan_id='student-pro-monthly' and currency='USD'")).rows[0].amount === '8.88', 'seed overwrote edited plan price');
    expect((await client.query("select value from online.app_settings where key='site_name'")).rows[0].value === 'Edited site name', 'seed overwrote online settings');
    expect((await client.query("select count(*) from wallet.billing_plan_prices where plan_id='custom-review-plan'")).rows[0].count === '0', 'seed invented a price for an admin-created plan');
    expect((await client.query('select sum(balance)::text as credits, count(*)::text as users from wallet.balances')).rows[0].credits === '1500', 'signup backfill credited twice');
    await client.query("update wallet.billing_plan_prices set amount=2.99 where plan_id='student-pro-monthly' and currency='USD';");
    console.log('PASS SEEDS: edits preserved, custom plan untouched, signup grant exactly once');
    const tests = await sqlFile('tests/db/wallet_tests.sql');
    expect(tests.some(r => r.rows?.some(row => row.result === 'ALL DB TESTS PASSED')), 'missing functional test success marker');
    console.log('PASS FUNCTIONAL: 18 groups; all assertions passed');
    const checks = await sqlFile('database/migrations/verification/10_postflight.sql');
    for (const result of checks) for (const row of result.rows || []) if ('violations' in row) {
      expect(Number(row.violations) === 0, row.check_name + ': ' + row.violations);
      console.log('PASS POSTFLIGHT: ' + row.check_name + ' = 0');
    }
    const binDir = path.join(temp, 'bin'); fs.mkdirSync(binDir);
    fs.copyFileSync(path.join(__dirname, 'native-psql.cjs'), path.join(binDir, 'psql')); fs.chmodSync(path.join(binDir, 'psql'), 0o755);
    await client.end(); client = null;
    console.log(command('bash', ['tests/db/concurrency.sh'], { cwd: repo, env: { ...process.env, WALLET_PG_TOOL_DIR: toolsRoot, PATH: binDir + path.delimiter + process.env.PATH, DB_URL: uri + '/study_test' } }).trim());
    client = new Client({ connectionString: uri + '/study_test' }); await client.connect();
    // Validate destructive rollback guards on disposable data, never on the real project.
    await client.query("select online.ensure_user_profile('00000000-0000-0000-0000-000000000001')");
    for (const file of ['018_online_schema.down.sql', '016_wallet_schema.down.sql']) {
      let rejected = false;
      try { await sqlFile('database/migrations/rollback/' + file); }
      catch (e) { rejected = /take a backup/.test(e.message); await client.query('rollback'); }
      expect(rejected, file + ' did not protect populated data');
      console.log('PASS GUARD: ' + file + ' refuses unconfirmed data removal');
    }
    await client.query("set online.allow_drop='yes'; set wallet.allow_drop='yes';");
    for (const file of [...migrations].reverse()) {
      const down = file.replace(/\.sql$/, '.down.sql');
      await sqlFile('database/migrations/rollback/' + down); console.log('ROLLBACK ' + down);
    }
    const after = (await client.query('select (select count(*) from auth.users) as users, (select count(*) from public.profiles) as profiles')).rows[0];
    expect(after.users === baseline.users && after.profiles === baseline.profiles, 'rollback changed existing users/profiles');
    expect((await client.query("select to_regnamespace('wallet') is null and to_regnamespace('online') is null as removed")).rows[0].removed, 'rollback did not remove new schemas');
    console.log('PASS ROLLBACKS: 023 through 015; existing auth/profile rows preserved');
    console.log('ALL NATIVE DATABASE CHECKS PASSED');
  } finally {
    if (client) await client.end();
    if (server && server.exitCode === null && server.signalCode === null) {
      const exited = once(server, 'exit'); server.kill('SIGTERM'); await exited;
    }
    if (logfd !== undefined) fs.closeSync(logfd);
    if (process.env.KEEP_WALLET_TEST_DATA === 'true') console.log('Disposable test artifacts: ' + temp);
    else fs.rmSync(temp, { recursive: true, force: true });
  }
})().catch(error => { console.error(error.message); if (error.where) console.error(error.where); process.exitCode = 1; });
