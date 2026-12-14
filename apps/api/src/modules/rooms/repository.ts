import { one,type HotelStore } from '../../../../../packages/database/sql.ts';
import type { Room,RoomInput,PageInput,Page } from '../../../../../packages/shared/hotel.ts';
import { HotelError,constraint,sameFields,stamp } from '../hotel/common.ts';
const cols='id,code,category,floor,nightly_rate,operational_status,revision';
export function getRoom(db:HotelStore,id:string){return one<Room>(db,`SELECT ${cols} FROM hotel_room WHERE id=?`,[id]);}
export async function listRooms(db:HotelStore,p:PageInput):Promise<Page<Room>>{
  const where='instr(lower(code||\' \'||category),lower(?))>0 OR ?=\'\'';
  const args=[p.q,p.q];
  const items=await db.all<Room>(`SELECT ${cols} FROM hotel_room WHERE ${where} ORDER BY floor,code,id LIMIT ? OFFSET ?`,[...args,p.limit,(p.page-1)*p.limit]);
  const count=await one<{n:number}>(db,`SELECT count(*) AS n FROM hotel_room WHERE ${where}`,args);
  return {items,total:count?.n??0,page:p.page,limit:p.limit};
}
const keys:(keyof RoomInput)[]=['code','category','floor','nightly_rate','operational_status'];
const values=(v:RoomInput)=>[v.code,v.category,v.floor,v.nightly_rate,v.operational_status];
export async function createRoom(db:HotelStore,id:string,v:RoomInput,actor:string){
  const replay=async()=>{const row=await getRoom(db,id);if(row){if(!sameFields<Room>(row,v,keys))throw new HotelError(409,'REQUEST_REUSED');return row;}};
  const existing=await replay();if(existing)return existing;
  try{await db.run('INSERT INTO hotel_room(id,code,category,floor,nightly_rate,operational_status,actor_id,updated_at) VALUES(?,?,?,?,?,?,?,?)',[id,...values(v),actor,stamp()]);}
  catch(e){const row=await replay();if(row)return row;if(constraint(e))throw new HotelError(409,'ROOM_CONFLICT');throw e;}
  return (await getRoom(db,id))!;
}
export async function updateRoom(db:HotelStore,id:string,v:RoomInput,revision:number,actor:string){
  try{const changed=await db.run('UPDATE hotel_room SET code=?,category=?,floor=?,nightly_rate=?,operational_status=?,actor_id=?,updated_at=?,revision=revision+1 WHERE id=? AND revision=?',[...values(v),actor,stamp(),id,revision]);if(!changed)throw new HotelError(409,'STALE_RECORD');}
  catch(e){if(constraint(e))throw new HotelError(409,'ROOM_CONFLICT');throw e;}
  return (await getRoom(db,id))!;
}
