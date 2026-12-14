-- G1.1: référentiel configurable et réservations. Aucun tarif ni chambre réelle préchargés.
CREATE TABLE hotel_room (
  id TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL UNIQUE CHECK(length(trim(code)) BETWEEN 1 AND 24),
  category TEXT NOT NULL CHECK(length(trim(category)) BETWEEN 1 AND 80),
  floor INTEGER NOT NULL CHECK(typeof(floor)='integer' AND floor BETWEEN 0 AND 99),
  nightly_rate INTEGER NOT NULL CHECK(typeof(nightly_rate)='integer' AND nightly_rate BETWEEN 1 AND 1000000000),
  operational_status TEXT NOT NULL DEFAULT 'ready' CHECK(operational_status IN ('ready','cleaning','maintenance')),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
  actor_id TEXT NOT NULL REFERENCES "user"(id),
  updated_at TEXT NOT NULL
);
CREATE TABLE hotel_customer (
  number INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  last_name TEXT NOT NULL CHECK(length(trim(last_name)) BETWEEN 1 AND 100),
  first_name TEXT NOT NULL CHECK(length(trim(first_name)) BETWEEN 1 AND 100),
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
  actor_id TEXT NOT NULL REFERENCES "user"(id),
  updated_at TEXT NOT NULL
);
CREATE INDEX hotel_customer_name_idx ON hotel_customer(last_name,first_name);
CREATE INDEX hotel_customer_phone_idx ON hotel_customer(phone);
CREATE TABLE hotel_reservation (
  number INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL REFERENCES hotel_customer(id),
  room_id TEXT NOT NULL REFERENCES hotel_room(id),
  arrival TEXT NOT NULL CHECK(length(arrival)=10 AND date(arrival,'+0 days') IS NOT NULL AND date(arrival,'+0 days')=arrival),
  departure TEXT NOT NULL CHECK(length(departure)=10 AND date(departure,'+0 days') IS NOT NULL AND date(departure,'+0 days')=departure),
  party_size INTEGER NOT NULL CHECK(typeof(party_size)='integer' AND party_size BETWEEN 1 AND 100),
  nightly_rate INTEGER NOT NULL CHECK(typeof(nightly_rate)='integer' AND nightly_rate BETWEEN 1 AND 1000000000),
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','cancelled')),
  actor_id TEXT NOT NULL REFERENCES "user"(id),
  updated_at TEXT NOT NULL,
  UNIQUE(id,room_id),
  CHECK(departure>arrival AND julianday(departure)-julianday(arrival) BETWEEN 1 AND 366)
);
CREATE INDEX hotel_reservation_customer_idx ON hotel_reservation(customer_id,arrival);
CREATE INDEX hotel_reservation_dates_idx ON hotel_reservation(arrival,departure);
CREATE TABLE hotel_night (
  reservation_id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  night TEXT NOT NULL CHECK(length(night)=10 AND date(night,'+0 days') IS NOT NULL AND date(night,'+0 days')=night),
  FOREIGN KEY(reservation_id,room_id) REFERENCES hotel_reservation(id,room_id),
  PRIMARY KEY(room_id,night)
);
CREATE INDEX hotel_night_reservation_idx ON hotel_night(reservation_id);
CREATE INDEX hotel_night_date_idx ON hotel_night(night,room_id);
CREATE TABLE hotel_audit (
  number INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id TEXT NOT NULL REFERENCES "user"(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  occurred_at TEXT NOT NULL
);
CREATE INDEX hotel_audit_entity_idx ON hotel_audit(entity,entity_id);
-- Un INSERT de réservation crée toutes les nuits et l'audit dans la même transaction SQL.
CREATE TRIGGER hotel_reservation_validate BEFORE INSERT ON hotel_reservation BEGIN
  SELECT CASE WHEN NEW.status<>'active' THEN RAISE(ABORT,'RESERVATION_STATUS') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM hotel_room WHERE id=NEW.room_id AND operational_status<>'maintenance' AND nightly_rate=NEW.nightly_rate)
    THEN RAISE(ABORT,'ROOM_UNAVAILABLE_OR_RATE_CHANGED') END;
END;
CREATE TRIGGER hotel_reservation_insert AFTER INSERT ON hotel_reservation BEGIN
  INSERT INTO hotel_night(reservation_id,room_id,night)
  SELECT NEW.id, NEW.room_id, day FROM (
    WITH RECURSIVE days(day) AS (SELECT NEW.arrival UNION ALL SELECT date(day,'+1 day') FROM days WHERE date(day,'+1 day')<NEW.departure)
    SELECT day FROM days
  );
  INSERT INTO hotel_audit(actor_id,action,entity,entity_id,occurred_at) VALUES(NEW.actor_id,'create','reservation',NEW.id,NEW.updated_at);
END;
-- Aucun effacement silencieux ni modification de dates/tarifs dans ce lot.
CREATE TRIGGER hotel_reservation_update_guard BEFORE UPDATE ON hotel_reservation BEGIN
  SELECT CASE WHEN OLD.status<>'active' OR NEW.status<>'cancelled' OR NEW.id<>OLD.id OR NEW.number<>OLD.number
    OR NEW.customer_id<>OLD.customer_id OR NEW.room_id<>OLD.room_id OR NEW.arrival<>OLD.arrival OR NEW.departure<>OLD.departure
    OR NEW.party_size<>OLD.party_size OR NEW.nightly_rate<>OLD.nightly_rate OR NEW.notes<>OLD.notes
    THEN RAISE(ABORT,'RESERVATION_IMMUTABLE') END;
END;
CREATE TRIGGER hotel_reservation_cancel AFTER UPDATE ON hotel_reservation BEGIN
  DELETE FROM hotel_night WHERE reservation_id=NEW.id;
  INSERT INTO hotel_audit(actor_id,action,entity,entity_id,occurred_at) VALUES(NEW.actor_id,'cancel','reservation',NEW.id,NEW.updated_at);
END;
CREATE TRIGGER hotel_reservation_no_delete BEFORE DELETE ON hotel_reservation BEGIN SELECT RAISE(ABORT,'RESERVATION_IMMUTABLE'); END;
CREATE TRIGGER hotel_room_insert AFTER INSERT ON hotel_room BEGIN
  INSERT INTO hotel_audit(actor_id,action,entity,entity_id,occurred_at) VALUES(NEW.actor_id,'create','room',NEW.id,NEW.updated_at);
END;
CREATE TRIGGER hotel_room_update AFTER UPDATE ON hotel_room BEGIN
  INSERT INTO hotel_audit(actor_id,action,entity,entity_id,occurred_at) VALUES(NEW.actor_id,'update','room',NEW.id,NEW.updated_at);
END;
CREATE TRIGGER hotel_customer_insert AFTER INSERT ON hotel_customer BEGIN
  INSERT INTO hotel_audit(actor_id,action,entity,entity_id,occurred_at) VALUES(NEW.actor_id,'create','customer',NEW.id,NEW.updated_at);
END;
CREATE TRIGGER hotel_customer_update AFTER UPDATE ON hotel_customer BEGIN
  INSERT INTO hotel_audit(actor_id,action,entity,entity_id,occurred_at) VALUES(NEW.actor_id,'update','customer',NEW.id,NEW.updated_at);
END;
