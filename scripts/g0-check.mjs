import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { release, arch } from 'node:os';

// G0 installation recovery: retain the V0.1.1 package.json and package-lock.json.
const dir = resolve('.local');
mkdirSync(dir, { recursive: true });
const report = { date: new Date().toISOString(), node: process.version, platform: process.platform, osRelease: release(), arch: arch(), results: [], installationPolicy: 'Prefer cache; extract without lifecycle scripts; validate SQLite; selectively rebuild other installed dependencies' };
function save() { writeFileSync(resolve(dir, 'g0-report.json'), JSON.stringify(report, null, 2)); }
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
function run(name, args) {
  console.log('\n=== ' + name + ' ===');
  const start = Date.now();
  const logfile = resolve(dir, name + '.log');
  writeFileSync(logfile, '');
  return new Promise((done) => {
    const proc = spawn(npm, args, { shell: process.platform === 'win32', stdio: ['inherit', 'pipe', 'pipe'], env: process.env });
    let error = '';
    function output(chunk, target) { target.write(chunk); appendFileSync(logfile, chunk); }
    proc.stdout.on('data', chunk => output(chunk, process.stdout));
    proc.stderr.on('data', chunk => output(chunk, process.stderr));
    proc.on('error', e => { error = e.message; output(error + '\n', process.stderr); });
    proc.on('close', code => {
      const ok = code === 0 && !error;
      report.results.push({ name, ok, durationMs: Date.now() - start, exit: code, ...(error ? { error } : {}) });
      save(); done(ok);
    });
  });
}
function stop(reason) { report.status = 'NO-GO'; report.reason = reason; save(); console.error('NO-GO : ' + reason + ' | Voir .local/g0-report.json'); process.exit(1); }
const runtime = /^26\.(\d+)\.(\d+)$/.exec(process.versions.node);
if (!runtime || Number(runtime[1]) < 15) stop('Node.js 26 LTS (26.15.0 minimum) requis par l’avenant technique 001.');
if (process.platform === 'win32' && Number(release().split('.')[2]) < 22000) { report.warning = 'Windows anterieur a 11 : le support officiel de Wrangler recent est limite a Windows 11.'; save(); console.warn(report.warning); }
const net = ['--prefer-offline', '--fetch-retries=0', '--fetch-timeout=30000'];
if (!existsSync('package-lock.json') && !await run('resolution', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit', ...net])) stop('Resolution npm impossible; verifier les logs.');
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const inventory = Object.entries(lock.packages ?? {}).filter(([p]) => p.includes('node_modules/')).map(([p, x]) => ({ path: p, version: x.version, license: x.license ?? null, integrity: x.integrity ?? null }));
writeFileSync(resolve(dir, 'licenses-lock.json'), JSON.stringify(inventory, null, 2));
const marker = resolve(dir, 'g0-install-recovery.json');
const fingerprint = createHash('sha256').update(readFileSync('package.json')).update(readFileSync('package-lock.json')).update(process.version + process.platform + arch()).digest('hex');
let previous;
try { previous = JSON.parse(readFileSync(marker, 'utf8')); } catch { /* first run */ }
const direct = { ...JSON.parse(readFileSync('package.json', 'utf8')).dependencies, ...JSON.parse(readFileSync('package.json', 'utf8')).devDependencies };
const directPresent = () => Object.keys(direct).every(name => { try { return JSON.parse(readFileSync(resolve('node_modules', name, 'package.json'), 'utf8')).version === direct[name]; } catch { return false; } });
const reuse = previous?.fingerprint === fingerprint && directPresent();
if (reuse) { console.log('\n=== installation ===\nInstallation precedente conservee (memes versions); aucun nouveau npm ci.'); report.installationReused = true; report.lifecycleReview = previous.lifecycleReview; save(); }
else {
  if (existsSync(marker)) unlinkSync(marker);
  if (!await run('installation', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=http', ...net])) stop('Extraction npm echouee. Cache et lockfile conserves; verifier installation.log.');
}
// This test actually loads the compiled SQLite binary, writes rows and checks SQL invariants.
// Never declare installation valid merely because npm returned 0.
if (!await run('sql', ['run', 'test:sql'])) { if (existsSync(marker)) unlinkSync(marker); stop('SQLite non valide : binaire precompile ou execution SQL incompatible. Ne pas installer de compilateur automatiquement.'); }
if (!reuse) {
  const rebuild = new Set();
  const skipped = [];
  for (const [path, meta] of Object.entries(lock.packages ?? {})) {
    if (!path.includes('node_modules/') || meta.link) continue;
    let pkg;
    try { pkg = JSON.parse(readFileSync(resolve(path, 'package.json'), 'utf8')); } catch { continue; } // optional foreign-platform package
    if (pkg.version !== meta.version) stop('Version installee differente du lockfile : ' + path);
    if (pkg.name === 'better-sqlite3') { skipped.push({ path, version: pkg.version, reason: 'Prebuild validated by SQL tests; do not trigger node-gyp' }); continue; }
    if (meta.hasInstallScript || ['preinstall', 'install', 'postinstall'].some(k => pkg.scripts?.[k])) {
      if (!/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i.test(pkg.name) || !/^\d+\.\d+\.\d+(?:[-+][a-z0-9.+-]+)?$/i.test(pkg.version)) stop('Identifiant de dependance non valide pour rebuild : ' + path);
      rebuild.add(`${pkg.name}@${pkg.version}`);
    }
  }
  if (!skipped.length) stop('Le pilote better-sqlite3 attendu est absent de l’inventaire installe.');
  const specs = [...rebuild].sort();
  report.lifecycleReview = { skipped, selectedForRebuild: specs }; save();
  // npm rebuild only the installed locked packages whose install hooks were deferred.
  // Do not call unqualified npm rebuild: it would include better-sqlite3 again.
  if (specs.length && !await run('hooks', ['rebuild', ...specs, '--foreground-scripts', '--ignore-scripts=false', ...net])) stop('Un autre hook de dependance a echoue. Voir hooks.log; ne pas forcer.');
  if (!directPresent()) stop('Des dependances directes sont manquantes ou ne correspondent pas aux versions verrouillees.');
  writeFileSync(marker, JSON.stringify({ fingerprint, lifecycleReview: report.lifecycleReview }, null, 2));
}
// Retain all of the original G0 checks; no audit or typechecking is bypassed.
const commands = [['audit', ['audit', '--audit-level=high', ...net]], ['lint', ['run', 'lint']], ['typecheck', ['run', 'typecheck']], ['build', ['run', 'build']], ['integration', ['test']], ['worker-bundle', ['run', 'worker:check']]];
let ok = true;
for (const [name, args] of commands) { if (!await run(name, args)) ok = false; }
report.status = ok ? 'G0-LOCAL-PARTIEL' : 'NO-GO';
report.pending = ['Verification manuelle des licences transitives et des hooks effectivement autorises par npm', 'E2E navigateur', 'D1 local et distant', 'CPU Worker', 'Concurrence simultanee', 'Sauvegarde/restauration', 'Charge et fonctionnement hors ligne'];
save(); console.log('\n' + report.status + ' — .local/g0-report.json'); process.exitCode = ok ? 0 : 1;
