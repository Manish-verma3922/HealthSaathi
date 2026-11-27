# Health Saathi

Find doctors, request appointments, and order medicines from nearby pharmacies
with optional railway-station handover.

| Folder | Stack |
| --- | --- |
| [`Backend/`](Backend/README.md) | Node.js 20+ (ES modules), Express 5, MongoDB/Mongoose, JWT |
| [`Frontend/`](Frontend/README.md) | React 19, Vite, Tailwind CSS 4, React Router |
| [`Mobile/`](Mobile/README.md) | Expo SDK 58 (React Native), Expo Router, Reanimated — same API as the website |

## Run locally

```bash
# Terminal 1 – API on http://localhost:5000
cd Backend
cp .env.example .env      # then set MONGODB_URI and JWT_SECRET
npm install
npm run seed              # sample doctors, pharmacies, medicines, stations
npm run dev

# Terminal 2 – website on http://localhost:5173
cd Frontend
npm install
npm run dev
```

## Checks

```bash
cd Backend  && npm test                                          # unit tests
cd Backend  && TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test # + DB integration tests
cd Frontend && npm run lint && npm test && npm run build
```

## Deploying

**API** (Render, Railway, a VPS, etc.)

1. Set environment variables: `NODE_ENV=production`, `MONGODB_URI` (a managed
   database such as MongoDB Atlas, with the host's IPs allowed in Network
   Access), `JWT_SECRET` (48+ random bytes), `CLIENT_ORIGIN` (the exact
   deployed frontend URL), and `TRUST_PROXY=1` when behind the host's proxy.
2. Start command: `npm start`. Health check path: `/api/health`.
3. Run `npm run seed` once only if you want the sample catalogue.

The server refuses to start in production without `CLIENT_ORIGIN` or with a
local database URL, and shuts down gracefully on `SIGTERM`.

**Website** (Vercel, Netlify, Cloudflare Pages, etc.)

1. Build command `npm run build`, output directory `dist`.
2. Set `VITE_API_BASE_URL` to the deployed API, e.g. `https://api.example.com/api`.
3. Add a rewrite so every path serves `index.html` (single-page app routing).

Serve both over HTTPS.

## Before launch: legal pages

The Privacy Policy (`/privacy`) and Terms of Service (`/terms`) are drafts.
Fill in the company name, address, support email, Grievance Officer and court
city in `Frontend/src/data/legal.js` (the pages show a "Draft" notice until
then) and have a lawyer review both documents. If you change them in a way
users must accept again, update `version` there and `LEGAL_VERSION` in
`Backend/utils/auth.js`; sign-up records which version each user accepted.
