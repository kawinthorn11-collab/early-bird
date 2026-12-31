-- Additive D1 schema. Only the authenticated member IDs are keys. Pair IDs are
-- independent of the accounts and never reused after either person disconnects.
CREATE TABLE IF NOT EXISTS couple_rooms (
  id TEXT PRIMARY KEY NOT NULL,
  code TEXT UNIQUE,
  expires INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0,1)),
  rev INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL CHECK(length(state) < 48000)
);
CREATE INDEX IF NOT EXISTS couple_invitation_expiry ON couple_rooms(active, expires);
CREATE TABLE IF NOT EXISTS couple_members (
  uid TEXT PRIMARY KEY NOT NULL,
  room TEXT NOT NULL REFERENCES couple_rooms(id) ON DELETE CASCADE,
  seat INTEGER NOT NULL CHECK (seat IN (0,1)),
  nickname TEXT NOT NULL,
  avatar TEXT NOT NULL,
  pin TEXT,
  UNIQUE(room,seat)
);
CREATE TABLE IF NOT EXISTS couple_audio (
  id TEXT PRIMARY KEY NOT NULL,
  room TEXT NOT NULL REFERENCES couple_rooms(id) ON DELETE CASCADE,
  seat INTEGER NOT NULL CHECK(seat IN (0,1)),
  expires INTEGER NOT NULL,
  pcm BLOB NOT NULL CHECK(length(pcm) BETWEEN 3200 AND 384000)
);
CREATE INDEX IF NOT EXISTS couple_clip_expiry ON couple_audio(expires);
CREATE INDEX IF NOT EXISTS couple_clip_room ON couple_audio(room,seat);
