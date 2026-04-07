require("dotenv").config();

const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const path = require("path");

const db = require("./db");

const app = express();
const port = process.env.PORT || 3000;

const INGEST_KEY = process.env.INGEST_KEY;
const VIEWER_KEY = process.env.VIEWER_KEY;

const FRONTEND_DIR = path.join(__dirname, "..", "frontend");

app.use(
  cors({
    origin: false, // Same-origin by default when serving static files
    credentials: false,
  })
);
app.use(express.json({ limit: "50kb" }));

function normalizePhone(input) {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  // Allow + and 6-15 digits (E.164-like).
  if (!/^\+?[0-9]{6,15}$/.test(trimmed)) return null;
  // Keep + prefix if present; backend stores as-is.
  return trimmed;
}

function requireKey(headerValue, expectedKey, res, keyName) {
  if (!expectedKey) {
    res.status(500).json({ error: `Server not configured: missing ${keyName}` });
    return false;
  }
  if (typeof headerValue !== "string" || headerValue !== expectedKey) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

const ingestLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// Phone-device -> server.
app.post("/api/ingest", ingestLimiter, (req, res) => {
  const ingestKey = req.header("x-ingest-key");
  if (!requireKey(ingestKey, INGEST_KEY, res, "INGEST_KEY")) return;

  const phoneNumber = normalizePhone(req.body?.phoneNumber);
  const lat = Number(req.body?.lat);
  const lon = Number(req.body?.lon);
  const accuracyM = req.body?.accuracyM === undefined ? req.body?.accuracy : req.body?.accuracyM;
  const timestampMs = req.body?.timestampMs === undefined ? req.body?.timestamp : req.body?.timestampMs;

  const latOk = Number.isFinite(lat) && lat >= -90 && lat <= 90;
  const lonOk = Number.isFinite(lon) && lon >= -180 && lon <= 180;
  const tsOk =
    typeof timestampMs === "number"
      ? Number.isFinite(timestampMs)
      : typeof timestampMs === "string"
      ? Number.isFinite(Number(timestampMs))
      : false;

  const accuracyNumber = accuracyM === undefined || accuracyM === null ? null : Number(accuracyM);
  const accuracyOk = accuracyNumber === null || (Number.isFinite(accuracyNumber) && accuracyNumber >= 0);

  if (!phoneNumber || !latOk || !lonOk || !tsOk || !accuracyOk) {
    return res.status(400).json({
      error: "Invalid payload. Expected: { phoneNumber, lat, lon, accuracyM(optional), timestampMs }",
    });
  }

  const timestampMsNum = Number(timestampMs);
  db.upsertLocation.run({
    phone_number: phoneNumber,
    latitude: lat,
    longitude: lon,
    accuracy_m: accuracyNumber,
    timestamp_ms: timestampMsNum,
  });

  res.json({ ok: true });
});

// Authorized viewers -> latest location.
app.get("/api/location/:phoneNumber", (req, res) => {
  const viewerKey = req.header("x-viewer-key");
  if (!requireKey(viewerKey, VIEWER_KEY, res, "VIEWER_KEY")) return;

  const phoneNumber = normalizePhone(req.params.phoneNumber);
  if (!phoneNumber) return res.status(400).json({ error: "Invalid phone number" });

  const row = db.getLatestLocation.get({ phone_number: phoneNumber });
  if (!row) return res.status(404).json({ error: "No location found for this number" });

  res.json({
    phoneNumber: row.phoneNumber,
    latitude: row.latitude,
    longitude: row.longitude,
    accuracyM: row.accuracyM,
    timestampMs: row.timestampMs,
  });
});

// Serve static frontend (the HTML files).
app.use(express.static(FRONTEND_DIR));

app.use((_req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, "index.html"));
});

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Location tracker server running on http://localhost:${port}`);
});

