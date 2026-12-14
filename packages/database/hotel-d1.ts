import type { drizzle } from 'drizzle-orm/d1';
import type { HotelStore,SqlValue } from './sql.ts';
/** Adaptateur préparé pour la recette G1 D1. Aucun déploiement ni activation distante ici. */
export function d1HotelStore(raw:Parameters<typeof drizzle>[0]):HotelStore {
  return {
    async all<T>(sql:string,params:SqlValue[]=[]){return (await raw.prepare(sql).bind(...params).all<T>()).results;},
    async run(sql,params:SqlValue[]=[]){return (await raw.prepare(sql).bind(...params).run()).meta.changes??0;},
    async batch(statements){if(statements.length)await raw.batch(statements.map(s=>raw.prepare(s.sql).bind(...(s.params??[]))));},
  };
}
