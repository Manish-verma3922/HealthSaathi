# Health Saathi Mobile

The Android / iOS app for Health Saathi, built with Expo SDK 58 (React Native).
It uses the **same backend API** as the website (`Backend/`); nothing in the
backend changes for the app.

One app serves every role. After sign-in the app opens the section for the
account's role, and only that section:

| Role | Section | What it does in the app |
| --- | --- | --- |
| Guest / patient | `/patient` | Home, medicines → cart → checkout (home delivery or railway station handover; COD or online), order tracking on a live map, doctors → slot booking / "Consult now", appointments, consultation chat, lab tests → booking → reports, ambulance SOS with live tracking, AI health assistant, family members, notifications |
| Doctor | `/doctor` | Requests / upcoming / past, accept / decline / cancel, "Consult now" online switch, patient chat, complete with e-prescription, earnings |
| Medical store | `/store` | New / active / done orders, accept / reject, view prescriptions, inventory (stock ±, hide/show, add/edit medicines), earnings |
| Delivery partner | `/delivery` | Online switch with live location, nearby orders, pickup, delivery with the customer's code (and cash confirmation), navigation, earnings |
| Diagnostic lab | `/lab` | Bookings by stage, confirm / reject, assign collector, sample collected, upload PDF report, complete, earnings |
| Ambulance provider | `/ambulance` | Vehicles online with live location, SOS offers with countdown, arrived → start (pickup code) → complete, cash received, earnings |
| Admin | `/admin` | Overview, approve / suspend doctors, riders and ambulance providers |

The guards live in [`src/app/_layout.jsx`](src/app/_layout.jsx) (`Stack.Protected`).
They only shape the UI; the backend still checks every request by role.

### Opened from the website inside the app

A few things use the website page inside the app (already signed in, see
[`WebsiteScreen`](src/screens/shared/WebsiteScreen.jsx)):

- **Video / voice calls** in a consultation (WebRTC needs a browser engine; this works in Expo Go).
- Rarely changed settings: doctor availability, lab test prices and hours, ambulance vehicles and documents, store details, and the full admin panel (store / lab approval with map pins, service areas, payouts…).

These need `EXPO_PUBLIC_WEBSITE_URL`, and video calls need the website on **HTTPS**.

## Run on your phone

1. Start the backend (see the root README) and find your computer's LAN IP
   (`ipconfig` → IPv4 address). Phone and computer must be on the same Wi-Fi,
   and Windows Firewall must allow Node on port 5000.
2. Configure and start the app:

   ```bash
   cd Mobile
   cp .env.example .env     # set EXPO_PUBLIC_API_BASE_URL=http://<LAN-IP>:5000/api
   npm install
   npx expo start
   ```

3. Scan the QR code with **Expo Go** (Android) or the Camera app (iOS).

Everything runs in Expo Go, including payments: Razorpay Checkout opens in a
WebView (the same `checkout.js` the website uses) and UPI apps open from it.

## Build an APK to share

```bash
npx eas-cli@latest build --platform android --profile preview
```

For release builds the API must be on **HTTPS** (Android blocks plain `http://`
in release apps). Set `EXPO_PUBLIC_API_BASE_URL` to the deployed API, e.g.
`https://api.example.com/api`.

## Folder structure

```
src/
├── app/                     # routes only (Expo Router): each file is a screen
│   ├── _layout.jsx          # fonts, splash, providers, role guards
│   ├── index.jsx            # redirects to the signed-in role's section
│   ├── (auth)/              # login, register, forgot-password, admin-login
│   └── <section>/           # patient, doctor, store, delivery, lab, ambulance, admin
│       ├── _layout.jsx      # stack: tabs + detail screens sliding on top
│       └── (tabs)/          # the bottom-tab screens of that role
├── screens/                 # screen components by role (patient/, doctor/, store/, …, shared/)
├── components/
│   ├── ui/                  # design system: Button, Card, TextField, ScreenHeader, Tabs, States…
│   ├── navigation/          # animated tab bar, role tabs/stack
│   ├── patient/ home/ map/  # feature components (medicine card, cart bar, Leaflet map…)
├── api/client.js            # fetch + Bearer token (same contract as the website)
├── context/                 # Auth (token in SecureStore), Cart, Location
├── payments/                # Razorpay Checkout in a WebView + verify
├── realtime/                # Socket.IO connection and hooks
├── hooks/                   # useApi (load/refresh/poll), useLiveLocation
├── navigation/              # role → section, tabs per role, notification links
├── utils/                   # formatting, statuses, file upload/download
├── data/                    # static copy (hero slides, services)
└── test/                    # Jest tests, fixtures and a fake API
```

## Design

The look follows the website: Plus Jakarta Sans, the indigo → blue → cyan brand
gradient, rounded cards and the same animations (fade-up reveals, floating
blobs, float, ping, gradient text). Each role has its own accent colour.
Animations run on the native thread with Reanimated and turn off when the
phone's "reduce motion" setting is on. Taps give a light haptic and a press-in
spring instead of the website's hover effects. Maps are OpenStreetMap + Leaflet
(free, no API key), like the website.

## Checks

```bash
npm test               # Jest: every screen renders with sample API data, sign-in and role guards
npx expo lint          # ESLint (expo config)
npx expo-doctor        # dependency and config checks
npx expo export --platform android   # confirms the app bundles
```

## Push notifications (app closed)

Every notification the backend creates (order updates, new bookings, SOS
offers…) is also pushed to the phone through Expo's free push service, next to
the website's browser push. Tapping it opens the right screen. The backend side
is additive (`Backend/utils/mobilePush.js`, `/api/notifications/mobile-push/*`)
and does not change the website.

Pushes need an **installed build** of the app; Expo Go on Android cannot receive
them (since SDK 53), so in Expo Go the app silently uses in-app notifications.
One-time setup, all free:

1. `npx eas-cli@latest login` (free Expo account), then `npx eas-cli@latest init`
   in `Mobile/` — this adds the project id to `app.json`.
2. Android: create a free Firebase project, add an Android app with package
   `com.healthsaathi.app`, download `google-services.json` into `Mobile/`, set
   `"android": { "googleServicesFile": "./google-services.json" }` in `app.json`,
   and upload the FCM V1 service-account key with `npx eas-cli@latest credentials`.
3. Build: `npx eas-cli@latest build --platform android --profile preview`.

## App icon and splash

The icon (white heart with a medical plus on the brand gradient), Android adaptive icon,
splash image and favicon in `assets/` are made by `scripts/make_icons.py`. To change the
design, edit the script and run `python scripts/make_icons.py assets` (needs `pip install pillow`).

## Not in the app yet

- Password reset links in emails open the website's reset page.
