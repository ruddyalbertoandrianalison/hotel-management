-- Tables de preuve G0 uniquement, jamais migrées en production.
CREATE TABLE room (id TEXT PRIMARY KEY NOT NULL);
CREATE TABLE booking (id TEXT PRIMARY KEY NOT NULL, room_id TEXT NOT NULL REFERENCES room(id), UNIQUE(id,room_id));
CREATE TABLE booked_night (booking_id TEXT NOT NULL, room_id TEXT NOT NULL, night TEXT NOT NULL,
 FOREIGN KEY(booking_id,room_id) REFERENCES booking(id,room_id) ON DELETE CASCADE, UNIQUE(room_id,night));
CREATE TABLE payment (id TEXT PRIMARY KEY NOT NULL, request_key TEXT NOT NULL UNIQUE, amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND amount>0));
CREATE TABLE stock (id TEXT PRIMARY KEY NOT NULL, quantity INTEGER NOT NULL CHECK(typeof(quantity)='integer' AND quantity>=0));
CREATE TABLE attachment (id TEXT PRIMARY KEY NOT NULL, content BLOB NOT NULL CHECK(typeof(content)='blob' AND length(content)<=524288));
