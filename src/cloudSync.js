// Cloud sync for the settings this app keeps in localStorage.
// - boot():     before the app renders, pull the latest data from the cloud (and upload anything the cloud lacks)
// - hydrate():  used at login on a new browser
// - Any later change to a synced key is pushed to the cloud automatically (debounced).
// The cloud copy lives in the Supabase table `app_sync`, served through /api/admin?resource=sync.

export const SYNC_KEYS = [
  "msg_templates", "list_templates", "auto_responders", "chatbot_flows",
  "contact_groups", "wa_accounts", "thynk_theme", "white_label",
  "platform_users", "integrations_v3", "wa_warmer",
  "thynkapp_users", "thynkapp_customers",
];
const SESSION_KEY = "thynkapp_session";
const DELAY = 700;

const rawSet = Storage.prototype.setItem;
const rawRemove = Storage.prototype.removeItem;

let applying = false;
let status = "idle"; // idle | saving | synced | offline | error
let lastError = "";
const listeners = new Set();
const timers = {};
const pending = {};

const setStatus = (s, err = "") => { status = s; lastError = err; listeners.forEach(f => f({ status, error: lastError })); };
export const onSyncStatus = (f) => { listeners.add(f); f({ status, error: lastError }); return () => listeners.delete(f); };

const getCreds = () => {
  try { const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); return s && s.email && s.password ? { email: s.email, password: s.password } : null; }
  catch { return null; }
};
const isEmptyish = (v) => v == null || v === "" || v === "[]" || v === "{}" || v === "null";

async function call(body, creds, ms = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch("/api/admin?resource=sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...creds, ...body }), signal: ctl.signal });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data };
  } catch (e) {
    return { ok: false, status: 0, data: { error: e.message } };
  } finally { clearTimeout(t); }
}

async function pushKey(key, value, creds) {
  const res = await call({ action: "push", key, value }, creds);
  if (res.ok) { if (!Object.keys(pending).length) setStatus("synced"); }
  else setStatus(res.status === 0 ? "offline" : "error", res.data.error || "Sync failed");
  return res.ok;
}

function schedule(key, value) {
  pending[key] = value;
  setStatus("saving");
  clearTimeout(timers[key]);
  timers[key] = setTimeout(async () => {
    const v = pending[key]; delete pending[key];
    const creds = getCreds();
    if (!creds) return;           // not logged in yet; picked up by the seed step after login
    await pushKey(key, v, creds);
  }, DELAY);
}

// Mirror changes to synced keys to the cloud.
Storage.prototype.setItem = function (k, v) {
  rawSet.call(this, k, v);
  if (this === window.localStorage && !applying && SYNC_KEYS.includes(k)) schedule(k, String(v));
};
Storage.prototype.removeItem = function (k) {
  rawRemove.call(this, k);
  if (this === window.localStorage && !applying && SYNC_KEYS.includes(k)) schedule(k, null);
};

let remoteKeys = new Set();

// Pull cloud data into localStorage. Cloud wins for keys it has; keys only this browser has are uploaded.
// Returns { changed, status, bootstrap, error }
export async function hydrate(creds) {
  const res = await call({ action: "pull" }, creds);
  if (!res.ok) {
    setStatus(res.status === 0 ? "offline" : "error", res.data.error || "");
    return { changed: false, status: res.status, bootstrap: !!res.data.bootstrap, error: res.data.error || "" };
  }
  const remote = res.data.data || {};
  remoteKeys = new Set(Object.keys(remote));
  let changed = false;
  applying = true;
  try {
    for (const k of SYNC_KEYS) {
      if (k in remote && typeof remote[k] === "string") {
        if (localStorage.getItem(k) !== remote[k]) { rawSet.call(localStorage, k, remote[k]); changed = true; }
      }
    }
  } finally { applying = false; }
  await seedMissing(creds);
  setStatus("synced");
  return { changed, status: 200, bootstrap: false, error: "" };
}

// Upload keys that exist in this browser but not in the cloud yet.
export async function seedMissing(creds = getCreds()) {
  if (!creds) return;
  for (const k of SYNC_KEYS) {
    if (remoteKeys.has(k)) continue;
    const v = localStorage.getItem(k);
    if (isEmptyish(v)) continue;
    if (await pushKey(k, v, creds)) remoteKeys.add(k);
  }
}

// Run once before the app renders (user already logged in on this browser).
export async function boot() {
  const creds = getCreds();
  if (!creds) return;
  await Promise.race([hydrate(creds), new Promise(r => setTimeout(r, 4500))]);
}

// Manual controls (Sync menu)
export async function uploadAll() {
  const creds = getCreds();
  if (!creds) return { ok: false, error: "Not logged in" };
  let n = 0;
  for (const k of SYNC_KEYS) {
    const v = localStorage.getItem(k);
    if (isEmptyish(v)) continue;
    if (!(await pushKey(k, v, creds))) return { ok: false, error: lastError || "Upload failed" };
    n++;
  }
  return { ok: true, count: n };
}
export async function downloadAll() {
  const creds = getCreds();
  if (!creds) return { ok: false, error: "Not logged in" };
  const r = await hydrate(creds);
  return { ok: r.status === 200, error: r.error };
}
