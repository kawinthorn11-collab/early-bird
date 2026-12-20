-- One row per active checkout. Slots enforce the per-account limit even
-- under concurrent requests. Receipts distinguish a new loan of the same book.
CREATE TABLE IF NOT EXISTS loans (
  member TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 3),
  book TEXT NOT NULL,
  receipt TEXT NOT NULL,
  borrowed INTEGER NOT NULL,
  due INTEGER NOT NULL CHECK (due - borrowed = 604800000),
  PRIMARY KEY (member, slot),
  UNIQUE (member, book)
);
CREATE INDEX IF NOT EXISTS loans_due ON loans (due);
