# ThynkComm (ThynkApp Sender)

## Cloud sync (new)
Templates, WhatsApp account, theme, users, branding, auto-responders, chatbot flows, contact groups etc.
used to live only in each browser's localStorage. They are now also saved to Supabase table `app_sync`
(via `/api/admin?resource=sync`) and loaded into any browser after login.

### Setup (once)
1. Supabase -> SQL Editor -> run `supabase/app_sync.sql`.
2. Vercel -> Project -> Settings -> Environment Variables, make sure these exist:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`  (Supabase -> Project Settings -> API -> `service_role` secret key. Server-side only, never put it in frontend code.)
3. Push this code, wait for the deploy.
4. **First, open the site in the browser that already has your data** (the green one) and let it load.
   The bottom-right badge should turn "☁ Synced" - that uploads everything to the cloud.
5. Then log in from any other browser; the data appears.

### Notes
- The cloud copy is checked against the app's own users list on every call (email + password).
- Cloud wins at login: if the cloud has a key, it replaces that key in the browser.
- Badge menu (bottom-right): "Upload this browser -> cloud" / "Load cloud -> this browser" for manual fixes.
- All API routes now use `SUPABASE_SERVICE_ROLE_KEY` when set (falls back to the anon key), so Row Level Security
  can be turned on for the other tables without breaking the app.
