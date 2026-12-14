import { parentPort,workerData } from 'node:worker_threads';
const Database=workerData.reference?(await import('node:sqlite')).DatabaseSync:(await import('better-sqlite3')).default;
let raw;
try{
  raw=new Database(workerData.file);
  raw.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=10000;');
  parentPort.postMessage({ready:true});
  const gate=new Int32Array(workerData.gate);Atomics.wait(gate,0,0,15000);
  if(Atomics.load(gate,0)!==1)throw Error('Barriere non activee');
  const {id,arrival,departure}=workerData;
  try{raw.prepare('INSERT INTO hotel_reservation(id,customer_id,room_id,arrival,departure,party_size,nightly_rate,actor_id,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(id,'C','R',arrival,departure,1,100000,'U','2026-12-14T00:00:00Z');parentPort.postMessage({success:true});}
  catch(e){parentPort.postMessage({success:false,error:String(e.message??e)});}
}catch(e){parentPort.postMessage({fatal:String(e.message??e)});}finally{raw?.close();}
