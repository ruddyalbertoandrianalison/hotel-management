import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { schema } from './schema.ts';
export function openLocal(filename: string) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), {recursive:true});
  const raw = new Database(filename);
  raw.pragma('foreign_keys = ON');
  raw.pragma('busy_timeout = 5000');
  if (filename !== ':memory:') raw.pragma('journal_mode = WAL');
  raw.exec('CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY NOT NULL)');
  const name = '0001_auth.sql';
  raw.transaction(()=>{
    if (!raw.prepare('SELECT name FROM _local_migrations WHERE name=?').get(name)) {
      raw.exec(readFileSync(new URL('../../migrations/0001_auth.sql', import.meta.url),'utf8'));
      raw.prepare('INSERT INTO _local_migrations(name) VALUES (?)').run(name);
    }
  }).immediate();
  return {raw, db:drizzle(raw,{schema})};
}
