import { z } from 'zod';
import { daysBetween,hotelToday } from './dates.ts';
export { daysBetween,addDays,hotelToday } from './dates.ts';
export const roomStates=['ready','cleaning','maintenance'] as const;
export type RoomState=typeof roomStates[number];
export type Room={id:string;code:string;category:string;floor:number;nightly_rate:number;operational_status:RoomState;revision:number};
export type Customer={id:string;number:number;first_name:string;last_name:string;phone:string;address:string;notes:string;revision:number};
export type Reservation={id:string;number:number;customer_id:string;room_id:string;room_code:string;category:string;first_name:string;last_name:string;phone:string;arrival:string;departure:string;party_size:number;nightly_rate:number;notes:string;status:'active'|'cancelled'};
export type Page<T>={items:T[];total:number;page:number;limit:number};
export type Night={room_id:string;night:string;reservation_id:string;number:number;first_name:string;last_name:string};
export type Planning={rooms:Room[];nights:Night[];start:string;end:string;total:number};
const str=(max:number)=>z.string().trim().max(max);
export const idSchema=z.string().uuid();
export const roomInput=z.object({code:str(24).min(1).transform(s=>s.toUpperCase()),category:str(80).min(1),floor:z.number().int().min(0).max(99),nightly_rate:z.number().int().min(1).max(1000000000),operational_status:z.enum(roomStates)});
export const customerInput=z.object({first_name:str(100).min(1),last_name:str(100).min(1),phone:str(40),address:str(500),notes:str(2000)});
export const daySchema=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{const d=new Date(s+'T00:00:00Z');return s>='1900-01-01'&&s<='9998-12-31'&&Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;},'Date invalide');
export const reservationInput=z.object({id:idSchema,customer_id:idSchema,room_id:idSchema,arrival:daySchema,departure:daySchema,party_size:z.number().int().min(1).max(100),nightly_rate:z.number().int().min(1).max(1000000000),notes:str(2000)}).refine(x=>daysBetween(x.arrival,x.departure)>=1&&daysBetween(x.arrival,x.departure)<=366,{message:'Séjour de 1 à 366 nuitées',path:['departure']});
export type RoomInput=z.infer<typeof roomInput>;
export type CustomerInput=z.infer<typeof customerInput>;
export type ReservationInput=z.infer<typeof reservationInput>;
export const pageInput=z.object({page:z.coerce.number().int().min(1).max(100000).default(1),limit:z.coerce.number().int().min(1).max(50).default(20),q:str(100).default('')});
export type PageInput=z.infer<typeof pageInput>;
export function reservationLabel(r:Reservation,today=hotelToday()){
  if(r.status==='cancelled')return 'Annulée';
  if(r.arrival>today)return 'À venir';
  if(r.departure<=today)return 'Terminée (dates)';
  return 'En cours (dates)';
}
