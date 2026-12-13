# CLAUDE.md — Project Engineering Guide & Spec-Driven TDD Contract

> **Project:** Event Ticket Booking System (Incubyte TDD Kata)  
> **Primary Requirements Reference:** [requirements.md](./requirements.md)  
> **Formal API & Domain Specification:** [specs/SPEC.md](./specs/SPEC.md)  
> **AI Conversation Logs:** [prompts/](./prompts/)

---

## 1. Project Purpose & Scope

Build a full-stack, single-page **Event Ticket Booking System** where:
- **Regular Users** can register, log in, browse upcoming events, search/filter events (name, venue, category, date range, price range), book tickets atomically, view only their own bookings, and cancel eligible bookings before event start.
- **Admins** can log in, create events, update event details, delete eligible events, and add seats (`$inc`) to existing events.

### Explicit Non-Goals (Out of Scope — `requirements.md` §13)
Do **not** implement: payment gateways, refund processing, QR tickets/scanning, email/SMS notifications, numbered seat maps, organizer multi-tenancy, reviews/ratings/social feeds, or AI chatbots.

---

## 2. Technology Stack

- **Frontend:** React + TypeScript + Vite + Tailwind CSS v4 (`frontend/`)
- **Backend:** Node.js + Express + TypeScript (`backend/`)
- **Database:** MongoDB 9.0 + Mongoose (persistent DB required; never in-memory-only for production)
- **Auth & Security:** JWT (`Authorization: Bearer <token>`), `bcryptjs` password hashing, Zod request validation
- **Testing:** Vitest + Supertest against a real isolated MongoDB test database (`event_booking_test`), plus Vitest + React Testing Library on frontend

---

## 3. Mandatory Engineering Methodology

### 3.1 Spec-Driven Development (SDD)
1. **Spec before code:** Before implementing any phase or endpoint, confirm and update [specs/SPEC.md](./specs/SPEC.md) with exact schemas, request/response envelopes, error codes, and edge cases.
2. **Single source of truth:** All backend validators, services, controllers, and frontend API clients must match `specs/SPEC.md`.
3. **Traceability:** Every requirement in `requirements.md` and every rule `BR-01`–`BR-14` maps to explicit endpoints, tests, and acceptance criteria.

### 3.2 Test-Driven Development (TDD — Red → Green → Refactor)
1. **Red:** Write failing unit/integration/concurrency tests expressing the spec behavior first. Run the test suite and confirm it fails for the expected reason.
2. **Green:** Write the minimal production code needed to pass the tests.
3. **Refactor:** Clean up duplication and structure while keeping all tests green.
4. **Commit cadence:** Commit per phase/feature with clear messages reflecting the TDD progress.

### 3.3 Human-in-the-Loop Phase Gate
After completing each phase:
- Summarize what was built and verified in that phase (with actual observed test/build command outputs).
- State clearly what is planned in the next phase.
- Wait for user confirmation before proceeding to the next phase.

---

## 4. Architecture & Separation of Responsibilities

```text
backend/src/
  config/       # Environment parsing, MongoDB connection
  models/       # Mongoose schemas & DB-level unique/query indexes
  validators/   # Zod request/query validation schemas
  middleware/   # authenticate (JWT), requireRole, validateRequest, errorHandler
  services/     # Pure/transactional business rules (booking, cancellation, events, auth)
  controllers/  # Thin HTTP adapters calling services
  routes/       # Express route bindings
  scripts/      # Controlled admin seed script
backend/tests/
  unit/         # Pure validation, price math, permission & eligibility unit tests
  integration/  # Real MongoDB + Supertest API & concurrency tests

frontend/src/
  api/          # Typed HTTP client & endpoint wrappers
  context/      # AuthContext (token + user role state)
  components/   # Reusable accessible UI components
  pages/        # Login, Register, EventsDashboard, MyBookings, AdminDashboard
```

**Rule:** Never put business logic, direct DB queries, or concurrency rules inside route files or React components.

---

## 5. Core Business Rules (`requirements.md` §8)

