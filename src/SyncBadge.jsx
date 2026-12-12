import { useEffect, useState } from "react";
import { onSyncStatus, uploadAll, downloadAll } from "./cloudSync";

const LABEL = { idle: "☁ Cloud", saving: "☁ Saving…", synced: "☁ Synced", offline: "☁ Offline", error: "☁ Sync error" };
const COLOR = { idle: "#7fa8c4", saving: "#f59e0b", synced: "#10b981", offline: "#f59e0b", error: "#ef4444" };

export default function SyncBadge() {
  const [s, setS] = useState({ status: "idle", error: "" });
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => onSyncStatus(setS), []);

  const up = async () => {
    if (!window.confirm("Upload this browser's settings, templates and accounts to the cloud? This replaces the cloud copy.")) return;
    setMsg("Uploading…");
    const r = await uploadAll();
    setMsg(r.ok ? `Uploaded ${r.count} item(s) ✓` : `Failed: ${r.error}`);
  };
  const down = async () => {
    if (!window.confirm("Load the cloud copy into this browser? This replaces this browser's settings and reloads the page.")) return;
    setMsg("Downloading…");
    const r = await downloadAll();
    if (r.ok) window.location.reload(); else setMsg(`Failed: ${r.error}`);
  };

  return (
    <div style={{ position: "fixed", right: 14, bottom: 14, zIndex: 60, fontFamily: "inherit" }}>
      {open && (
        <div style={{ marginBottom: 8, width: 250, background: "#131f2e", border: "1px solid #ffffff18", borderRadius: 12, padding: 12, boxShadow: "0 8px 30px #00000060", color: "#e6f1fa", fontSize: 12 }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Cloud sync</div>
          <div style={{ color: "#7fa8c4", marginBottom: 10 }}>
            Your templates, WhatsApp account, theme and settings are saved to the cloud and load on any browser after login.
            {s.error ? <div style={{ color: "#ff5c7a", marginTop: 6 }}>{s.error}</div> : null}
          </div>
          <button onClick={up} style={btn}>⬆ Upload this browser → cloud</button>
          <button onClick={down} style={btn}>⬇ Load cloud → this browser</button>
          {msg && <div style={{ marginTop: 6, color: "#a8c8e0" }}>{msg}</div>}
        </div>
      )}
      <button onClick={() => { setOpen(!open); setMsg(""); }} title={s.error || "Cloud sync"}
        style={{ float: "right", padding: "6px 12px", borderRadius: 20, border: `1px solid ${COLOR[s.status]}55`, background: "#0f1923ee", color: COLOR[s.status], fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
        {LABEL[s.status]}
      </button>
    </div>
  );
}
const btn = { display: "block", width: "100%", textAlign: "left", marginBottom: 6, padding: "8px 10px", borderRadius: 8, border: "1px solid #ffffff18", background: "#ffffff0a", color: "#e6f1fa", fontSize: 12, cursor: "pointer", fontFamily: "inherit" };
