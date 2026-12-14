/** Contrat SQL asynchrone commun. Les modules métier ne connaissent aucun pilote. */
export type SqlValue = string | number | null;
export type SqlStatement = {sql:string; params?:SqlValue[]};
export interface HotelStore {
  all<T>(sql:string,params?:SqlValue[]):Promise<T[]>;
  run(sql:string,params?:SqlValue[]):Promise<number>;
  batch(statements:SqlStatement[]):Promise<void>;
}
export async function one<T>(store:HotelStore,sql:string,params:SqlValue[]=[]):Promise<T|undefined>{
  return (await store.all<T>(sql,params))[0];
}
