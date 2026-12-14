import test from 'node:test';
import assert from 'node:assert/strict';
import { createGuardedWorker } from './g0-remote-gate.mjs';
const baseURL='https://hotel-management.example.invalid';
const key='a'.repeat(96);
function fixture(){
  const calls=[];
  const worker=createGuardedWorker({fetch:async(req,env)=>{calls.push(['api',req,env]);return Response.json({status:'ok'});}});
  const env={G0_GATE_SECRET:key,G0_ENABLE:'remote-validation',BASE_URL:baseURL,ASSETS:{fetch:async req=>{calls.push(['assets',req]);return new Response('<html>ok</html>',{headers:{'Content-Type':'text/html','Cache-Control':'public'}});}}};
  return {worker,env,calls};
}
function request(path='/',auth,origin=baseURL,method='GET',body){return new Request(origin+path,{method,headers:auth?{Authorization:auth}:{},body});}
for(const [label,auth] of [['missing',undefined],['incorrect','Bearer '+'b'.repeat(96)],['oversized','Bearer '+key+'x'],['unicode','Bearer '+'é'.repeat(96)]]){
  test('Gate denies '+label+' for all routes',async()=>{const{worker,env,calls}=fixture();for(const path of ['/','/api/v1/health','/assets/test.js']){const r=await worker.fetch(request(path,auth),env);assert.equal(r.status,404);assert.equal(r.headers.get('cache-control'),'no-store');}assert.equal(calls.length,0);});
}
test('Gate fails closed without secret or validation mode',async()=>{const{worker,env,calls}=fixture();for(const patch of [{G0_GATE_SECRET:undefined},{G0_ENABLE:'local-validation'},{G0_ENABLE:undefined},{BASE_URL:undefined}])assert.equal((await worker.fetch(request('/api/v1/health','Bearer '+key),{...env,...patch})).status,404);assert.equal(calls.length,0);});
test('Gate refuses unexpected host',async()=>{const{worker,env,calls}=fixture();assert.equal((await worker.fetch(request('/','Bearer '+key,'https://other.example.invalid'),env)).status,404);assert.equal(calls.length,0);});
test('Authorized request calls existing API and removes gate header',async()=>{const{worker,env,calls}=fixture();const r=await worker.fetch(request('/api/auth/sign-in/email','Bearer '+key,baseURL,'POST','{"example":1}'),env);assert.equal(r.status,200);assert.equal(calls[0][0],'api');assert.equal(calls[0][1].headers.has('authorization'),false);assert.equal(await calls[0][1].text(),'{"example":1}');assert.equal(calls[0][2].G0_ENABLE,'local-validation');assert.equal(env.G0_ENABLE,'remote-validation');});
test('Authorized asset served without public cache',async()=>{const{worker,env,calls}=fixture();const r=await worker.fetch(request('/','Bearer '+key),env);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.equal(calls[0][0],'assets');assert.equal(calls[0][1].headers.has('authorization'),false);});
test('Gate denies unsupported asset methods',async()=>{const{worker,env,calls}=fixture();assert.equal((await worker.fetch(request('/','Bearer '+key,baseURL,'POST','x'),env)).status,404);assert.equal(calls.length,0);});
