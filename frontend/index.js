const phoneNumberEl = document.getElementById("phoneNumber");
const viewerKeyEl = document.getElementById("viewerKey");
const lookupBtn = document.getElementById("lookupBtn");
const clearBtn = document.getElementById("clearBtn");
const statusEl = document.getElementById("status");
const detailsEl = document.getElementById("details");

const mapEl = document.getElementById("map");
const defaultView = { lat: 20, lon: 0, zoom: 2 };

const map = L.map(mapEl).setView([defaultView.lat, defaultView.lon], defaultView.zoom);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}).addTo(map);

let marker = null;

function setStatus(msg) {
  statusEl.textContent = msg;
}

function setDetails(text) {
  detailsEl.textContent = text;
}

function isLikelyPhone(phone) {
  return /^\+?[0-9]{6,15}$/.test(phone.trim());
}

lookupBtn.addEventListener("click", async () => {
  const phone = phoneNumberEl.value.trim();
  const viewerKey = viewerKeyEl.value.trim();

  setDetails("");

  if (!isLikelyPhone(phone)) {
    setStatus("Please enter a valid phone number (digits, optional leading +).");
    return;
  }

  if (!viewerKey) {
    setStatus("Please enter your viewer key.");
    return;
  }

  setStatus("Looking up latest location...");

  try {
    const resp = await fetch(`/api/location/${encodeURIComponent(phone)}`, {
      method: "GET",
      headers: {
        "x-viewer-key": viewerKey,
      },
    });

    if (!resp.ok) {
      const payload = await resp.json().catch(() => ({}));
      setStatus(payload.error || `Lookup failed (HTTP ${resp.status}).`);
      return;
    }

    const data = await resp.json();

    const lat = Number(data.latitude);
    const lon = Number(data.longitude);
    const acc = data.accuracyM;
    const t = data.timestampMs;

    map.setView([lat, lon], 15, { animate: true });

    if (marker) marker.remove();
    marker = L.marker([lat, lon]).addTo(map);

    const timeStr = t ? new Date(Number(t)).toLocaleString() : "Unknown time";
    setDetails(`Phone: ${data.phoneNumber}\nAccuracy (m): ${acc ?? "n/a"}\nTimestamp: ${timeStr}`);
    setStatus("Success.");
  } catch (err) {
    setStatus(`Network error: ${err?.message || String(err)}`);
  }
});

clearBtn.addEventListener("click", () => {
  phoneNumberEl.value = "";
  viewerKeyEl.value = "";
  setStatus("");
  setDetails("");
  if (marker) {
    marker.remove();
    marker = null;
  }
  map.setView([defaultView.lat, defaultView.lon], defaultView.zoom);
});

