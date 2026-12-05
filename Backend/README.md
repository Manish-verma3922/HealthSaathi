# Health Saathi API

Node.js (ES modules), Express and MongoDB/Mongoose REST API following the
separated `routes/`, `controllers/` and `models/` structure in the FutureHealth
reference. `app.js` builds the Express app and `server.js` connects to MongoDB
and starts listening.
The API uses environment-configured JWT authentication and keeps the sample
catalogue clearly marked as demo data.

## Run locally

1. Install Node.js 20 or newer and run `npm install` in `Backend/`.
2. Copy `.env.example` to `.env`, set a private `JWT_SECRET` of at least 32
   characters, and configure `MONGODB_URI`.
3. Start a local MongoDB service or use a MongoDB deployment you control.
4. Run `npm run seed` to load the illustrative doctors, pharmacies, stations,
   and medicines.
5. Run `npm run dev`; the API listens on port 5000 by default.

Set `CLIENT_ORIGIN` to the exact frontend origin. For multiple origins, use a
comma-separated list. Never commit `.env` or use real patient/medical details
while testing the current prototype.

## API routes

All routes are prefixed with `/api`.

| Method | Route | Authentication | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | No | API and database readiness |
| POST | `/auth/register` | No | Create a patient, doctor, store, or delivery-partner account/profile |
| POST | `/auth/login` | No | Sign in with email or mobile and receive a bearer token |
| GET | `/auth/me` | Bearer token | Return the signed-in account and role profile |
| PATCH | `/auth/me` | Bearer token | Update the full name, profile photo and editable role-profile fields |
| PATCH | `/auth/password` | Bearer token | Change password; returns a new token and revokes older ones |
| POST | `/auth/logout` | Bearer token | Logout acknowledgement; the client must discard its token |
| GET | `/doctors` | No | Search/filter listed doctors |
| GET | `/doctors/:doctorId` | No | Read one listed doctor |
| GET | `/medicines` | No | Search/filter active medicine listings |
| GET | `/medicines/categories` | No | Return catalogue categories |
| GET | `/medicines/:medicineId` | No | Read one active medicine; optional coordinates return distance only when pharmacy GPS is configured |
| GET | `/pharmacies` | No | List active pharmacies, optionally by `stationId` |
| GET | `/pilot-stations` | No | List supported handover stations |
| GET | `/location/reverse` | No | Coordinates → place name (OpenStreetMap, cached, 20/min per IP) |
| GET | `/location/search?q=` | No | Pincode, area or city → up to five places in India |
| GET | `/service-areas` | No | Cities we deliver to |
| GET | `/service-areas/check` | No | Whether `latitude`/`longitude` is inside a service area |
| GET | `/medicines/:medicineId/availability` | No | In-stock pharmacies for the same medicine, nearest first |
| GET | `/orders/:orderId/tracking` | Patient token | Order, delivery code, rider position and road route |
| GET · PATCH | `/store/pharmacy` | Store token | Read the linked pharmacy; update its phone and address |
| GET · POST | `/store/medicines` | Store token | List or add the pharmacy's medicines |
| PATCH | `/store/medicines/:medicineId` | Store token | Edit details, price, photo, or hide/show (`isActive`) |
| PATCH | `/store/medicines/:medicineId/stock` | Store token | Add or remove stock, e.g. `{ "change": 10 }` (never below 0) |
| GET | `/store/orders` | Store token | Orders for the store owner's pharmacy (`?status=`) |
| PATCH | `/store/orders/:orderId/accept` · `reject` | Store token | Accept, or reject and release stock |
| GET | `/store/orders/:orderId/tracking` | Store token | Map data for one of the store's orders |
| GET · PATCH | `/delivery/status` · `/delivery/availability` | Rider token | Read status; go online or offline |
| POST | `/delivery/location` | Rider token | Report the rider's live position |
| GET | `/delivery/orders/available` | Rider token | Accepted orders within 10 km, nearest store first |
| GET | `/delivery/orders/mine` | Rider token | The rider's current and past deliveries |
| PATCH | `/delivery/orders/:orderId/accept` · `pickup` · `deliver` | Rider token | Take an order, confirm pickup, finish with the customer's 4-digit code |
| GET | `/delivery/orders/:orderId/tracking` | Rider token | Map data and customer contact for the rider's order |
| POST | `/appointments` | Patient token | Submit an appointment request |
| GET | `/appointments` | Patient token | List the signed-in patient's appointment requests |
| PATCH | `/appointments/:appointmentId/cancel` | Patient token | Cancel an unpaid, requested or confirmed appointment (paid fees are refunded) |
| POST | `/appointments/:appointmentId/payment` · `/payment/verify` | Patient token | Reopen checkout for an unpaid consultation · confirm a Razorpay payment |
| GET | `/appointments/:appointmentId/prescription/pharmacies?latitude=&longitude=` | Patient token | Nearby pharmacies stocking the medicines from the doctor's e-prescription |
| POST | `/orders` | Patient token | Save an order request from one pharmacy |
| GET | `/orders` | Patient token | List the signed-in patient's order requests |
| GET | `/orders/:orderId` | Patient token | Read one of the signed-in patient's orders |
| PATCH | `/orders/:orderId/cancel` | Patient token | Cancel an order that is still requested |

