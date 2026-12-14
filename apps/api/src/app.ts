import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { roleSchema } from '../../../packages/shared/contracts.ts';
import type { HotelAuth } from './modules/auth/service.ts';
import { HotelError } from './modules/hotel/common.ts';
import { hotelRoutes,type HotelModuleOptions } from './modules/hotel/routes.ts';
export function createApp(auth:HotelAuth, ping:()=>Promise<boolean>,hotel?:HotelModuleOptions) {
  const app = new Hono();
  app.use('/api/*',secureHeaders());
  app.use('/api/*',async(c,next)=>{ await next(); c.header('Cache-Control','no-store'); });
  app.on(['GET','POST'],'/api/auth/*',c=>auth.handler(c.req.raw));
  app.get('/api/v1/health',async c=>{
    if(!await ping()) return c.json({status:'unavailable'},503);
    return c.json({status:'ok',stage:'G0',database:'ok'});
  });
  app.get('/api/v1/session',async c=>{
    const result=await auth.api.getSession({headers:c.req.raw.headers});
    if(!result) return c.json({error:'AUTH_REQUIRED'},401);
    const role=roleSchema.safeParse(result.user.role);
    if(!role.success) return c.json({error:'FORBIDDEN'},403);
    return c.json({name:result.user.name,role:role.data,...(hotel?{hotelEnabled:true}:{})});
  });
  app.get('/api/v1/admin-probe',async c=>{
    const result=await auth.api.getSession({headers:c.req.raw.headers});
    if(!result) return c.json({error:'AUTH_REQUIRED'},401);
    if(result.user.role!=='administrateur') return c.json({error:'FORBIDDEN'},403);
    return c.json({status:'ok'});
  });
  if(hotel)app.route('/api/v1/hotel',hotelRoutes(auth,hotel));
  app.all('/api/*',c=>c.json({error:'NOT_FOUND'},404));
  app.onError((err,c)=>err instanceof HotelError?c.json({error:err.code},err.status):c.json({error:'INTERNAL_ERROR'},500));
  return app;
}
