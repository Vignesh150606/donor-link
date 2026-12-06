-- DonorLink schema, version 1. Dates named *_on are IST calendar dates (YYYY-MM-DD).
-- Timestamps named *_at are UTC instants (ISO 8601). Every core table carries org_id (default 1).

CREATE TABLE users (
  id            INTEGER PRIMARY KEY,
  org_id        INTEGER NOT NULL DEFAULT 1,
  google_sub    TEXT NOT NULL UNIQUE,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','blocked','deleted')),
  created_at    TEXT NOT NULL,
  last_seen_at  TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  expires_at  TEXT NOT NULL
);
CREATE INDEX sessions_expires ON sessions(expires_at);

CREATE TABLE donors (
  id                    INTEGER PRIMARY KEY,
  org_id                INTEGER NOT NULL DEFAULT 1,
  user_id               INTEGER UNIQUE REFERENCES users(id),
  name                  TEXT NOT NULL,
  phone                 TEXT NOT NULL,
  blood_group           TEXT CHECK (blood_group IN ('O-','O+','A-','A+','B-','B+','AB-','AB+')),
  sex                   TEXT NOT NULL DEFAULT 'unspecified' CHECK (sex IN ('male','female','unspecified')),
  area                  TEXT,
  department            TEXT,
  year                  INTEGER,
  last_donation_on      TEXT,              -- self-reported, unverified
  verified_last_on      TEXT,              -- recorded by an admin
  next_eligible_on      TEXT,              -- cache only; the server recomputes before every send
  consent_store_at      TEXT,
  consent_contact_at    TEXT,
  consent_notify_at     TEXT,
  consent_version       INTEGER NOT NULL DEFAULT 1,
  notify_muted_until    TEXT,
  unavailable_until     TEXT,
  state                 TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active','imported_unconfirmed','blocked')),
  import_batch_id       TEXT,
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL
);
CREATE UNIQUE INDEX donors_phone ON donors(org_id, phone);
CREATE INDEX donors_group_next ON donors(org_id, blood_group, next_eligible_on);
CREATE INDEX donors_area ON donors(org_id, area);

CREATE TABLE donations (
  id           INTEGER PRIMARY KEY,
  org_id       INTEGER NOT NULL DEFAULT 1,
  donor_id     INTEGER NOT NULL REFERENCES donors(id),
  donated_on   TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('camp','hospital','emergency')),
  request_id   INTEGER,
  verified     INTEGER NOT NULL DEFAULT 1,
  recorded_by  INTEGER,
  created_at   TEXT NOT NULL
);
CREATE UNIQUE INDEX donations_unique ON donations(donor_id, donated_on, kind);
CREATE INDEX donations_recent ON donations(org_id, donated_on DESC);

CREATE TABLE requests (
  id             INTEGER PRIMARY KEY,
  org_id         INTEGER NOT NULL DEFAULT 1,
  group_needed   TEXT NOT NULL CHECK (group_needed IN ('O-','O+','A-','A+','B-','B+','AB-','AB+')),
  units          INTEGER NOT NULL CHECK (units BETWEEN 1 AND 10),
  urgency        TEXT NOT NULL CHECK (urgency IN ('routine','urgent','critical')),
  place          TEXT NOT NULL,
  needed_by      TEXT,
  contact_name   TEXT NOT NULL,
  contact_phone  TEXT NOT NULL,
  note           TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','fulfilled','cancelled')),
  created_by     INTEGER NOT NULL,
  created_at     TEXT NOT NULL,
  closed_at      TEXT
);
CREATE INDEX requests_status ON requests(org_id, status, created_at DESC);

CREATE TABLE request_recipients (
  request_id    INTEGER NOT NULL REFERENCES requests(id),
  donor_id      INTEGER NOT NULL REFERENCES donors(id),
  sent_at       TEXT NOT NULL,
  channel       TEXT NOT NULL DEFAULT 'inbox' CHECK (channel IN ('push','inbox')),
  push_result   TEXT,
  response      TEXT CHECK (response IN ('yes','no','later')),
  responded_at  TEXT,
  donated_at    TEXT,
  PRIMARY KEY (request_id, donor_id)
);
CREATE INDEX recipients_donor ON request_recipients(donor_id, sent_at DESC);

CREATE TABLE push_subscriptions (
  id          INTEGER PRIMARY KEY,
  donor_id    INTEGER NOT NULL REFERENCES donors(id),
  endpoint    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  last_ok_at  TEXT
);
CREATE INDEX push_donor ON push_subscriptions(donor_id);

CREATE TABLE notifications_inbox (
  id          INTEGER PRIMARY KEY,
  donor_id    INTEGER NOT NULL REFERENCES donors(id),
  request_id  INTEGER,
  kind        TEXT NOT NULL CHECK (kind IN ('request','closed','thanks','eligible')),
  created_at  TEXT NOT NULL,
  read_at     TEXT
);
CREATE INDEX inbox_donor ON notifications_inbox(donor_id, created_at DESC);

CREATE TABLE audit_log (
  id             INTEGER PRIMARY KEY,
  org_id         INTEGER NOT NULL DEFAULT 1,
  at             TEXT NOT NULL,
  actor_user_id  INTEGER,
  action         TEXT NOT NULL,
  target_type    TEXT,
  target_id      TEXT,
  detail         TEXT
);
CREATE INDEX audit_at ON audit_log(org_id, at DESC);

CREATE TABLE settings (
  org_id  INTEGER NOT NULL DEFAULT 1,
  key     TEXT NOT NULL,
  value   TEXT NOT NULL,
  PRIMARY KEY (org_id, key)
);