| ID | Rule | Verification Requirement |
|---|---|---|
| `BR-01` | Event codes are unique | Duplicate `eventCode` on create/update rejected (`409`); updating own unchanged code allowed |
| `BR-02` | Ticket quantity is a whole number | Decimals, strings, non-integers rejected (`400`) |
| `BR-03` | Minimum ticket quantity is 1 | Zero or negative ticket quantity rejected (`400`) |
| `BR-04` | Quantity cannot exceed available seats | Request rejected (`409`) and `seatsAvailable` unchanged |
| `BR-05` | Past/started events cannot be booked | Booking rejected (`409`) |
| `BR-06` | Successful booking creates a record | Persists `userId`, `eventId`, `tickets`, `totalPrice`, `bookedAt`, `status: 'confirmed'` |
| `BR-07` | Booking total uses booking-time ticket price | Updating `event.ticketPrice` later never mutates historical `booking.totalPrice` |
| `BR-08` | Only booking owner can cancel | Other users receive `403 Forbidden` |
| `BR-09` | Cancellation allowed only before event start | Late cancellation rejected (`409`) |
| `BR-10` | Booking cannot be cancelled twice | Second cancel rejected (`409`); seats never restored twice |
| `BR-11` | Successful cancellation restores seats | `seatsAvailable` increases by `booking.tickets` |
| `BR-12` | Admin-only event actions are protected | Regular user receives `403` on create/update/delete/add-seats |
| `BR-13` | Database is persistent | Data survives server/app restart |
| `BR-14` | Concurrent bookings cannot oversell | Atomic conditional MongoDB `$inc` prevents overselling under `Promise.all` |

---

## 6. Documented Decisions for Open Items (`requirements.md` §14)

1. **Admin provisioning:** Controlled seed script (`npm run seed:admin` reading `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`). Public `/api/auth/register` always creates `role: 'user'` and ignores any client-supplied `role`.
2. **Registration fields:** `name`, `email`, `password`.
3. **Event deletion policy:** Block destructive deletion (`409 Conflict`) if any booking exists for that event, preserving booking history and preventing broken references. Events with zero bookings are deleted cleanly.
4. **Timezone policy:** Store all `dateTime` and `bookedAt` fields in UTC ISO-8601 (`Date` in MongoDB); compare against `new Date()` UTC on the server; format in local timezone on the frontend.
5. **Money precision:** Store `ticketPriceCents` and `totalPriceCents` as integers internally in MongoDB to prevent floating-point drift; serialize `ticketPrice` and `totalPrice` in API responses as `cents / 100`.
6. **GET events protection:** `GET /api/events` and `GET /api/events/search` require valid JWT (`401` if missing/invalid), per `requirements.md` §4.2 & §7.
7. **JWT storage & expiry:** 24h JWT expiry (`JWT_EXPIRES_IN=24h`); frontend stores session in `localStorage` and clears session cleanly on `401` responses.

---

## 7. AI Transparency, Git & Conversation Logging Rules (`requirements.md` §11)

1. **Fresh Git Repository:** Initialized specifically for this kata; commit incrementally after Red-Green-Refactor cycles.
2. **AI Co-Author Trailer:** Every AI-assisted commit **must** end with two blank lines followed by:
   ```text


   Co-authored-by: Antigravity (Google Gemini) <ai@users.noreply.github.com>
   ```
3. **Mandatory `prompts/` Directory:** Every AI conversation session used during development must be saved/exported raw (unedited, non-summarized; only secrets/personal local paths redacted if needed) into `prompts/`.
4. **Mandatory `README.md` Section:** `README.md` must contain a section titled exactly `My AI Usage` accurately detailing tools used, what was reviewed/verified, and workflow reflections.

---

## 8. Phase Progress Tracker

- [x] **Phase 0 (Milestone 1):** Fresh repo, `CLAUDE.md`, `requirements.md`, `specs/SPEC.md`, `prompts/`, backend & frontend scaffolding *(completed)*
- [x] **Phase 1 (Milestone 2):** Authentication & Role-Based Authorization (TDD) *(completed)*
- [x] **Phase 2 (Milestone 3):** Event Management & Search (TDD) *(completed)*
- [x] **Phase 3 (Milestone 4):** Booking Engine & Concurrency Safety (TDD) *(completed)*
- [x] **Phase 4 (Milestone 5):** Booking History & Atomic Cancellation (TDD) *(completed)*
- [x] **Phase 5 (Milestone 6):** React + Tailwind SPA *(completed)*
- [x] **Phase 6 (Milestone 7):** Full Verification, Screenshots, Test Report, `README.md`, `prompts/` & Bundle Audit *(completed — automated browser screenshots pending Chrome remote debugging)*
