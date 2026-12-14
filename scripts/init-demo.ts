import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { schema } from '../packages/database/schema.ts';
import { openLocal } from '../packages/database/local.ts';
import { createAuth } from '../apps/api/src/modules/auth/service.ts';
import { localSecret } from '../apps/api/src/runtime/local-config.ts';
// Provisioning is local CLI only; no HTTP listener, no public signup.
const file='.local/demo-credentials.json';
if(existsSync(file)) throw new Error('Identifiants déjà créés. Ne pas réinitialiser une base existante.');
const {raw,db}=openLocal('.local/hotel-demo.sqlite');
try{
  if(raw.prepare('SELECT id FROM "user" LIMIT 1').get()) throw new Error('Base non vide. Initialisation refusée.');
  const auth=createAuth(drizzleAdapter(db,{provider:'sqlite',schema}),{secret:localSecret(),baseURL:'http://127.0.0.1:8787',provisioning:true});
  const email='admin@example.invalid';
  const password=randomBytes(24).toString('base64url');
  const result=await auth.api.signUpEmail({body:{name:'Administrateur de démonstration',email,password}});
  raw.prepare('UPDATE "user" SET role=? WHERE id=?').run('administrateur',result.user.id);
  raw.prepare('DELETE FROM session WHERE userId=?').run(result.user.id);
  writeFileSync(file,JSON.stringify({email,password},null,2),{flag:'wx',mode:0o600});
  console.log('Compte fictif créé. Identifiants privés dans '+file);
}finally{raw.close();}
