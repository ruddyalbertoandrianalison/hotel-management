import { describe,it,expect } from 'vitest';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { openLocal } from '../packages/database/local.ts';
import { localHotelStore } from '../packages/database/hotel-local.ts';
import { schema } from '../packages/database/schema.ts';
import { createAuth } from '../apps/api/src/modules/auth/service.ts';
import { createApp } from '../apps/api/src/app.ts';
import { addDays,hotelToday } from '../packages/shared/dates.ts';
const origin='http://127.0.0.1:8787';
const secret='g1-local-fixture-secret-not-for-production-87654321';
const password='G1-Fictif-Integration-7654321';
describe('G1.1 — parcours HTTP local',()=>{
  it('RBAC, origine, validation, chambre, client, réservation atomique, planning, annulation',async()=>{
    const {raw,db}=openLocal(':memory:');
    try{
      const adapter=drizzleAdapter(db,{provider:'sqlite',schema});
      const setup=createAuth(adapter,{secret,baseURL:origin,provisioning:true});
      const a=await setup.api.signUpEmail({body:{name:'Administrateur fictif',email:'g1-admin@example.invalid',password}});
      raw.prepare('UPDATE user SET role=? WHERE id=?').run('administrateur',a.user.id);
      await setup.api.signUpEmail({body:{name:'Réception fictive',email:'g1-reception@example.invalid',password}});
      const auth=createAuth(adapter,{secret,baseURL:origin});
      const app=createApp(auth,async()=>true,{store:localHotelStore(raw),origin});
      async function login(email:string){const r=await app.request(origin+'/api/auth/sign-in/email',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({email,password})});expect(r.status).toBe(200);const cookie=r.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ');expect(cookie.length).toBeGreaterThan(0);return cookie;}
      const admin=await login('g1-admin@example.invalid'),reception=await login('g1-reception@example.invalid');
      const request=(path:string,cookie='',method='GET',data?:unknown,site=origin)=>app.request(origin+'/api/v1/hotel'+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),Origin:site,...(data!==undefined?{'Content-Type':'application/json'}:{})},...(data!==undefined?{body:JSON.stringify(data)}:{})});
      expect((await request('/rooms')).status).toBe(401);
      expect((await request('/rooms',reception)).status).toBe(403);
      const room={id:crypto.randomUUID(),code:'TEST-01',category:'Fictive',floor:1,nightly_rate:100000,operational_status:'ready'};
      expect((await request('/rooms',admin,'POST',room,'https://example.invalid')).status).toBe(403);
      expect((await request('/rooms',reception,'POST',room)).status).toBe(403);
      expect((await request('/rooms',admin,'POST',{...room,nightly_rate:-1})).status).toBe(422);
      expect((await request('/rooms',admin,'POST',room)).status).toBe(201);
      expect((await request('/rooms',admin,'POST',room)).status).toBe(201);
      expect((await request('/rooms',admin,'POST',{...room,id:crypto.randomUUID()})).status).toBe(409);
      const customer={id:crypto.randomUUID(),first_name:'Client',last_name:'Fictif',phone:'000',address:'',notes:''};
      const c=await request('/customers',admin,'POST',customer);expect(c.status).toBe(201);expect((await c.json()).number).toBe(1);
      const arrival=addDays(hotelToday(),2),departure=addDays(arrival,3);
      const booking={id:crypto.randomUUID(),customer_id:customer.id,room_id:room.id,arrival,departure,party_size:2,nightly_rate:100000,notes:''};
      expect((await request('/reservations',admin,'POST',{...booking,departure:arrival})).status).toBe(422);
      expect((await request('/reservations',admin,'POST',booking)).status).toBe(201);
      expect((await request('/reservations',admin,'POST',booking)).status).toBe(201);
      const conflict=await request('/reservations',admin,'POST',{...booking,id:crypto.randomUUID()});expect(conflict.status).toBe(409);expect(await conflict.json()).toEqual({error:'RESERVATION_CONFLICT'});
      const history=await request('/reservations?customer_id='+customer.id,admin);expect((await history.json()).total).toBe(1);
      const plan=await request('/planning?start='+arrival,admin);expect((await plan.json()).nights).toHaveLength(3);
      expect((await request('/reservations/'+booking.id+'/cancel',admin,'POST',{})).status).toBe(200);
      expect((await request('/reservations/'+booking.id+'/cancel',admin,'POST',{})).status).toBe(200);
      const detail=await request('/reservations/'+booking.id,admin);expect((await detail.json()).status).toBe('cancelled');
      expect((await (await request('/planning?start='+arrival,admin)).json()).nights).toHaveLength(0);
      expect(raw.prepare('SELECT count(*) n FROM hotel_audit').get()).toEqual({n:4});
      const locked=createApp(auth,async()=>true);expect((await locked.request(origin+'/api/v1/hotel/rooms',{headers:{Cookie:admin}})).status).toBe(404);
    }finally{raw.close();}
  },30000);
});
