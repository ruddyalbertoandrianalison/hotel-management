/** Uniquement pour la base locale fictive initialisée à G0, sur demande explicite. */
import Database from 'better-sqlite3';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { openLocal } from '../packages/database/local.ts';
import { addDays,hotelToday } from '../packages/shared/dates.ts';
const file='.local/hotel-demo.sqlite';
if(!existsSync(file))throw Error('Base locale G0 absente. Aucun compte ou fichier ne sera créé automatiquement.');
const before=new Database(file,{readonly:true,fileMustExist:true});
try{
  const backup='.local/g1-before-'+Date.now()+'.sqlite';
  await before.backup(backup);
  console.log('[OK] Sauvegarde SQLite cohérente : '+backup);
}finally{before.close();}
const {raw}=openLocal(file);
try{
  const actor=raw.prepare("SELECT id FROM user WHERE role='administrateur' AND email='admin@example.invalid'").get() as {id:string}|undefined;
  if(!actor)throw Error('Compte administrateur fictif G0 introuvable. Aucun jeu de données chargé.');
  const counts=raw.prepare('SELECT (SELECT count(*) FROM hotel_room)+(SELECT count(*) FROM hotel_customer)+(SELECT count(*) FROM hotel_reservation) AS n').get() as {n:number};
  if(counts.n!==0){console.log('[INFO] Données locales déjà présentes : aucune insertion fictive et aucune suppression.');}
  else{
    const time=new Date().toISOString(),day=hotelToday();
    raw.transaction(()=>{
      const current=raw.prepare('SELECT (SELECT count(*) FROM hotel_room)+(SELECT count(*) FROM hotel_customer)+(SELECT count(*) FROM hotel_reservation) AS n').get() as {n:number};
      if(current.n!==0)throw Error('Des données ont été ajoutées entre-temps : insertion fictive annulée.');
      const roomIds=Array.from({length:20},()=>randomUUID());
      const customerIds=Array.from({length:3},()=>randomUUID());
      const addRoom=raw.prepare('INSERT INTO hotel_room(id,code,category,floor,nightly_rate,operational_status,actor_id,updated_at) VALUES(?,?,?,?,?,?,?,?)');
      roomIds.forEach((id,i)=>addRoom.run(id,'F-'+String(i+1).padStart(2,'0'),'Catégorie fictive '+(i%2?'B':'A'),Math.floor(i/7)+1,i%2?80000:100000,i===19?'maintenance':i===18?'cleaning':'ready',actor.id,time));
      const addCustomer=raw.prepare('INSERT INTO hotel_customer(id,first_name,last_name,notes,actor_id,updated_at) VALUES(?,?,?,?,?,?)');
      customerIds.forEach((id,i)=>addCustomer.run(id,'Client '+String(i+1),'Fictif','Donnée synthétique — aucune personne réelle.',actor.id,time));
      const book=raw.prepare('INSERT INTO hotel_reservation(id,customer_id,room_id,arrival,departure,party_size,nightly_rate,notes,actor_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)');
      for(let i=0;i<3;i++)book.run(randomUUID(),customerIds[i],roomIds[i],addDays(day,i),addDays(day,i+3),2,i%2?80000:100000,'Réservation fictive',actor.id,time);
    }).immediate();
    console.log('[OK] 20 chambres, 3 clients et 3 séjours fictifs. Aucun tarif réel chargé.');
  }
}finally{raw.close();}
