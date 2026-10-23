# Health Saathi frontend

## Run locally

1. Start the API from `../Backend/` using the instructions in
   [`../Backend/README.md`](../Backend/README.md).
2. Install frontend dependencies with `npm install`.
3. Copy `.env.example` to `.env` if the backend is not running at the default
   API URL, and set `VITE_API_BASE_URL`.
4. Run `npm run dev`.

Authentication, doctor and medicine directories, pharmacy discovery,
appointment requests, order requests, and the account pages (`/profile`,
`/my-orders`, `/my-appointments`) use the backend API. Browser location is
optional; coordinates stay in browser storage and are sent only with nearby
catalogue requests. Seeded records are illustrative and requests do not
confirm appointments, payments, inventory, or fulfilment.

Run `npm test`, `npm run lint`, and `npm run build` to validate the frontend.
