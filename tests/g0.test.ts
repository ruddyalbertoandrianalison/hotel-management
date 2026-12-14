import { describe,it,expect } from 'vitest';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { openLocal } from '../packages/database/local.ts';
import { schema } from '../packages/database/schema.ts';
import { createAuth } from '../apps/api/src/modules/auth/service.ts';
import { createApp } from '../apps/api/src/app.ts';
const baseURL='http://127.0.0.1:8787';
const secret='g0-only-test-secret-never-use-for-production-123456789';
describe('Socle HTTP local',()=>{
  it('health + absence de session + inscription publique interdite + login + RBAC + logout',async()=>{
    const {raw,db}=openLocal(':memory:');
    try{
      const adapter=drizzleAdapter(db,{provider:'sqlite',schema});
      const seed=createAuth(adapter,{secret,baseURL,provisioning:true});
      const password='Test-fixture-pass-87654';
      await seed.api.signUpEmail({body:{name:'Réception fictive',email:'reception@example.invalid',password}});
      const auth=createAuth(adapter,{secret,baseURL});
      const app=createApp(auth,async()=>true);
      const request=(path:string,init?:RequestInit)=>app.request(baseURL+path,init);
      expect((await request('/api/v1/health')).status).toBe(200);
      expect((await request('/api/v1/session')).status).toBe(401);
      const post=(body:unknown,cookie?:string):RequestInit=>({method:'POST',headers:{'Content-Type':'application/json',Origin:baseURL,...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});
      expect((await request('/api/auth/sign-up/email',post({name:'Intrus',email:'intrus@example.invalid',password}))).ok).toBe(false);
      const login=await request('/api/auth/sign-in/email',post({email:'reception@example.invalid',password}));
      expect(login.ok).toBe(true);
      const cookies=login.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ');
      expect(cookies.length).toBeGreaterThan(0);
      expect((await request('/api/v1/session',{headers:{Cookie:cookies}})).status).toBe(200);
      expect((await request('/api/v1/admin-probe',{headers:{Cookie:cookies}})).status).toBe(403);
      expect((await request('/api/auth/sign-out',post({},cookies))).ok).toBe(true);
      expect((await request('/api/v1/session',{headers:{Cookie:cookies}})).status).toBe(401);
    }finally{raw.close();}
  },30000);
});
