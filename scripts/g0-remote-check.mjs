/** G0 distant: recette HTTPS protégée, base de test existante uniquement.
 * Aucun npm install, aucun changement du wrangler.toml principal.
 * Lancement: node scripts/g0-remote-check.mjs
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const root = process.cwd();
const cli = resolve(root, 'node_modules/wrangler/bin/wrangler.js');
const accountId = 'b2bfd743965e381f4dbb7d9006fc4b11';
const testDb = 'hotel-demo';
const testId = '495243af-bd09-4d28-85a1-19f694a44f5d';
const mainId = '651e7336-d6ac-47fa-b49e-cce766247dc4';
const workerName = 'hotel-management';
const required = ['package.json', 'package-lock.json', 'wrangler.toml', 'migrations/0001_auth.sql', 'apps/api/src/runtime/worker.ts', 'scripts/g0-remote-gate.mjs', 'dist/web/index.html', 'node_modules/wrangler/bin/wrangler.js'];
if (!required.every(p => existsSync(resolve(root,p)))) throw Error('Ouvrir C:\\hotel-management et conserver le build G0 existant.');
assert.equal(JSON.parse(readFileSync('package.json','utf8')).name,workerName);
assert.match(process.versions.node,/^26\./,'Node.js 26 requis');
const original = readFileSync('wrangler.toml','utf8');
assert.ok(original.includes(mainId) && original.includes('hotel-management-db'),'Configuration principale inattendue. Aucune mutation.');
const rl = createInterface({input:stdin,output:stdout});
let subdomain, approval;
try {
  subdomain = (await rl.question('Sous-domaine Cloudflare (Entree = ruddyandrianalison) : ')).trim() || 'ruddyandrianalison';
  assert.match(subdomain,/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/,'Sous-domaine invalide');
  console.log(`\nRecette distante protegee : https://${workerName}.${subdomain}.workers.dev`);
  console.log('Publication du Worker de ce projet uniquement, avec secret obligatoire pour toutes les requetes.');
  console.log('Utilisation de hotel-demo (base de test existante); hotel-management-db ne sera pas modifiee.');
  console.log('Deux comptes fictifs seront crees puis supprimes. Aucun abonnement, aucun upgrade.');
  console.log('Confirmer uniquement si Workers Free est actif et si ce Worker est nouveau ou reserve a ce projet.');
  approval = await rl.question('Autoriser cette recette distante protegee (OUI) : ');
} finally {rl.close();}
if (approval.trim() !== 'OUI') {console.log('Annule. Aucune modification distante.');process.exit(0);}
const baseURL = `https://${workerName}.${subdomain}.workers.dev`;
const local = resolve(root,'.local'); mkdirSync(local,{recursive:true});
const dir = mkdtempSync(resolve(local,'g0-remote-'));
const config = resolve(dir,'wrangler.json');
const secretsFile = resolve(dir,'secrets.json');
const seedFile = resolve(dir,'fixtures.sql');
const cleanupFile = resolve(dir,'cleanup.sql');
const reportPath = resolve(local,'g0-remote-report.json');
const gate = randomBytes(48).toString('hex'), authSecret = randomBytes(48).toString('hex');
const blockedEmail = `g0-blocked-${randomBytes(12).toString('hex')}@example.invalid`;
const blockedPassword = randomBytes(24).toString('base64url');
const hidden = [gate,authSecret,blockedPassword];
const report = {date:new Date().toISOString(),status:'EN_COURS',url:baseURL,worker:workerName,database:testDb,primaryDatabaseUntouched:true,checks:[],http:[],pending:['Mesure CPU Cloudflare dans Observabilite','Protection distribuee contre les tentatives de connexion','Autres criteres du registre G0'],cleanup:'NON_REQUIS'};
let stage='preparation', seedAttempted=false, child=null, interrupted=false;
function save(){writeFileSync(reportPath,JSON.stringify(report,null,2));}
function step(s){stage=s;console.log('\n=== '+s+' ===');}
function ok(s){report.checks.push(s);save();console.log('[OK] '+s);}
function sanitize(s){let result=String(s);for(const v of hidden) if(v)result=result.split(v).join('[MASQUE]');return result.replace(/(authorization|set-cookie|cookie)\s*[:=][^\r\n]*/gi,'$1: [MASQUE]').slice(-5000);}
function stop(proc){if(!proc?.pid||proc.exitCode!==null||proc.signalCode!==null)return;if(process.platform==='win32')spawnSync('taskkill.exe',['/PID',String(proc.pid),'/T','/F'],{stdio:'ignore',windowsHide:true,timeout:8000});else{try{process.kill(-proc.pid,'SIGTERM');}catch{proc.kill('SIGTERM');}}}
const childEnv={...process.env,CI:'true',WRANGLER_SEND_METRICS:'false'};
async function run(args,{cleanup=false,quiet=false}={}){
  if(interrupted&&!cleanup)throw Error('Recette interrompue');
  const proc=spawn(process.execPath,[cli,...args,'--config',config],{cwd:root,env:childEnv,stdio:['ignore','pipe','pipe'],windowsHide:true,detached:process.platform!=='win32'});child=proc;
  let output='';
  const append=d=>{output=(output+d.toString()).slice(-50000);};proc.stdout.on('data',append);proc.stderr.on('data',append);
  try{return await new Promise((yes,no)=>{const timer=setTimeout(()=>{stop(proc);no(Error('Delai Wrangler depasse; etat distant a verifier.'));},180000);proc.once('error',e=>{clearTimeout(timer);no(e);});proc.once('close',code=>{clearTimeout(timer);if(code===0){if(!quiet)console.log(sanitize(output).trim());yes(output);}else no(Error('Wrangler: '+code+'\n'+sanitize(output)));});});}finally{if(child===proc)child=null;}
}
const rel=p=>relative(dir,resolve(root,p)).replaceAll('\\','/');
function literal(v){if(v===null)return 'NULL';if(typeof v==='number'&&Number.isFinite(v))return String(v);if(typeof v==='string')return "'"+v.replaceAll("'","''")+"'";throw Error('Valeur SQL non prise en charge');}
function insert(table,row){const keys=Object.keys(row);assert.ok(['user','account'].includes(table)&&keys.every(k=>/^[a-zA-Z][a-zA-Z0-9_]*$/.test(k)));return `INSERT INTO "${table}" (${keys.map(k=>`"${k}"`).join(',')}) VALUES (${keys.map(k=>literal(row[k])).join(',')});`;}
async function fixtures(){
  const {drizzleAdapter}=await import('@better-auth/drizzle-adapter');
  const {schema}=await import('../packages/database/schema.ts');
  const {openLocal}=await import('../packages/database/local.ts');
  const {createAuth}=await import('../apps/api/src/modules/auth/service.ts');
  const {raw,db}=openLocal(':memory:');
  try{
    const auth=createAuth(drizzleAdapter(db,{provider:'sqlite',schema}),{secret:authSecret,baseURL,provisioning:true});
    const accounts=[];
    for(const role of ['administrateur','reception']){
      const email=`g0-${role}-${randomBytes(10).toString('hex')}@example.invalid`, password=randomBytes(24).toString('base64url');hidden.push(password);
      const result=await auth.api.signUpEmail({body:{name:'Compte fictif G0',email,password}});
      raw.prepare('UPDATE "user" SET role=? WHERE id=?').run(role,result.user.id);
      accounts.push({email,password,role,id:result.user.id});
    }
    const users=raw.prepare('SELECT * FROM "user"').all(), credentials=raw.prepare('SELECT * FROM account').all();assert.equal(users.length,2);assert.equal(credentials.length,2);
    for(const r of credentials)hidden.push(r.password);
    writeFileSync(seedFile,[...users.map(r=>insert('user',r)),...credentials.map(r=>insert('account',r))].join('\n'),{mode:0o600});
    const ids=accounts.map(a=>literal(a.id)).join(',');
    // Les identifiants uniques generes par cette recette sont les seules lignes supprimees.
    writeFileSync(cleanupFile,`DELETE FROM session WHERE userId IN (${ids});\nDELETE FROM account WHERE userId IN (${ids});\nDELETE FROM "user" WHERE id IN (${ids});\nDELETE FROM session WHERE userId IN (SELECT id FROM "user" WHERE email=${literal(blockedEmail)});\nDELETE FROM account WHERE userId IN (SELECT id FROM "user" WHERE email=${literal(blockedEmail)});\nDELETE FROM "user" WHERE email=${literal(blockedEmail)};\n`,{mode:0o600});
    return accounts;
  }finally{raw.close();}
}
async function request(path,{method='GET',body,cookie,protectedRequest=true}={}){
  if(interrupted)throw Error('Recette interrompue');
  const headers={...(protectedRequest?{Authorization:`Bearer ${gate}`}:{})};
  if(cookie)headers.Cookie=cookie;
  if(body!==undefined){headers['Content-Type']='application/json';headers.Origin=baseURL;}
  const t=performance.now();
  const r=await fetch(baseURL+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(30000)});
  report.http.push({method,path,status:r.status,cfRay:r.headers.get('cf-ray'),wallMs:Math.round(performance.now()-t)});save();return r;
}
const execute=(file,options={})=>run(['d1','execute',testDb,'--remote','--file',file,'--yes'],options);
const onSignal=()=>{interrupted=true;stop(child);};process.once('SIGINT',onSignal);process.once('SIGTERM',onSignal);
try{
  writeFileSync(resolve(dir,'entry.mjs'),`import runtime from ${JSON.stringify(rel('apps/api/src/runtime/worker.ts'))};\nimport {createGuardedWorker} from ${JSON.stringify(rel('scripts/g0-remote-gate.mjs'))};\nexport default createGuardedWorker(runtime);\n`);
  writeFileSync(config,JSON.stringify({name:workerName,account_id:accountId,main:'entry.mjs',compatibility_date:'2026-12-01',compatibility_flags:['nodejs_compat'],workers_dev:true,preview_urls:false,assets:{directory:rel('dist/web'),binding:'ASSETS',not_found_handling:'single-page-application',run_worker_first:true},vars:{BASE_URL:baseURL,G0_ENABLE:'remote-validation'},observability:{logs:{enabled:true,invocation_logs:true,head_sampling_rate:1}},d1_databases:[{binding:'DB',database_name:testDb,database_id:testId,migrations_dir:rel('migrations')}]},null,2));
  writeFileSync(secretsFile,JSON.stringify({G0_GATE_SECRET:gate,BETTER_AUTH_SECRET:authSecret}),{mode:0o600});save();
  step('Migration de la base de test existante');await run(['d1','migrations','apply',testDb,'--remote']);ok('Base de test D1 preparee');
  step('Comptes fictifs isoles');const accounts=await fixtures();seedAttempted=true;await execute(seedFile,{quiet:true});rmSync(seedFile,{force:true});ok('Deux comptes fictifs crees');
  step('Deploiement protege');await run(['deploy','--secrets-file',secretsFile]);rmSync(secretsFile,{force:true});ok('Worker deploye avec protection G0');
  step('Controle HTTPS et refus des acces non autorises');
  for(const path of ['/','/api/v1/health']){const r=await request(path,{protectedRequest:false});assert.equal(r.status,404,'Acces sans secret: '+path);await r.arrayBuffer();}ok('Frontend et API inaccessibles sans secret');
  const health=await request('/api/v1/health');assert.equal(health.status,200,'Health HTTPS');assert.deepEqual(await health.json(),{status:'ok',stage:'G0',database:'ok'});ok('API distante et D1 operationnels');
  const html=await request('/');assert.equal(html.status,200);assert.match(html.headers.get('content-type')||'',/text\/html/i);await html.arrayBuffer();ok('Frontend servi via HTTPS');
  step('Recette HTTP distante');
  const session=cookie=>request('/api/v1/session',{cookie});
  const post=(path,body,cookie)=>request(path,{method:'POST',body,cookie});
  assert.equal((await session()).status,401);ok('Session anonyme refusee');
  const blocked=await post('/api/auth/sign-up/email',{name:'Inscription interdite',email:blockedEmail,password:blockedPassword});assert.ok(blocked.status>=400&&blocked.status<500,'Inscription publique: '+blocked.status);ok('Inscription publique interdite');
  for(const a of accounts){
    const login=await post('/api/auth/sign-in/email',{email:a.email,password:a.password});assert.equal(login.status,200,'Connexion '+a.role);
    const cookie=login.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ');assert.ok(cookie,'Cookie absent');hidden.push(cookie);ok('Connexion '+a.role);
    const s=await session(cookie);assert.equal(s.status,200);assert.equal((await s.json()).role,a.role);ok('Role '+a.role+' confirme');
    assert.equal((await request('/api/v1/admin-probe',{cookie})).status,a.role==='administrateur'?200:403);ok('RBAC '+a.role);
    assert.equal((await post('/api/auth/sign-out',{},cookie)).status,200);assert.equal((await session(cookie)).status,401);ok('Deconnexion et invalidation '+a.role);
  }
  report.status='G0-WORKER-REMOTE-HTTP-OK';
}catch(e){report.status=interrupted?'INTERROMPU':'NO-GO-WORKER-REMOTE';report.failure={stage,message:sanitize(e.message??e)};console.error(report.status+': '+report.failure.message);process.exitCode=1;}
finally{
  for(const f of [secretsFile,seedFile]){try{rmSync(f,{force:true});}catch{report.privateFileCleanup='Fichier prive restant sous .local; ne pas partager ce dossier.';}}
  if(seedAttempted){try{step('Nettoyage des comptes de recette');await execute(cleanupFile,{cleanup:true,quiet:true});report.cleanup='OK';ok('Comptes fictifs et sessions supprimes');}catch(e){report.cleanup='A_REPRENDRE';report.cleanupFile=cleanupFile;report.cleanupCommand=`npm.cmd exec -- wrangler d1 execute ${testDb} --remote --file "${cleanupFile}" --yes --config "${config}"`;report.cleanupError=sanitize(e.message??e);report.status='NO-GO-NETTOYAGE';console.error('Nettoyage non confirme. Voir la commande dans le rapport.');process.exitCode=1;}}
  if(report.cleanup!=='A_REPRENDRE'){try{rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:200});}catch{report.privateFileCleanup='Dossier de recette prive conserve sous .local; ne pas partager.';}}
  save();console.log('\n'+report.status+' | .local/g0-remote-report.json');
  console.log('Configuration principale et base principale inchangees. Le Worker de recette reste verrouille.');
  console.log('CPU reel a relever dans Cloudflare Observabilite ; wallMs n est pas le temps CPU.');
}
