import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { openLocal } from '../../../../packages/database/local.ts';
import { schema } from '../../../../packages/database/schema.ts';
import { createAuth } from '../modules/auth/service.ts';
import { createApp } from '../app.ts';
import { localSecret } from './local-config.ts';
import { localHotelStore } from '../../../../packages/database/hotel-local.ts';
const port=8787;
const baseURL=process.env.HOTEL_DEV==='1'?'http://127.0.0.1:5173':`http://127.0.0.1:${port}`;
const {raw,db}=openLocal('.local/hotel-demo.sqlite');
const auth=createAuth(drizzleAdapter(db,{provider:'sqlite',schema}),{secret:localSecret(),baseURL});
const app=createApp(auth,async()=>Boolean(raw.prepare('SELECT 1 AS ok').get()),{store:localHotelStore(raw),origin:baseURL});
app.use('*',serveStatic({root:'./dist/web'}));
app.get('*',serveStatic({path:'./dist/web/index.html'}));
const server=serve({fetch:app.fetch,hostname:'127.0.0.1',port},()=>console.log(`G1.1 local : ${baseURL}`));
function stop(){server.close(()=>{raw.close();process.exit(0);});}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
