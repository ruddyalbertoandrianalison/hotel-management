import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
export function localSecret(){
  mkdirSync('.local',{recursive:true});
  const path='.local/auth-secret';
  if(!existsSync(path)) writeFileSync(path,randomBytes(48).toString('hex'),{flag:'wx',mode:0o600});
  return readFileSync(path,'utf8').trim();
}
