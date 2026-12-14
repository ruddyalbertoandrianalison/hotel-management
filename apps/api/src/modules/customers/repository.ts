import { one,type HotelStore } from '../../../../../packages/database/sql.ts';
import type { Customer,CustomerInput,PageInput,Page } from '../../../../../packages/shared/hotel.ts';
import { HotelError,constraint,sameFields,stamp } from '../hotel/common.ts';
const cols='id,number,first_name,last_name,phone,address,notes,revision';
export function getCustomer(db:HotelStore,id:string){return one<Customer>(db,`SELECT ${cols} FROM hotel_customer WHERE id=?`,[id]);}
export async function listCustomers(db:HotelStore,p:PageInput):Promise<Page<Customer>>{
  const where="(?='' OR instr(lower(last_name||' '||first_name||' '||phone),lower(?))>0 OR instr(lower(first_name||' '||last_name),lower(?))>0)";
  const args=[p.q,p.q,p.q];
  const items=await db.all<Customer>(`SELECT ${cols} FROM hotel_customer WHERE ${where} ORDER BY last_name,first_name,number LIMIT ? OFFSET ?`,[...args,p.limit,(p.page-1)*p.limit]);
  const count=await one<{n:number}>(db,`SELECT count(*) AS n FROM hotel_customer WHERE ${where}`,args);
  return {items,total:count?.n??0,page:p.page,limit:p.limit};
}
const keys:(keyof CustomerInput)[]=['first_name','last_name','phone','address','notes'];
const values=(v:CustomerInput)=>keys.map(k=>v[k]);
export async function createCustomer(db:HotelStore,id:string,v:CustomerInput,actor:string){
  const replay=async()=>{const row=await getCustomer(db,id);if(row){if(!sameFields<Customer>(row,v,keys))throw new HotelError(409,'REQUEST_REUSED');return row;}};
  const existing=await replay();if(existing)return existing;
  try{await db.run('INSERT INTO hotel_customer(id,first_name,last_name,phone,address,notes,actor_id,updated_at) VALUES(?,?,?,?,?,?,?,?)',[id,...values(v),actor,stamp()]);}
  catch(e){const row=await replay();if(row)return row;if(constraint(e))throw new HotelError(409,'CUSTOMER_CONFLICT');throw e;}
  return (await getCustomer(db,id))!;
}
export async function updateCustomer(db:HotelStore,id:string,v:CustomerInput,revision:number,actor:string){
  const changed=await db.run('UPDATE hotel_customer SET first_name=?,last_name=?,phone=?,address=?,notes=?,actor_id=?,updated_at=?,revision=revision+1 WHERE id=? AND revision=?',[...values(v),actor,stamp(),id,revision]);
  if(!changed)throw new HotelError(409,'STALE_RECORD');
  return (await getCustomer(db,id))!;
}
