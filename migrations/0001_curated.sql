CREATE TABLE IF NOT EXISTS curated_records (
  kind TEXT NOT NULL,
  id TEXT NOT NULL,
  revision TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (kind, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS curated_source
  ON curated_records(json_extract(payload, '$.sourceRef'))
  WHERE kind='comp' AND length(json_extract(payload, '$.sourceRef')) > 0;
