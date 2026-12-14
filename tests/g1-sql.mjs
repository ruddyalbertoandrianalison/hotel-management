import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { localHotelStore } from '../packages/database/hotel-local.ts';
import { createRoom,updateRoom,listRooms } from '../apps/api/src/modules/rooms/repository.ts';
import { createCustomer,listCustomers } from '../apps/api/src/modules/customers/repository.ts';
import { createReservation,cancelReservation,getPlanning,listReservations } from '../apps/api/src/modules/reservations/repository.ts';
import { hotelToday,addDays,daysBetween } from '../packages/shared/dates.ts';
const reference=process.env.G1_SQL_REFERENCE==='1';
const Database=reference?(await import('node:sqlite')).DatabaseSync:(await import('better-sqlite3')).default;
const sql=['0001_auth.sql','0002_g1.sql'].map(n=>readFileSync(new URL('../migrations/'+n,import.meta.url),'utf8')).join('\n');
const today=hotelToday(),first=addDays(today,2),last=addDays(first,3);
const baseRoom={code:'F01',category:'Fictive',floor:1,nightly_rate:100000,operational_status:'ready'};
const baseCustomer={first_name:'Test',last_name:'Fictif',phone:'000',address:'',notes:''};
function fixture(file=':memory:'){
  const raw=new Database(file);raw.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=10000;'+sql);
  raw.prepare('INSERT INTO user(id,name,email,createdAt,updatedAt,role) VALUES(?,?,?,?,?,?)').run('U','Fictif','test@example.invalid',1,1,'administrateur');
  const db=reference?{async all(q,p=[]){return raw.prepare(q).all(...p);},async run(q,p=[]){return Number(raw.prepare(q).run(...p).changes);},async batch(statements){raw.exec('BEGIN IMMEDIATE');try{for(const s of statements)raw.prepare(s.sql).run(...(s.params??[]));raw.exec('COMMIT');}catch(e){raw.exec('ROLLBACK');throw e;}}}:localHotelStore(raw);
  return {raw,db};
}
async function seed(db){await createRoom(db,'R',baseRoom,'U');await createCustomer(db,'C',baseCustomer,'U');}
function booking(id='B',arrival=first,departure=last){return {id,customer_id:'C',room_id:'R',arrival,departure,party_size:1,nightly_rate:100000,notes:''};}
const count=(raw,table)=>Number(raw.prepare(`SELECT count(*) n FROM ${table}`).get().n);
const conflict=code=>e=>e.status===409&&e.code===code;
async function withFixture(fn){const {raw,db}=fixture();try{await fn(raw,db);}finally{raw.close();}}
console.log('Moteur SQL : '+(reference?'node:sqlite (référence indépendante)':'better-sqlite3 (pilote du projet)'));
test('Dates locales, changement de jour UTC+3, intervalle [arrivée, départ)',()=>{assert.equal(hotelToday(new Date('2026-12-14T21:00:00Z')),'2026-12-15');assert.equal(addDays('2028-02-28',1),'2028-02-29');assert.equal(daysBetween('2028-02-28','2028-03-01'),2);});
test('Chambres configurables, idempotence, unicité du code et révision',()=>withFixture(async(raw,db)=>{
  const r=await createRoom(db,'R',baseRoom,'U');assert.equal(r.nightly_rate,100000);assert.equal((await createRoom(db,'R',baseRoom,'U')).id,'R');assert.equal(count(raw,'hotel_audit'),1);
  await assert.rejects(()=>createRoom(db,'R',{...baseRoom,nightly_rate:200000},'U'),conflict('REQUEST_REUSED'));
  await assert.rejects(()=>createRoom(db,'R2',baseRoom,'U'),conflict('ROOM_CONFLICT'));
  const changed=await updateRoom(db,'R',{...baseRoom,nightly_rate:150000},1,'U');assert.equal(changed.revision,2);
  await assert.rejects(()=>updateRoom(db,'R',baseRoom,1,'U'),conflict('STALE_RECORD'));
  assert.equal((await listRooms(db,{q:'f01',page:1,limit:20})).total,1);assert.equal(count(raw,'hotel_audit'),2);
}));
test('Fiche client numérotée, recherche, pagination, demande rejouée',()=>withFixture(async(raw,db)=>{
  const a=await createCustomer(db,'C1',baseCustomer,'U'),b=await createCustomer(db,'C2',{...baseCustomer,first_name:'Autre'},'U');assert.equal(a.number,1);assert.equal(b.number,2);
  assert.equal((await createCustomer(db,'C1',baseCustomer,'U')).number,1);assert.equal(count(raw,'hotel_audit'),2);
  const list=await listCustomers(db,{q:'000',page:2,limit:1});assert.equal(list.total,2);assert.equal(list.items.length,1);
}));
test('Création des nuits et de l’audit atomique, idempotence et conflit sans résidu',()=>withFixture(async(raw,db)=>{
  await seed(db);const a=await createReservation(db,booking(),'U');assert.equal(count(raw,'hotel_night'),3);assert.equal(a.nightly_rate,100000);assert.equal((await createReservation(db,booking(),'U')).number,a.number);
  await assert.rejects(()=>createReservation(db,booking('B2',addDays(first,1),addDays(last,1)),'U'),conflict('RESERVATION_CONFLICT'));
  assert.equal(count(raw,'hotel_reservation'),1);assert.equal(count(raw,'hotel_night'),3);assert.equal(count(raw,'hotel_audit'),3);
  const next=await createReservation(db,booking('B3',last,addDays(last,1)),'U');assert.equal(next.arrival,last);assert.equal(count(raw,'hotel_night'),4);
  assert.equal((await listReservations(db,{q:'F01',page:1,limit:20},'C')).total,2);
}));
test('Tarif figé, changement concurrent du tarif, maintenance',()=>withFixture(async(raw,db)=>{
  await seed(db);await createReservation(db,booking(),'U');await updateRoom(db,'R',{...baseRoom,nightly_rate:150000},1,'U');
  assert.equal((await createReservation(db,booking(),'U')).nightly_rate,100000);
  await assert.rejects(()=>createReservation(db,booking('B2',last,addDays(last,1)),'U'),conflict('RESERVATION_CONFLICT'));
  await updateRoom(db,'R',{...baseRoom,nightly_rate:150000,operational_status:'maintenance'},2,'U');
  await assert.rejects(()=>createReservation(db,{...booking('B3',last,addDays(last,1)),nightly_rate:150000},'U'),conflict('RESERVATION_CONFLICT'));assert.equal(count(raw,'hotel_reservation'),1);
}));
test('Annulation sans effacement, libération des nuits, réessai sans doublon',()=>withFixture(async(raw,db)=>{
  await seed(db);await createReservation(db,booking(),'U');await cancelReservation(db,'B','U');assert.equal(count(raw,'hotel_night'),0);assert.equal(count(raw,'hotel_reservation'),1);const audits=count(raw,'hotel_audit');await cancelReservation(db,'B','U');assert.equal(count(raw,'hotel_audit'),audits);await createReservation(db,booking('B2'),'U');assert.equal(count(raw,'hotel_night'),3);
  assert.throws(()=>raw.exec("DELETE FROM hotel_reservation WHERE id='B'"),/RESERVATION_IMMUTABLE/);assert.throws(()=>raw.exec("UPDATE hotel_reservation SET arrival='2029-01-01' WHERE id='B2'"),/RESERVATION_IMMUTABLE/);
}));
test('Dates invalides, tarif entier, FK et rollback direct',()=>withFixture(async(raw,db)=>{
  await seed(db);const q=raw.prepare('INSERT INTO hotel_reservation(id,customer_id,room_id,arrival,departure,party_size,nightly_rate,actor_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?)');
  assert.throws(()=>q.run('X','C','R','2027-02-30','2027-03-03',1,100000,'U','now'));
  assert.throws(()=>q.run('X','C','R',first,last,1,1.5,'U','now'));
  assert.throws(()=>q.run('X','missing','R',first,last,1,100000,'U','now'));assert.equal(count(raw,'hotel_reservation'),0);assert.equal(count(raw,'hotel_night'),0);
  await assert.rejects(()=>createReservation(db,booking('OLD',addDays(today,-1),today),'U'),e=>e.status===422&&e.code==='PAST_ARRIVAL');
}));
test('Planning paginé, nuits réservées et libération après annulation',()=>withFixture(async(raw,db)=>{
  await seed(db);await createReservation(db,booking(),'U');for(let i=0;i<20;i++)await createRoom(db,'R'+i,{...baseRoom,code:'X'+i},'U');const p=await getPlanning(db,first,1);assert.equal(p.total,21);assert.equal(p.rooms.length,20);assert.equal(p.nights.length,3);assert.equal(p.end,addDays(first,7));assert.equal((await getPlanning(db,first,2)).rooms.length,1);await cancelReservation(db,'B','U');assert.equal((await getPlanning(db,first,1)).nights.length,0);assert.equal(count(raw,'hotel_night'),0);
}));
test('Concurrence réelle: deux connexions SQLite tentent la même chambre et nuit',{timeout:30000},async()=>{
  const dir=mkdtempSync(join(tmpdir(),'hotel-g1-concurrency-')),file=join(dir,'fixture.sqlite');const {raw,db}=fixture(file);const workers=[];
  try{await seed(db);raw.exec('PRAGMA journal_mode=WAL');const gate=new SharedArrayBuffer(4);let ready=0;
    const replies=['B1','B2'].map(id=>new Promise((resolve,reject)=>{
      const worker=new Worker(new URL('./helpers/g1-concurrency-worker.mjs',import.meta.url),{workerData:{id,file,reference,gate,arrival:first,departure:last}});workers.push(worker);let result;
      worker.on('message',m=>{if(m.ready){if(++ready===2){Atomics.store(new Int32Array(gate),0,1);Atomics.notify(new Int32Array(gate),0,2);}}else if(m.fatal)reject(Error(m.fatal));else result=m;});
      worker.on('error',reject);worker.on('exit',code=>{if(code||!result)reject(Error('Worker sans résultat '+code));else resolve(result);});
    }));
    const results=await Promise.all(replies);assert.equal(results.filter(r=>r.success).length,1);assert.match(results.find(r=>!r.success).error,/UNIQUE constraint failed/i);assert.equal(count(raw,'hotel_reservation'),1);assert.equal(count(raw,'hotel_night'),3);assert.equal(count(raw,'hotel_audit'),3);
  }finally{await Promise.all(workers.map(w=>w.terminate()));raw.close();rmSync(dir,{recursive:true,force:true});}
});
