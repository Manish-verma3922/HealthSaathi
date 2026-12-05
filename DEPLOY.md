# Going live: checklist

Do these in order. Each step says where to click or what to run.

## 1. Database (MongoDB Atlas)
1. Create a cluster in the Mumbai region (`ap-south-1`) so health data stays in India.
2. Database Access → add a user with a long random password.
3. Network Access → allow your API host's IP (or `0.0.0.0/0` if the host has no fixed IP).
4. Copy the connection string; it becomes `MONGODB_URI`.

## 2. API (Render, using `render.yaml`)
1. Render → New → Blueprint → choose this repository. It creates `healthsaathi-api`.
2. Fill the secret values Render asks for:
   - `MONGODB_URI` – from step 1
   - `CLIENT_ORIGIN` – the website address, e.g. `https://healthsaathi.in`
   - `PUBLIC_API_URL` – the API address, e.g. `https://api.healthsaathi.in`
   - `BREVO_API_KEY`, `EMAIL_FROM` – free email (300/day) for OTP, contact form and alerts; verify your Gmail as a sender in Brevo (see `Backend/.env.example`)
   - `ALERT_EMAIL` – who gets an email when the server breaks
   - `RAZORPAY_*` – live keys, and add the webhook (see `Backend/.env.example`)
   - `GEOCODER_CONTACT` – your support email (OpenStreetMap usage rule)
3. `JWT_SECRET` is generated automatically. Never change it after launch: that signs everyone out.
4. Create the owner admin once: Render → Shell → `npm run create-admin`.

Other hosts work too: `Backend/Dockerfile` runs anywhere Docker runs.

## 3. Website
- Vercel: import the repo with Root Directory `Frontend`; set `VITE_API_BASE_URL=https://<your-api>/api`. `vercel.json` handles page links and security headers.

## 4. Mobile app
1. In `Mobile/eas.json`, replace `REPLACE-WITH-YOUR-API-DOMAIN` and `REPLACE-WITH-YOUR-WEBSITE-DOMAIN`.
2. `Mobile/google-services.json` is needed for push notifications: commit it (it is not a secret) or upload it with `eas secret`.
3. `eas build -p android --profile production`, then `eas submit -p android`.
   The app now includes voice search (`expo-speech-recognition`, a native module), so build a new
   development client too (`eas build -p android --profile development`); an old build or Expo Go will not have it.
4. Play Console → Data safety: say that health data is collected, encrypted in transit, and that users can delete their account in the app (Account → Delete my account).

## 5. Uptime and errors
- UptimeRobot (free): add an HTTP monitor for `https://api.healthsaathi.in/api/health` every 5 minutes, alerting your phone.
- Server errors and crashes are emailed to `ALERT_EMAIL` and listed in Admin → Errors.
- Admins get a daily summary email at 9 PM IST (`DAILY_SUMMARY_HOUR`, `off` to stop) and an email when a partner signs up.
- Render's free plan sleeps after 15 idle minutes, which stops timed reminders. The `Keep API awake`
  GitHub Action visits `/api/health` every 10 minutes (set the `API_URL` repository variable if the API
  is not at `https://healthsaathi-api.onrender.com`). GitHub pauses scheduled actions after 60 days
  without commits; re-enable it from the Actions tab if that happens.

## 6. Backups (Atlas free tier has none)
1. GitHub → Settings → Secrets → Actions: add `MONGODB_URI` and `BACKUP_PASSPHRASE` (long and random; keep a copy offline).
2. `.github/workflows/backup.yml` then makes an encrypted backup every night, kept for 30 days.
3. Once a month, test a restore into a spare database:
   `BACKUP_PASSPHRASE=... MONGODB_URI=<spare db> npm run restore -- healthsathi.hsbk`

## 7. Heavy traffic later
The free public map services (OpenStreetMap Nominatim, OSRM routing, Overpass) are rate-limited. The app falls back to straight-line
distances when they fail, but once you have real traffic, point `NOMINATIM_URL`, `OSRM_URL` and `OVERPASS_URL` at your own
or a paid server.

## Security settings (defaults are production-ready)
| Setting | Default | Meaning |
|---|---|---|
| `JWT_EXPIRES_IN` | `15m` | Access token life; apps renew it silently |
| `REFRESH_TOKEN_DAYS` | `30` | How long a device stays signed in |
| `ADMIN_LOGIN_OTP` | `email` | Admins also enter an emailed code |
| `REQUIRE_LICENSE_DOCUMENTS` | `true` | Partners need a licence upload before approval |
| `PRESCRIPTION_VALID_DAYS` / `PRESCRIPTION_MAX_ORDERS` | `180` / `3` | Stops one old prescription being reused |
| `ORDER_ISSUE_WINDOW_HOURS` | `48` | Time to report a wrong or damaged order |
