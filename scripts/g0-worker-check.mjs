/** G0: exercise the existing Worker and Better Auth on isolated local workerd/D1.
 * No npm install, no deployment, no remote D1 writes, no production secret.
 * Run from the project root: node scripts/g0-worker-check.mjs
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';

const root = process.cwd();
const required = ['package.json', 'package-lock.json', 'wrangler.toml', 'apps/api/src/runtime/worker.ts', 'dist/web/index.html'];
if (!required.every(p => existsSync(resolve(root, p)))) {
  console.error('Ouvrir le terminal dans C:\\hotel-management. Le build frontend existant est requis.');
  process.exit(1);
}
const packageInfo = JSON.parse(readFileSync('package.json', 'utf8'));
if (packageInfo.name !== 'hotel-management' || !/^26\./.test(process.versions.node)) {
  console.error('Projet hotel-management et Node 26 LTS requis.'); process.exit(1);
}
const cli = resolve(root, 'node_modules/wrangler/bin/wrangler.js');
if (!existsSync(cli)) { console.error('Wrangler local manquant : aucune installation automatique.'); process.exit(1); }
const local = resolve(root, '.local');
mkdirSync(local, { recursive: true });
const runDir = mkdtempSync(resolve(local, 'g0-worker-'));
const config = resolve(runDir, 'wrangler.json');
const persistence = resolve(runDir, 'state');
const reportPath = resolve(local, 'g0-worker-report.json');
const report = { date: new Date().toISOString(), node: process.version, mode: 'workerd et D1 simules localement', status: 'EN_COURS', checks: [], pending: ['Exécution réelle Cloudflare et mesure CPU', 'Limitation distribuée des tentatives de connexion', 'Recette complète G0'] };
let worker, workerLog = '', stage = 'preparation';
let interrupted = false;
const children = new Set();
const confidential = [];
const childEnv = { ...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false' };
function clean(text) {
  let value = String(text);
  for (const item of confidential) if (item) value = value.split(item).join('[MASQUE]');
  // Do not expose cookies or credentials in shared logs.
  return value.replace(/(set-cookie|authorization|cookie)\s*[:=][^\r\n]*/gi, '$1: [MASQUE]').slice(-6000);
}
function save() { writeFileSync(reportPath, JSON.stringify(report, null, 2)); }
function passed(name, extra = {}) { report.checks.push({ name, ok: true, ...extra }); save(); console.log('[OK] ' + name); }
function step(name) { stage = name; console.log('\n=== ' + name + ' ==='); }
function stopChild(proc) {
  if (!proc?.pid || proc.exitCode !== null || proc.signalCode !== null) return;
  if (process.platform === 'win32') {
    // Only terminate the process tree started by this script.
    spawnSync('taskkill.exe', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 8000 });
  } else {
    try { process.kill(-proc.pid, 'SIGTERM'); } catch { try { proc.kill('SIGTERM'); } catch { /* already exited */ } }
  }
}
function start(args) {
  if (interrupted) throw Error('Recette interrompue');
  const proc = spawn(process.execPath, [cli, ...args], { cwd: root, env: childEnv, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: process.platform !== 'win32' });
  children.add(proc);
  proc.once('close', () => children.delete(proc));
  return proc;
}
async function runCli(args) {
  const proc = start(args);
  let output = '';
  const append = data => { output = (output + data.toString()).slice(-16000); };
  proc.stdout.on('data', append); proc.stderr.on('data', append);
  await new Promise((ok, fail) => {
    const deadline = setTimeout(() => { stopChild(proc); fail(Error('Delai Wrangler depasse')); }, 120000);
    proc.once('error', e => { clearTimeout(deadline); fail(e); });
    proc.once('close', code => { clearTimeout(deadline); code === 0 ? ok() : fail(Error('Wrangler a retourne ' + code + '\n' + clean(output))); });
  });
}
async function reservePort() {
  const server = createServer();
  await new Promise((ok, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', ok); });
  const port = server.address().port;
  await new Promise((ok, fail) => server.close(e => e ? fail(e) : ok()));
  return port;
}
const rel = p => relative(runDir, resolve(root, p)).replaceAll('\\', '/');
function sqlValue(value) {
  if (value === null) return 'NULL';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'string') return "'" + value.replaceAll("'", "''") + "'";
  throw Error('Valeur de fixture SQL non prise en charge');
}
function insert(table, row) {
  const keys = Object.keys(row);
  if (!['user', 'account'].includes(table) || !keys.every(key => /^[A-Za-z][A-Za-z0-9_]*$/.test(key))) throw Error('Fixture SQL invalide');
  return `INSERT INTO "${table}" (${keys.map(key => `"${key}"`).join(',')}) VALUES (${keys.map(key => sqlValue(row[key])).join(',')});`;
}
async function createFixtures(baseURL, secret) {
  const { drizzleAdapter } = await import('@better-auth/drizzle-adapter');
  const { schema } = await import('../packages/database/schema.ts');
  const { openLocal } = await import('../packages/database/local.ts');
  const { createAuth } = await import('../apps/api/src/modules/auth/service.ts');
  const { raw, db } = openLocal(':memory:');
  try {
    const auth = createAuth(drizzleAdapter(db, { provider: 'sqlite', schema }), { baseURL, secret, provisioning: true });
    const accounts = [];
    for (const role of ['administrateur', 'reception']) {
      const email = `${role}-${randomBytes(6).toString('hex')}@example.invalid`;
      const password = randomBytes(24).toString('base64url');
      confidential.push(password);
      const result = await auth.api.signUpEmail({ body: { name: 'Compte fictif G0', email, password } });
      raw.prepare('UPDATE "user" SET role=? WHERE id=?').run(role, result.user.id);
      accounts.push({ email, password, role });
    }
    const users = raw.prepare('SELECT * FROM "user"').all();
    const credentials = raw.prepare('SELECT * FROM account').all();
    assert.equal(users.length, 2); assert.equal(credentials.length, 2);
    for (const credential of credentials) confidential.push(credential.password);
    const seedFile = resolve(runDir, 'fixtures.sql');
    writeFileSync(seedFile, [...users.map(row => insert('user', row)), ...credentials.map(row => insert('account', row))].join('\n'), { mode: 0o600 });
    return { accounts, seedFile };
  } finally { raw.close(); }
}
async function main() {
  const port = await reservePort();
  const baseURL = `http://127.0.0.1:${port}`;
  const secret = randomBytes(48).toString('hex'); confidential.push(secret);
  // This isolated configuration mirrors the committed runtime, never targets either remote database.
  writeFileSync(config, JSON.stringify({
    name: 'hotel-management-g0-local', main: rel('apps/api/src/runtime/worker.ts'),
    compatibility_date: '2026-12-01', compatibility_flags: ['nodejs_compat'],
    workers_dev: false, preview_urls: false,
    assets: { directory: rel('dist/web'), not_found_handling: 'single-page-application', run_worker_first: ['/api/*'] },
    vars: { BASE_URL: baseURL, G0_ENABLE: 'local-validation' },
    d1_databases: [{ binding: 'DB', database_name: 'g0-isolated-local', database_id: randomUUID(), migrations_dir: rel('migrations') }]
  }, null, 2));
  writeFileSync(resolve(runDir, '.dev.vars'), `BETTER_AUTH_SECRET="${secret}"\n`, { mode: 0o600 });
  save();
  const localArgs = ['--config', config, '--local', '--persist-to', persistence];
  step('Migration D1 isolee');
  await runCli(['d1', 'migrations', 'apply', 'DB', ...localArgs]);
  passed('Migrations D1 locales appliquees');
  step('Comptes de test prives');
  const { accounts, seedFile } = await createFixtures(baseURL, secret);
  await runCli(['d1', 'execute', 'DB', '--file', seedFile, '--yes', ...localArgs]);
  rmSync(seedFile, { force: true });
  passed('Deux comptes fictifs importes via D1 local');
  step('Demarrage du Worker');
  worker = start(['dev', ...localArgs, '--ip', '127.0.0.1', '--port', String(port), '--show-interactive-dev-session=false']);
  const append = data => { workerLog = (workerLog + data.toString()).slice(-16000); };
  worker.stdout.on('data', append); worker.stderr.on('data', append);
  let spawnError;
  worker.on('error', error => { spawnError = error; });
  const request = (path, init = {}) => {
    if (interrupted) throw Error('Recette interrompue');
    return fetch(baseURL + path, { ...init, redirect: 'manual', signal: AbortSignal.timeout(15000) });
  };
  const deadline = Date.now() + 90000;
  let health;
  while (Date.now() < deadline) {
    if (interrupted) throw Error('Recette interrompue');
    if (spawnError) throw spawnError;
    if (worker.exitCode !== null || worker.signalCode !== null) throw Error('Worker arrete avant la recette');
    try { health = await request('/api/v1/health'); break; } catch { await sleep(500); }
  }
  assert.ok(health, 'Worker non accessible');
  assert.equal(health.status, 200, 'Health Worker/D1');
  assert.deepEqual(await health.json(), { status: 'ok', stage: 'G0', database: 'ok' });
  passed('Worker actif et requete D1 reelle dans workerd local');
  const html = await request('/'); assert.equal(html.status, 200); assert.match(html.headers.get('content-type') ?? '', /text\/html/i);
  passed('Frontend servi par le Worker');
  const session = cookie => request('/api/v1/session', { headers: cookie ? { Cookie: cookie } : {} });
  const post = (path, body, cookie) => request(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: baseURL, ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
  step('Recette HTTP Better Auth');
  assert.equal((await session()).status, 401); passed('Session anonyme refusee');
  const blocked = await post('/api/auth/sign-up/email', { name: 'Intrus fictif', email: 'blocked@example.invalid', password: randomBytes(24).toString('base64url') });
  assert.ok(blocked.status >= 400 && blocked.status < 500, `Inscription publique : HTTP ${blocked.status}`);
  passed('Inscription publique interdite');
  for (const account of accounts) {
    const t = performance.now();
    const login = await post('/api/auth/sign-in/email', { email: account.email, password: account.password });
    assert.equal(login.status, 200, 'Connexion ' + account.role);
    const cookie = login.headers.getSetCookie().map(v => v.split(';')[0]).join('; ');
    assert.ok(cookie, 'Cookie absent'); confidential.push(cookie);
    passed('Connexion ' + account.role, { wallMs: Math.round(performance.now() - t) });
    const current = await session(cookie); assert.equal(current.status, 200); assert.equal((await current.json()).role, account.role);
    passed('Role confirme ' + account.role);
    const probe = await request('/api/v1/admin-probe', { headers: { Cookie: cookie } });
    assert.equal(probe.status, account.role === 'administrateur' ? 200 : 403);
    passed('RBAC ' + account.role);
    assert.equal((await post('/api/auth/sign-out', {}, cookie)).status, 200);
    assert.equal((await session(cookie)).status, 401);
    passed('Deconnexion et invalidation ' + account.role);
  }
  report.status = 'G0-WORKER-LOCAL-OK';
}
const handleSignal = () => { interrupted = true; for (const proc of children) stopChild(proc); report.status = 'INTERROMPU'; save(); };
process.once('SIGINT', handleSignal); process.once('SIGTERM', handleSignal);
try {
  await main();
  if (interrupted) { report.status = 'INTERROMPU'; process.exitCode = 1; }
} catch (e) {
  report.status = interrupted ? 'INTERROMPU' : 'NO-GO-WORKER-LOCAL';
  report.failure = { stage, message: clean(e?.message ?? e), workerLog: clean(workerLog) };
  console.error(report.status + ' : ' + report.failure.message);
  process.exitCode = 1;
} finally {
  for (const proc of children) stopChild(proc);
  // Windows may retain handles briefly; delete only this run's isolated directory.
  try { rmSync(runDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
  catch { report.cleanup = 'Dossier de recette prive conserve sous .local ; ne pas partager.'; }
  save();
  console.log('\n' + report.status + ' | .local/g0-worker-report.json');
  console.log('Aucun deploiement. Aucune modification de la base Cloudflare distante.');
  console.log('Les durees HTTP ne mesurent pas le CPU Cloudflare Free.');
}
