CREATE TABLE reading_events (
  device_id TEXT NOT NULL,
  event_id TEXT NOT NULL,
  site_id TEXT NOT NULL,
  measured_at TEXT NOT NULL,
  received_at TEXT NOT NULL,
  payload TEXT NOT NULL,
  PRIMARY KEY (device_id, event_id)
);
--> statement-breakpoint
CREATE TABLE latest_readings (
  site_id TEXT PRIMARY KEY NOT NULL,
  measured_at TEXT NOT NULL,
  received_at TEXT NOT NULL,
  payload TEXT NOT NULL
);
