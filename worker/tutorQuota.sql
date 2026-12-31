-- One counter per account per Bangkok day. No questions, credentials or transcripts.
CREATE TABLE IF NOT EXISTS tutor_allowance (
  day TEXT NOT NULL,
  daily_ref TEXT NOT NULL,
  used INTEGER NOT NULL CHECK (used >= 1),
  PRIMARY KEY (day,daily_ref)
) WITHOUT ROWID;
