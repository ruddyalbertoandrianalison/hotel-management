import { one,type HotelStore,type SqlValue } from '../../../../../packages/database/sql.ts';
import { addDays,hotelToday } from '../../../../../packages/shared/dates.ts';
import type { Reservation,ReservationInput,PageInput,Page,Planning,Night } from '../../../../../packages/shared/hotel.ts';
import { HotelError,constraint,sameFields,stamp } from '../hotel/common.ts';
import { listRooms } from '../rooms/repository.ts';
const cols='b.id,b.number,b.customer_id,b.room_id,r.code AS room_code,r.category,c.first_name,c.last_name,c.phone,b.arrival,b.departure,b.party_size,b.nightly_rate,b.notes,b.status';
const joined='hotel_reservation b JOIN hotel_room r ON r.id=b.room_id JOIN hotel_customer c ON c.id=b.customer_id';
export function getReservation(db:HotelStore,id:string){return one<Reservation>(db,`SELECT ${cols} FROM ${joined} WHERE b.id=?`,[id]);}
export async function listReservations(db:HotelStore,p:PageInput,customerId?:string):Promise<Page<Reservation>>{
  let where="(?='' OR instr(lower(c.last_name||' '||c.first_name||' '||c.phone||' '||r.code),lower(?))>0 OR instr(lower(c.first_name||' '||c.last_name),lower(?))>0)";
  const args:SqlValue[]=[p.q,p.q,p.q];
  if(customerId){where+=' AND b.customer_id=?';args.push(customerId);}
  const items=await db.all<Reservation>(`SELECT ${cols} FROM ${joined} WHERE ${where} ORDER BY b.arrival DESC,b.number DESC LIMIT ? OFFSET ?`,[...args,p.limit,(p.page-1)*p.limit]);
  const count=await one<{n:number}>(db,`SELECT count(*) AS n FROM ${joined} WHERE ${where}`,args);
  return {items,total:count?.n??0,page:p.page,limit:p.limit};
}
const keys:(keyof ReservationInput)[]=['id','customer_id','room_id','arrival','departure','party_size','nightly_rate','notes'];
export async function createReservation(db:HotelStore,v:ReservationInput,actor:string){
  const replay=async()=>{const row=await getReservation(db,v.id);if(row){if(!sameFields<Reservation>(row,v,keys))throw new HotelError(409,'REQUEST_REUSED');return row;}};
  const existing=await replay();if(existing)return existing;
  if(v.arrival<hotelToday())throw new HotelError(422,'PAST_ARRIVAL');
  // Les déclencheurs SQL insèrent toutes les nuits, vérifient la disponibilité et le tarif,
  // et écrivent l'audit. Tout échec annule l'INSERT entier, y compris sur D1.
  try{await db.run('INSERT INTO hotel_reservation(id,customer_id,room_id,arrival,departure,party_size,nightly_rate,notes,actor_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)',[v.id,v.customer_id,v.room_id,v.arrival,v.departure,v.party_size,v.nightly_rate,v.notes,actor,stamp()]);}
  catch(e){const row=await replay();if(row)return row;if(constraint(e))throw new HotelError(409,'RESERVATION_CONFLICT');throw e;}
  return (await getReservation(db,v.id))!;
}
export async function cancelReservation(db:HotelStore,id:string,actor:string){
  const row=await getReservation(db,id);if(!row)throw new HotelError(404,'NOT_FOUND');
  if(row.status==='cancelled')return row;
  await db.run("UPDATE hotel_reservation SET status='cancelled',actor_id=?,updated_at=? WHERE id=? AND status='active' AND arrival>=?",[actor,stamp(),id,hotelToday()]);
  const after=await getReservation(db,id);if(after?.status!=='cancelled')throw new HotelError(409,'CANCELLATION_NOT_ALLOWED');
  return after;
}
export async function getPlanning(db:HotelStore,start:string,page:number):Promise<Planning>{
  const rooms=await listRooms(db,{q:'',page,limit:20});const end=addDays(start,7);
  const ids=rooms.items.map(r=>r.id);
  const nights=ids.length?await db.all<Night>(`SELECT n.room_id,n.night,n.reservation_id,b.number,c.first_name,c.last_name FROM hotel_night n JOIN hotel_reservation b ON b.id=n.reservation_id JOIN hotel_customer c ON c.id=b.customer_id WHERE n.night>=? AND n.night<? AND n.room_id IN (${ids.map(()=>'?').join(',')}) ORDER BY n.night,n.room_id`,[start,end,...ids]):[];
  return {rooms:rooms.items,nights,start,end,total:rooms.total};
}
