const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
}

const dataDir = path.join(__dirname, "data");
ensureDir(dataDir);

const dbPath = process.env.SQLITE_PATH || path.join(dataDir, "location.sqlite");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone_number TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    accuracy_m REAL,
    timestamp_ms INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_locations_phone_ts
    ON locations (phone_number, timestamp_ms);
`);

const upsertLocation = db.prepare(`
  INSERT INTO locations (phone_number, latitude, longitude, accuracy_m, timestamp_ms)
  VALUES (@phone_number, @latitude, @longitude, @accuracy_m, @timestamp_ms)
`);

const getLatestLocation = db.prepare(`
  SELECT
    phone_number AS phoneNumber,
    latitude AS latitude,
    longitude AS longitude,
    accuracy_m AS accuracyM,
    timestamp_ms AS timestampMs
  FROM locations
  WHERE phone_number = @phone_number
  ORDER BY timestamp_ms DESC
  LIMIT 1
`);

module.exports = {
  upsertLocation,
  getLatestLocation,
};

