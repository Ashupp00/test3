# Opt-in Location Tracker (Demo)

This is a small demo project that shows the latest stored GPS location for a phone number.

## Important
- A phone number alone cannot reveal real-time GPS.
- Location is only uploaded by the browser/device after the user clicks **Start sharing** and grants geolocation permission.
- This demo uses simple API keys (`INGEST_KEY` / `VIEWER_KEY`) for authorization. Do not deploy as-is.

## Project layout
- `backend/`: Node + Express + SQLite
- `frontend/`: Static HTML + JS pages

## Run it
1. Configure keys:
   - Copy `backend/.env.example` to `backend/.env`
   - Set `INGEST_KEY` and `VIEWER_KEY` to strong random values
2. Start the server:
   - `cd backend`
   - `npm start`
3. Use in the browser:
   - Share page: `http://localhost:3000/share.html`
   - Lookup page: `http://localhost:3000/index.html`

## How it works
1. On the share page, the device obtains GPS via `navigator.geolocation` and POSTs updates to `/api/ingest` (with `x-ingest-key`).
2. On the lookup page, an authorized viewer queries `/api/location/:phoneNumber` (with `x-viewer-key`).
3. The backend stores only the latest timestamped points and returns the most recent one.

