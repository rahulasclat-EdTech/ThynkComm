// api/sync.js
// POST /api/sync
// Cloud copy of the settings the app keeps in each browser's localStorage
// (templates, WhatsApp account, theme, users, branding ...), so every browser
// shows the same data after login.
//
// Body: { email, password, action: "pull" }                      -> { data: { key: "raw string" } }
//       { email, password, action: "push", key, value }          -> { ok: true }   (value null = delete)
//
// Every call is checked against the users list stored in the cloud ("thynkapp_users").
// Until that list has been uploaded the default admin is accepted so the first
// browser can upload its data.
//
// Needs env vars: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
// Needs table:    app_sync   (see supabase/app_sync.sql)

const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const KEYS = [
  "msg_templates", "list_templates", "auto_responders", "chatbot_flows",
  "contact_groups", "wa_accounts", "thynk_theme", "white_label",
  "platform_users", "integrations_v3", "wa_warmer",
  "thynkapp_users", "thynkapp_customers",
];
const DEFAULT_ADMIN = { email: "admin@thynkapp.com", password: "admin123" };
const MAX_VALUE = 1_000_000; // characters per key

const same = (a, b) => {
  const x = Buffer.from(String(a ?? "")), y = Buffer.from(String(b ?? ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return res.status(500).json({ error: "Cloud sync needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the Vercel environment variables." });
  }
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

  const { action, email, password, key, value } = req.body || {};

  try {
    // ── who is calling? ──
    const { data: urow, error: uerr } = await supabase.from("app_sync").select("value").eq("key", "thynkapp_users").maybeSingle();
    if (uerr) return res.status(500).json({ error: uerr.message });

    let users = [];
    try { users = urow && typeof urow.value === "string" ? JSON.parse(urow.value) : []; } catch { users = []; }
    const bootstrap = !Array.isArray(users) || users.length === 0;
    if (bootstrap) users = [DEFAULT_ADMIN];

    const e = String(email || "").trim().toLowerCase();
    const ok = users.some(u => same(String(u.email || "").trim().toLowerCase(), e) && same(u.password, password));
    if (!ok) return res.status(401).json({ error: "Invalid email or password", bootstrap });

    // ── actions ──
    if (action === "pull") {
      const { data, error } = await supabase.from("app_sync").select("key,value").in("key", KEYS);
      if (error) return res.status(500).json({ error: error.message });
      const out = {};
      (data || []).forEach(r => { out[r.key] = r.value; });
      return res.status(200).json({ data: out });
    }

    if (action === "push") {
      if (!KEYS.includes(key)) return res.status(400).json({ error: "Key not allowed" });
      if (value === null) {
        const { error } = await supabase.from("app_sync").delete().eq("key", key);
        if (error) return res.status(500).json({ error: error.message });
        return res.status(200).json({ ok: true });
      }
      if (typeof value !== "string") return res.status(400).json({ error: "value must be a string" });
      if (value.length > MAX_VALUE) return res.status(413).json({ error: "Value too large" });
      const { error } = await supabase.from("app_sync").upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
      if (error) return res.status(500).json({ error: error.message });
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: "Unknown action" });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
