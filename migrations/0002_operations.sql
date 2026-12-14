CREATE TABLE IF NOT EXISTS operations (
  kind TEXT NOT NULL, id TEXT NOT NULL, revision TEXT NOT NULL, payload TEXT NOT NULL,
  PRIMARY KEY(kind,id)
);
CREATE TABLE IF NOT EXISTS activity (
  seq INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, id TEXT NOT NULL,
  action TEXT NOT NULL, previous TEXT, at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS activity_lookup ON activity(kind,id,seq);
CREATE TABLE IF NOT EXISTS admin_sessions (
  digest TEXT PRIMARY KEY, expires INTEGER NOT NULL, created INTEGER NOT NULL, agent TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS counters (
  day TEXT NOT NULL, category TEXT NOT NULL, item TEXT NOT NULL, total INTEGER NOT NULL,
  PRIMARY KEY(day,category,item)
);
CREATE TABLE IF NOT EXISTS backups (
  id TEXT PRIMARY KEY, created TEXT NOT NULL, payload TEXT NOT NULL
);

CREATE TRIGGER IF NOT EXISTS log_curated_records_INSERT AFTER INSERT ON curated_records
WHEN NEW.kind NOT IN ('seed','receipt')
BEGIN
  INSERT INTO activity(kind,id,action,previous)
  VALUES (NEW.kind,NEW.id,'INSERT',NULL);
END;

CREATE TRIGGER IF NOT EXISTS log_curated_records_UPDATE AFTER UPDATE ON curated_records
WHEN NEW.kind NOT IN ('seed','receipt')
BEGIN
  INSERT INTO activity(kind,id,action,previous)
  VALUES (NEW.kind,NEW.id,'UPDATE',CASE WHEN OLD.kind='feedback' THEN NULL ELSE OLD.payload END);
END;

CREATE TRIGGER IF NOT EXISTS log_curated_records_DELETE AFTER DELETE ON curated_records
WHEN OLD.kind NOT IN ('seed','receipt')
BEGIN
  INSERT INTO activity(kind,id,action,previous)
  VALUES (OLD.kind,OLD.id,'DELETE',CASE WHEN OLD.kind='feedback' THEN NULL ELSE OLD.payload END);
END;

CREATE TRIGGER IF NOT EXISTS log_operations_INSERT AFTER INSERT ON operations
WHEN NEW.kind NOT IN ('seed','receipt')
BEGIN
  INSERT INTO activity(kind,id,action,previous)
  VALUES (NEW.kind,NEW.id,'INSERT',NULL);
END;

CREATE TRIGGER IF NOT EXISTS log_operations_UPDATE AFTER UPDATE ON operations
WHEN NEW.kind NOT IN ('seed','receipt')
BEGIN
  INSERT INTO activity(kind,id,action,previous)
  VALUES (NEW.kind,NEW.id,'UPDATE',CASE WHEN OLD.kind='feedback' THEN NULL ELSE OLD.payload END);
END;

CREATE TRIGGER IF NOT EXISTS log_operations_DELETE AFTER DELETE ON operations
WHEN OLD.kind NOT IN ('seed','receipt')
BEGIN
  INSERT INTO activity(kind,id,action,previous)
  VALUES (OLD.kind,OLD.id,'DELETE',CASE WHEN OLD.kind='feedback' THEN NULL ELSE OLD.payload END);
END;