Catalogue query parameters include `search`, `category`, `storeId`,
`maxPrice`, `maxDistance`, `inStock`, `latitude`/`longitude`,
`specialization`, and `sortBy`.

Registration identity fields (`fullName`, `email`, `mobile`, `password`, and
`role`) are top-level JSON fields. Role-specific fields go inside `profile`.
Listing, verification and demo flags are ignored, so new doctor and store
profiles stay unlisted until reviewed. For example, a patient profile contains `address`, `city`, `state`, and
`pincode`; a doctor profile contains `registrationNumber`, `specialization`,
`qualification`, `experience`, `clinicName`, `clinicAddress`, and
`consultationFee`.

Send protected requests with `Authorization: Bearer <token>`. Placing an order
reserves its stock (cancelling or rejecting releases it); payment, prescription
review, delivery and appointment flows are described in the sections below. The
logout route is stateless: the client discards its token, and changing or
resetting the password revokes every older token.

## Current limitations

- Seeded doctor, pharmacy, medicine, lab and station data is illustrative only;
  do not seed it into a production database.
- New doctor, store, lab, rider and ambulance accounts stay hidden until an
  admin approves them. The admin checks licences and documents by hand; nothing
  is verified against a government registry.
- Online payments all reach the platform's Razorpay account. Partners are paid
  by bank transfer that an admin records (`POST /admin/payouts`); there is no
  automatic split (Razorpay Route). Riders' cash handovers are recorded by an
  admin (see *Rider cash* below), not collected through the app.
- Routes, addresses and nearby hospitals use the free public OSRM, Nominatim
  and Overpass servers, which are rate-limited. Use your own or a paid provider
  before heavy use.
- The AI assistant gives general guidance only and is not a substitute for a
  doctor. Without `ANTHROPIC_API_KEY` it uses its own small trained model.
- The Privacy Policy and Terms of Service are drafts until the business details
  in `Frontend/src/data/legal.js` are filled in and a lawyer has reviewed them.

## Sign-up email verification (OTP)

Every new account, whatever its role, must prove its email address with a
6-digit code before it is created (only `SIGNUP_VERIFICATION=off` turns this off). Mobile numbers are not
verified.

1. `POST /auth/otp/send` with `{ email }`. Codes expire after 10 minutes;
   one code per minute and five per hour per address, plus a per-IP limit.
   Registered addresses are refused.
2. `POST /auth/otp/verify` with `{ email, code }` returns a
   `verificationToken` valid for 30 minutes. Five wrong tries cancel the code.
