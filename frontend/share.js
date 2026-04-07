const phoneNumberEl = document.getElementById("phoneNumber");
const ingestKeyEl = document.getElementById("ingestKey");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const statusEl = document.getElementById("status");

let watchId = null;
let lastSentAt = 0;
let isSending = false;

function setStatus(msg) {
  statusEl.textContent = msg;
}

function normalizePhone(phone) {
  if (typeof phone !== "string") return null;
  const trimmed = phone.trim();
  if (!trimmed) return null;
  if (!/^\+?[0-9]{6,15}$/.test(trimmed)) return null;
  return trimmed;
}

function getTimestampMs() {
  return Date.now();
}

async function sendLocation({ phoneNumber, lat, lon, accuracyM, timestampMs, ingestKey }) {
  if (isSending) return;
  isSending = true;
  try {
    const resp = await fetch("/api/ingest", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-ingest-key": ingestKey,
      },
      body: JSON.stringify({
        phoneNumber,
        lat,
        lon,
        accuracyM: accuracyM ?? null,
        timestampMs,
      }),
    });

    if (!resp.ok) {
      const payload = await resp.json().catch(() => ({}));
      throw new Error(payload.error || `Ingest failed (HTTP ${resp.status})`);
    }
  } finally {
    isSending = false;
  }
}

startBtn.addEventListener("click", async () => {
  if (!navigator.geolocation) {
    setStatus("Geolocation is not available in this browser.");
    return;
  }

  const phoneNumber = normalizePhone(phoneNumberEl.value);
  const ingestKey = ingestKeyEl.value.trim();

  if (!phoneNumber) {
    setStatus("Please enter a valid phone number (digits, optional leading +).");
    return;
  }

  if (!ingestKey) {
    setStatus("Please enter your ingest key.");
    return;
  }

  setStatus("Requesting location permission...");

  const options = {
    enableHighAccuracy: true,
    maximumAge: 0,
    timeout: 20000,
  };

  lastSentAt = 0;

  watchId = navigator.geolocation.watchPosition(
    async (pos) => {
      const now = Date.now();
      // Throttle updates to avoid hammering the server.
      if (now - lastSentAt < 10000) return;
      lastSentAt = now;

      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const accuracyM = pos.coords.accuracy;
      const timestampMs = getTimestampMs();

      setStatus(`Sending location... (accuracy ~${Math.round(accuracyM)}m)`);

      try {
        await sendLocation({
          phoneNumber,
          lat,
          lon,
          accuracyM,
          timestampMs,
          ingestKey,
        });
        setStatus(`Last update sent: ${new Date(timestampMs).toLocaleString()}`);
      } catch (err) {
        setStatus(`Send failed: ${err?.message || String(err)}`);
      }
    },
    (err) => {
      const msg =
        err.code === err.PERMISSION_DENIED
          ? "Permission denied. Enable location access in your browser."
          : `Geolocation error: ${err.message || err.code}`;
      setStatus(msg);
    },
    options
  );

  startBtn.disabled = true;
  stopBtn.disabled = false;
});

stopBtn.addEventListener("click", () => {
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
  startBtn.disabled = false;
  stopBtn.disabled = true;
  setStatus("Stopped sharing location.");
});

window.addEventListener("beforeunload", () => {
  if (watchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(watchId);
  }
});

