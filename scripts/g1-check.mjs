/** G1.1: validation intégrée hors réseau ; aucune installation ni publication. */
import { existsSync,readFileSync,mkdirSync,writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname,resolve } from 'node:path';
const args=process.argv.slice(2);
if(args.some(a=>a!=='--fixtures'))throw Error('Option inconnue. Utiliser --fixtures uniquement pour charger les données fictives locales.');
if(!existsSync('package.json')||JSON.parse(readFileSync('package.json','utf8')).name!=='hotel-management')throw Error('Ouvrir C:\\hotel-management.');
const [major,minor]=process.versions.node.split('.').map(Number);
if(major!==26||minor<15)throw Error('Node.js 26 LTS du projet requis.');
const report={stage:'G1.1',mode:'local',date:new Date().toISOString(),node:process.version,checks:[],status:'EN_COURS'};
mkdirSync('.local',{recursive:true});
function save(){writeFileSync('.local/g1-report.json',JSON.stringify(report,null,2));}
function run(name,command){console.log('\n=== '+name+' ===');const result=spawnSync(process.execPath,command,{stdio:'inherit',env:{...process.env,CI:'true',G1_SQL_REFERENCE:'0',G0_SQL_REFERENCE:'0'},windowsHide:true});const ok=result.status===0;report.checks.push({name,ok,status:result.status,error:result.error?.message});save();if(!ok)throw Error(name+' non validé. Aucun déploiement, aucune réinstallation.');}
function bin(pkg,name=pkg){const file=resolve('node_modules',pkg,'package.json');if(!existsSync(file))throw Error('Dépendance G0 absente : '+pkg+' ; aucune installation automatique.');const meta=JSON.parse(readFileSync(file,'utf8'));const path=typeof meta.bin==='string'?meta.bin:meta.bin?.[name];if(!path)throw Error('Exécutable manquant : '+name);return resolve(dirname(file),path);}
try{
  run('Régression SQL G0',['--test','tests/sql-preflight.mjs']);
  run('SQL et concurrence (pilote SQLite du projet)',['--test','tests/g1-sql.mjs']);
  run('Lint',[bin('eslint'),'apps','packages','tests']);
  run('TypeScript',[bin('typescript','tsc'),'--noEmit']);
  run('Recette HTTP G0 + G1',[bin('vitest'),'run','tests/g0.test.ts','tests/g1.test.ts']);
  run('Compilation frontend',[bin('vite'),'build','--config','apps/web/vite.config.ts']);
  if(args.includes('--fixtures'))run('Sauvegarde et jeu de données local fictif',['scripts/g1-fixtures.ts']);
  report.status='G1.1-LOCAL-OK';save();console.log('\nG1.1-LOCAL-OK | .local/g1-report.json');console.log('Pour ouvrir le logiciel : npm.cmd start');
}catch(e){report.status='NO-GO-G1.1';report.error=String(e.message??e);save();console.error('\nNO-GO-G1.1 : '+report.error);process.exitCode=1;}
