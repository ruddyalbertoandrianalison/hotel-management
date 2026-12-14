import { Hono } from 'hono';
import { z } from 'zod';
import type { HotelStore } from '../../../../../packages/database/sql.ts';
import { roomInput,customerInput,reservationInput,pageInput,idSchema,daySchema,hotelToday } from '../../../../../packages/shared/hotel.ts';
import type { HotelAuth } from '../auth/service.ts';
import { HotelError,parse,body } from './common.ts';
import { createRoom,getRoom,listRooms,updateRoom } from '../rooms/repository.ts';
import { createCustomer,getCustomer,listCustomers,updateCustomer } from '../customers/repository.ts';
import { createReservation,getReservation,listReservations,cancelReservation,getPlanning } from '../reservations/repository.ts';
export type HotelModuleOptions={store:HotelStore;origin:string};
export function hotelRoutes(auth:HotelAuth,{store,origin}:HotelModuleOptions){
  const api=new Hono<{Variables:{actor:string}}>();
  api.use('*',async(c,next)=>{
    const session=await auth.api.getSession({headers:c.req.raw.headers});
    if(!session)return c.json({error:'AUTH_REQUIRED'},401);
    // G1.1 local uniquement. Les autres droits restent fermés jusqu'à validation de la matrice métier.
    if(session.user.role!=='administrateur')return c.json({error:'FORBIDDEN'},403);
    if(!['GET','HEAD'].includes(c.req.method)&&c.req.header('origin')!==origin)return c.json({error:'ORIGIN_FORBIDDEN'},403);
    c.set('actor',session.user.id);
    try{await next();}catch(e){if(e instanceof HotelError)return c.json({error:e.code},e.status);throw e;}
  });
  api.onError((err,c)=>err instanceof HotelError?c.json({error:err.code},err.status):c.json({error:'INTERNAL_ERROR'},500));
  api.get('/rooms',async c=>c.json(await listRooms(store,parse(pageInput,c.req.query()))));
  api.get('/rooms/:id',async c=>{const result=await getRoom(store,parse(idSchema,c.req.param('id')));return result?c.json(result):c.json({error:'NOT_FOUND'},404);});
  api.post('/rooms',async c=>{const v=parse(roomInput.extend({id:idSchema}),await body(c.req.raw));return c.json(await createRoom(store,v.id,v,c.get('actor')),201);});
  api.put('/rooms/:id',async c=>{const v=parse(roomInput.extend({revision:z.number().int().positive()}),await body(c.req.raw));return c.json(await updateRoom(store,parse(idSchema,c.req.param('id')),v,v.revision,c.get('actor')));});
  api.get('/customers',async c=>c.json(await listCustomers(store,parse(pageInput,c.req.query()))));
  api.get('/customers/:id',async c=>{const result=await getCustomer(store,parse(idSchema,c.req.param('id')));return result?c.json(result):c.json({error:'NOT_FOUND'},404);});
  api.post('/customers',async c=>{const v=parse(customerInput.extend({id:idSchema}),await body(c.req.raw));return c.json(await createCustomer(store,v.id,v,c.get('actor')),201);});
  api.put('/customers/:id',async c=>{const v=parse(customerInput.extend({revision:z.number().int().positive()}),await body(c.req.raw));return c.json(await updateCustomer(store,parse(idSchema,c.req.param('id')),v,v.revision,c.get('actor')));});
  api.get('/reservations',async c=>{const p=parse(pageInput.extend({customer_id:idSchema.optional()}),c.req.query());return c.json(await listReservations(store,p,p.customer_id));});
  api.get('/reservations/:id',async c=>{const result=await getReservation(store,parse(idSchema,c.req.param('id')));return result?c.json(result):c.json({error:'NOT_FOUND'},404);});
  api.post('/reservations',async c=>c.json(await createReservation(store,parse(reservationInput,await body(c.req.raw)),c.get('actor')),201));
  api.post('/reservations/:id/cancel',async c=>c.json(await cancelReservation(store,parse(idSchema,c.req.param('id')),c.get('actor'))));
  api.get('/planning',async c=>{const v=parse(z.object({start:daySchema.default(hotelToday()),page:z.coerce.number().int().min(1).max(100000).default(1)}),c.req.query());return c.json(await getPlanning(store,v.start,v.page));});
  return api;
}