3. `POST /auth/register` with `verification: { email: <token> }`. The token
   only works for the exact address it was issued for.

Codes are emailed through Resend; in development, codes that cannot be
delivered are printed in the backend terminal. Only keyed hashes are stored.

## Prescriptions

Medicines marked `prescriptionRequired` can be ordered only with a
prescription the patient uploaded:

1. `POST /prescriptions` (patient) with `{ fileName, data }`, where `data` is
   the file in base64 (a `data:` URL is fine). JPG, PNG and PDF up to 5 MB are
   accepted; the type is checked from the file's bytes, not its name. Files are
   stored in the MongoDB GridFS bucket `prescriptions`.
2. `POST /orders` with `prescriptionId`. The order's `prescriptionReview.status`
   starts as `pending`.
3. The pharmacy opens `GET /prescriptions/:id/file` and accepts the order
   (review becomes `approved`) or rejects it (`rejected`).

Only the patient, the pharmacy that received an order with the prescription,
and admins can open the file; anyone else gets 404.

## Payments

Customers choose **cash on delivery** or **online payment through Razorpay**
(`paymentMethod: "cod" | "online"` on `POST /orders`).

- **Cash on delivery** orders go straight to the pharmacy. The rider must send
  `cashCollected: true` with the delivery code, which marks the order paid.
- **Online** orders start as `payment_pending` and stay hidden from the
  pharmacy until paid. `POST /orders` returns `checkout` details for Razorpay
  Checkout; the browser then calls `POST /orders/:id/payment/verify` with
  Razorpay's `razorpayOrderId`, `razorpayPaymentId` and `signature`, which the
  API checks with HMAC-SHA256. `POST /orders/:id/payment` reopens checkout.
- The webhook `POST /payments/razorpay/webhook` (signed with
  `RAZORPAY_WEBHOOK_SECRET`) confirms payments even if the browser closes, and
  records completed refunds.
- Unpaid online orders expire after 30 minutes and release their stock.
- Rejected or cancelled paid orders are refunded automatically
  (`paymentStatus`: `refund_pending` → `refunded`, or `refund_failed` for
  manual follow-up).
