import type { openLocal } from './local.ts';
import type { HotelStore,SqlValue } from './sql.ts';
export function localHotelStore(raw:ReturnType<typeof openLocal>['raw']):HotelStore {
  return {
    async all<T>(sql:string,params:SqlValue[]=[]){return raw.prepare(sql).all(...params) as T[];},
    async run(sql,params:SqlValue[]=[]){return raw.prepare(sql).run(...params).changes;},
    async batch(statements){raw.transaction(()=>{for(const s of statements)raw.prepare(s.sql).run(...(s.params??[]));}).immediate();},
  };
}
