// Normal G0 run uses the approved better-sqlite3 driver.
// G0_SQL_REFERENCE=1 is an independent SQL-only check when npm is unavailable.
const Database = process.env.G0_SQL_REFERENCE === '1'
  ? (await import('node:sqlite')).DatabaseSync
  : (await import('better-sqlite3')).default;
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const sql=readFileSync(new URL('./fixtures/invariants.sql',import.meta.url),'utf8');
function fixture(){const d=new Database(':memory:');d.exec('PRAGMA foreign_keys=ON;'+sql+"INSERT INTO room VALUES ('A'); INSERT INTO stock VALUES ('S',1);");return d;}
function tx(d,fn){d.exec('BEGIN IMMEDIATE');try{fn();d.exec('COMMIT');}catch(e){d.exec('ROLLBACK');throw e;}}
function book(d,id,night){tx(d,()=>{d.prepare('INSERT INTO booking VALUES (?,?)').run(id,'A');d.prepare('INSERT INTO booked_night VALUES (?,?,?)').run(id,'A',night);});}
test('Conflit de nuit et rollback complet',()=>{const d=fixture();try{book(d,'B1','2027-01-01');assert.throws(()=>book(d,'B2','2027-01-01'));assert.equal(d.prepare('SELECT count(*) AS n FROM booking').get().n,1);book(d,'B3','2027-01-02');assert.equal(d.prepare('SELECT count(*) AS n FROM booking').get().n,2);}finally{d.close();}});
test('Annulation de preuve libère la nuit',()=>{const d=fixture();try{book(d,'B1','2027-01-01');d.exec("DELETE FROM booking WHERE id='B1'");book(d,'B2','2027-01-01');assert.equal(d.prepare('SELECT count(*) AS n FROM booked_night').get().n,1);}finally{d.close();}});
test('Clé d’idempotence unique et montants entiers',()=>{const d=fixture();try{d.exec("INSERT INTO payment VALUES ('P1','key-1',10000)");assert.throws(()=>d.exec("INSERT INTO payment VALUES ('P2','key-1',10000)"));assert.throws(()=>d.exec("INSERT INTO payment VALUES ('P3','key-2',1.5)"));assert.throws(()=>d.exec("INSERT INTO payment VALUES ('P4','key-3',0)"));assert.equal(d.prepare('SELECT sum(amount) AS n FROM payment').get().n,10000);}finally{d.close();}});
test('Stock non négatif et rollback du paiement lié',()=>{const d=fixture();try{assert.throws(()=>tx(d,()=>{d.exec("INSERT INTO payment VALUES ('P1','key-1',10000); UPDATE stock SET quantity=-1 WHERE id='S'");}));assert.equal(d.prepare('SELECT quantity FROM stock').get().quantity,1);assert.equal(d.prepare('SELECT count(*) AS n FROM payment').get().n,0);}finally{d.close();}});
test('Justificatif binaire et plafond 512 Kio',()=>{const d=fixture();try{const sample=Buffer.from([1,2,3]);d.prepare('INSERT INTO attachment VALUES (?,?)').run('A1',sample);assert.deepEqual(Buffer.from(d.prepare('SELECT content FROM attachment').get().content),sample);assert.throws(()=>d.prepare('INSERT INTO attachment VALUES (?,?)').run('A2',Buffer.alloc(524289)));}finally{d.close();}});
test('Migration auth, contrainte de rôle, référence session',()=>{const d=new Database(':memory:');try{d.exec('PRAGMA foreign_keys=ON;'+readFileSync(new URL('../migrations/0001_auth.sql',import.meta.url),'utf8'));assert.throws(()=>d.exec("INSERT INTO user(id,name,email,createdAt,updatedAt,role) VALUES ('U','Nom','x@example.invalid',1,1,'root')"));assert.throws(()=>d.exec("INSERT INTO session(id,expiresAt,token,createdAt,updatedAt,userId) VALUES ('S',1,'T',1,1,'missing')"));assert.equal(d.prepare('SELECT count(*) AS n FROM user').get().n,0);}finally{d.close();}});
