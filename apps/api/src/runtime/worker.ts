import { drizzle } from 'drizzle-orm/d1';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { schema } from '../../../../packages/database/schema.ts';
import { createAuth } from '../modules/auth/service.ts';
import { createApp } from '../app.ts';
type Env={DB:Parameters<typeof drizzle>[0]; BETTER_AUTH_SECRET:string; BASE_URL:string; G0_ENABLE?:string};
export default {
  async fetch(request:Request,env:Env):Promise<Response>{
    // Fail closed: no public backend before explicit G0 review.
    if(env.G0_ENABLE!=='local-validation') return new Response('G0 non valide',{status:503});
    if(!env.BASE_URL || !env.BETTER_AUTH_SECRET) return new Response('Configuration manquante',{status:503});
    const db=drizzle(env.DB,{schema});
    const auth=createAuth(drizzleAdapter(db,{provider:'sqlite',schema}),{baseURL:env.BASE_URL,secret:env.BETTER_AUTH_SECRET});
    const app=createApp(auth,async()=>Boolean(await env.DB.prepare('SELECT 1').first()));
    return app.fetch(request);
  }
};