- `GET /payments/config` tells the website which methods are available. Online
  payment is off until `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set.

## Doctors and appointments

Doctors set weekly consulting hours in Indian Standard Time; patients can book
only a free slot inside those hours, up to 30 days ahead. A database index
guarantees one open booking per doctor per slot.

| Method | Route | Authentication | Purpose |
| --- | --- | --- | --- |
| GET | `/doctors/:doctorId/slots?date=YYYY-MM-DD` | No | The doctor's slots that day, each with `isAvailable` |
| GET · PUT | `/doctor/availability` | Doctor token | Read or replace `{ slotMinutes, weekly: [{ day, start, end }] }` (day 0 = Sunday) |
| GET | `/doctor/appointments?status=&from=&to=` | Doctor token | The doctor's appointments with patient contact |
| PATCH | `/doctor/appointments/:id/confirm` · `reject` | Doctor token | Answer a request (`reject` takes an optional `reason`) |
| PATCH | `/doctor/appointments/:id/cancel` | Doctor token | Cancel a confirmed visit; `reason` is required |
| PATCH | `/doctor/appointments/:id/complete` | Doctor token | Complete it with optional advice (`note`) and an e-prescription (`prescription`, see below) |

### Consultation fees

- **Online** consultations (booked or "Consult now") with a fee are paid through
  Razorpay first. They start as `payment_pending`, hold the slot for 15 minutes
  (10 for "Consult now") and stay hidden from the doctor until paid. The
  response to `POST /appointments` or `/appointments/instant` includes a
  `checkout` object, the same as for orders. The shared webhook confirms these
  payments too.
- An instant request's 3-minute reply window starts once it is paid; if the
  doctor went offline meanwhile, the payment is refunded at once.
- Paid fees are refunded when the doctor declines or cancels, the patient
  cancels, or an instant request expires.
- **In-person** visits, free doctors, and setups without Razorpay keys use
  `paymentMethod: "direct"`: the patient pays the doctor directly.

### E-prescriptions

`PATCH /doctor/appointments/:id/complete` accepts

```json
{
  "note": "Drink warm water, rest for 3 days",
  "prescription": {
    "diagnosis": "Acute pharyngitis",
    "items": [{ "name": "Paracetamol 650", "dosage": "1 tablet", "frequency": "1-0-1", "durationDays": 3, "instructions": "After food" }],
    "followUpOn": "2026-11-05"
  }
}
```

The API renders an A4 PDF (doctor's registration number, patient details,
medicines, advice, follow-up) with `pdfkit` and stores it as a `Prescription`
owned by the patient (`source: "doctor"`). The patient downloads it from
`GET /prescriptions/:id/file` (the issuing doctor can too) and can attach it to
a medicine order like an uploaded prescription. The pharmacies endpoint above
matches each prescribed name to in-stock catalogue medicines by drug name and
strength, best coverage and nearest first.

## Delivery charges, receipts and rescheduling

- Orders store `subtotal` (medicines), `deliveryFee` and `total`. Customers pay
  `DELIVERY_FEE` (default ₹30) unless the subtotal reaches `FREE_DELIVERY_ABOVE`
  (default ₹499). Online payments, refunds and cash collection use `total`;
  the pharmacy's earnings use `subtotal`; delivery fees count as platform income.
- `GET /orders/:id/receipt` (patient) returns a PDF receipt once the order is paid or placed.
- `PATCH /appointments/:id/reschedule { scheduledAt }` (patient) moves a booked
  appointment to another free slot up to 1 hour before the visit, at most twice.
  The appointment goes back to `requested` for the doctor to confirm.
- Doctors can add `about` and `languages` to their profile (`PATCH /auth/me`);
  `GET /doctors/:id` returns them with weekly hours for the public profile page.

## Family, health records and reviews

| Method | Route | Authentication | Purpose |
| --- | --- | --- | --- |
| GET · POST | `/family` | Patient token | List or add family members (up to 10) |
| PATCH · DELETE | `/family/:memberId` | Patient token | Edit or remove a member (past bookings keep their name) |
| GET | `/health-records?member=` | Patient token | Health profile, consultations with prescriptions, reports |
| PATCH | `/health-records/profile?member=` | Patient token | Blood group, height, weight, allergies, conditions, medicines, emergency contact |
| POST | `/health-records/records` | Patient token | Upload a report `{ member, title, category, recordDate, fileName, data }` |
| GET · DELETE | `/health-records/records/:id[/file]` | Patient token | Open or delete a report |
| GET | `/consultations/:id/health` | Doctor token | That patient's health summary and reports (confirmed/completed visits only) |
| GET | `/reviews?targetType=&target=&page=` | No | Reviews and rating breakdown of a doctor, pharmacy or medicine |
| GET · PUT | `/reviews/mine` · `/reviews` | Patient token | Own review / create or edit it (only after a completed consultation or delivered order) |

`POST /appointments`, `/appointments/instant` and `/orders` accept `memberId` to
book or order for a family member. The doctor sees the member's name, age,
allergies and conditions on the dashboard and in the consultation room.

## Reminders, live updates and push

- A job runs every minute: confirmed appointments get a reminder the day before
  (email + in-app) and 15 minutes before (patient and doctor).
- Socket.IO runs on the API's port. Browsers sign in with their JWT, join
  `user:<id>` and, after a permission check, `appointment:<id>` / `order:<id>`.
  Events (`notification:new`, `consultation:message|read|call|signal`,
  `order:location`) tell the page to fetch fresh data at once; polling remains
  as a slower fallback. Running several API instances needs a Socket.IO adapter
  (e.g. Redis).
- Browser push (Web Push) is on when `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`
  are set; the bell's "Turn on browser alerts" subscribes the browser.

## Earnings and payouts

`GET /earnings/me?period=7d|30d|90d|all` (doctor, store, rider) returns totals,
line items, payouts and the balance due. Doctors keep the fee minus
`DOCTOR_COMMISSION_PERCENT`; stores keep the order subtotal minus
`STORE_COMMISSION_PERCENT`; riders earn `RIDER_PAY_PER_DELIVERY` per delivery.
Admins see platform income and every partner's balance at `GET /admin/earnings`
and record bank transfers with `POST /admin/payouts { userId, amount, reference }`.
Rates are read when the page loads, so changing them also changes past figures.

**Rider cash.** Cash a rider collects on cash-on-delivery orders belongs to the
platform. `GET /earnings/me` (rider) and `GET /delivery/status` return
`cash: { collected, deposited, inHand, limit, overLimit }`. When the rider hands
cash over, an admin records it with `POST /admin/cash-deposits { userId, amount, reference }`
(never more than the rider holds). A rider holding `RIDER_CASH_LIMIT` (default
₹5000, `0` = no limit) or more gets only prepaid orders, both automatically and
when accepting, until the handover is recorded. `GET /admin/earnings` shows
`cashWithRiders` and each rider's `cashInHand`.

## Admin

Admins cannot register through the website. Create one from `Backend/`:

```bash
npm run create-admin -- --email you@example.com --name "Your Name" --mobile 9876543210
```

The command asks for the password without showing it. Admin routes live under
`/api/admin` (admin token only):

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/admin/overview` | Counts of users, orders and pending verifications |
| GET · PATCH | `/admin/doctors` · `/admin/doctors/:doctorId/listing` | Review doctors; list or unlist (`{ isListed }`) |
| GET · PATCH · DELETE | `/admin/reviews` · `/admin/reviews/:id/hidden` · `/admin/reviews/:id` | Moderate reviews |
| GET · POST | `/admin/earnings` · `/admin/payouts` | Platform income, partner balances, record payouts |
| GET | `/admin/stores?status=pending\|approved` | Store registrations with their linked pharmacy |
| POST | `/admin/stores/:storeId/approve` | Verify a store and place its pharmacy at `{ latitude, longitude, address }` (must be inside a service area) |
| PATCH | `/admin/stores/:storeId/suspend` | Hide a store from customers |
| GET · PATCH | `/admin/riders` · `/admin/riders/:riderId/approval` | Approve or suspend delivery partners (`{ isApproved }`); unapproved riders cannot go online |
| GET · POST · PATCH | `/admin/service-areas` · `/admin/service-areas/:areaId` | Add cities, change radius, pause or resume |
| GET | `/admin/orders?status=` | All orders |
| GET · PATCH | `/admin/users?role=&search=` · `/admin/users/:userId/active` | Find users; block or unblock (`{ isActive }`) |

## Delivery flow

`requested` → store accepts → `accepted` → a nearby online rider accepts →
`assigned` → rider confirms pickup → `picked_up` → rider enters the patient's
4-digit code → `delivered`. Stores may reject a `requested` order (stock is
released); patients may cancel until the store accepts. Orders are accepted
only when the delivery point and the pharmacy are in the same service area.

Routes come from the public OSRM demo server and addresses from OpenStreetMap
Nominatim, both cached and rate-limited. Set `OSRM_URL` / `NOMINATIM_URL` to
your own or a paid provider before heavy production use. Rider positions are
polled every 10–15 seconds.

`npm run seed` creates demo store logins (`store.<key>@demo.healthsaathi.in`)
and riders (`rider.gorakhpur@…`, `rider.lucknow@…`) with password
`SEED_DEMO_PASSWORD` (default `HealthSaathi@123`). Do not seed demo accounts
into a production database.
