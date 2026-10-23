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
| PATCH | `/appointments/:appointmentId/cancel` | Patient token | Cancel a requested or confirmed appointment |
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

Send protected requests with `Authorization: Bearer <token>`. The order API
stores a **request** with unpaid status and reserves the ordered stock
(cancelling releases it); it does not charge a customer or confirm pharmacy
fulfilment. Prescription-required medicines are
rejected because secure upload and professional prescription verification are
not implemented. Appointment requests also remain unconfirmed until a future
doctor/staff workflow is added. The logout route is stateless and does not
revoke already-issued tokens.

## Current limitations

- Seeded doctor, pharmacy, medicine, and station data is illustrative only.
- New doctor/store profiles are not publicly listed or license-verified by
  default. Review and verification/admin workflows are still required.
- Payments, live inventory reservation, prescription upload/verification,
  delivery assignment/tracking, and AI assistant integration are not included.

## Sign-up verification (OTP)

Every new account must prove its email address and mobile number with a
6-digit code (set `SIGNUP_VERIFICATION` to change which channels are needed).

1. `POST /auth/otp/send` with `{ channel: "email" | "mobile", target }`. Codes
   expire after 10 minutes; one code per minute and five per hour per address,
   plus a per-IP limit. Registered addresses are refused.
2. `POST /auth/otp/verify` with `{ channel, target, code }` returns a
   `verificationToken` valid for 30 minutes. Five wrong tries cancel the code.
3. `POST /auth/register` with `verification: { email, mobile }` set to those
   tokens. Each token only works for the exact address it was issued for.

Email codes go through Resend. SMS codes go through MSG91 once
`MSG91_AUTH_KEY` and `MSG91_OTP_TEMPLATE_ID` are set; until then development
prints them in the backend terminal. Only keyed hashes of codes are stored.
`GET /auth/otp/config` tells the website which channels are required.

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
| PATCH | `/doctor/appointments/:id/complete` | Doctor token | After the visit time, complete it with optional advice (`note`) shown to the patient |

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
