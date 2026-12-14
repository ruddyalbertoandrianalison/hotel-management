import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { readFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { schema } from './schema.ts';
export function openLocal(filename: string) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), {recursive:true});
  const raw = new Database(filename);
  try {
    raw.pragma('foreign_keys = ON');
    raw.pragma('busy_timeout = 5000');
    if (filename !== ':memory:') raw.pragma('journal_mode = WAL');
    raw.exec('CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY NOT NULL)');
    const dir=new URL('../../migrations/',import.meta.url);
    for(const name of readdirSync(dir).filter(n=>/^\d{4}_[a-z0-9_]+\.sql$/.test(n)).sort()){
      raw.transaction(()=>{
        if(!raw.prepare('SELECT name FROM _local_migrations WHERE name=?').get(name)){
          raw.exec(readFileSync(new URL(name,dir),'utf8'));
          raw.prepare('INSERT INTO _local_migrations(name) VALUES (?)').run(name);
        }
      }).immediate();
    }
  } catch(error) {raw.close();throw error;}
  return {raw, db:drizzle(raw,{schema})};
}
