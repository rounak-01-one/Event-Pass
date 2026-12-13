# Event Ticket Booking System (EventPass)

A full-stack, single-page **Event Ticket Booking System** built using **Spec-Driven Development (SDD)** and **Test-Driven Development (TDD)** for the Incubyte TDD Kata.

---

## Features

- **Authentication & RBAC:** User registration, JWT login, `bcryptjs` password hashing, and backend-enforced `user` / `admin` role authorization. Public registration always assigns `role: 'user'`; admin accounts are created via a controlled seed script.
- **Event Management (Admin):** Create, update, delete events, and incrementally add available seats (`$inc`). Unique `eventCode` enforced at both application and MongoDB index levels.
- **Upcoming Event Discovery & Search:** Backend-driven filtering by `name`, `venue`, `category`, date range (`startDate`, `endDate`), and price range (`minPrice`, `maxPrice`). Past events are excluded from upcoming listings.
- **Concurrency-Safe Ticket Booking:** Atomic conditional MongoDB updates prevent overselling under simultaneous requests, preserve booking-time `totalPrice` snapshots, and roll back seats if booking persistence fails.
- **Booking History & Atomic Cancellation:** Users view only their own bookings and can cancel eligible upcoming bookings exactly once, atomically restoring seats without double-counting.
- **Responsive React + Tailwind SPA:** Clean, accessible screens for Login, Register, Events Dashboard, Booking Modal, My Bookings, and Admin Event Management.

---

## Architecture & Engineering Docs

- [requirements.md](./requirements.md) — Assessment requirements breakdown
- [CLAUDE.md](./CLAUDE.md) — SDD + TDD engineering contract, business rules (`BR-01`–`BR-14`), and Section 14 decisions
- [specs/SPEC.md](./specs/SPEC.md) — Formal REST API & Mongoose schema specification
- [TEST-REPORT.md](./TEST-REPORT.md) — Actual test execution & coverage report
- [SECURITY-AUDIT.md](./SECURITY-AUDIT.md) — 30-point security audit & pre-deployment checklist
- [prompts/](./prompts/) — Raw exported AI conversation transcripts

### Documented Decisions (Requirements §14)
1. **Admin provisioning:** Controlled CLI seed (`npm run seed:admin` in `backend/`) via `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
2. **Delete event with bookings:** Blocked with `409 Conflict` (`EVENT_HAS_BOOKINGS`) if any booking exists for the event, preserving historical booking records.
3. **Money precision:** Ticket prices and booking totals are stored in integer minor units (`ticketPriceCents`, `totalPriceCents`) and serialized as `cents / 100` to avoid floating-point rounding drift.
4. **Timezone policy:** Stored in UTC (`Date` / ISO-8601), compared against server UTC `new Date()`, and formatted in local browser time on the frontend.
5. **Protected GET event routes:** `GET /api/events` and `GET /api/events/search` require a valid JWT (`401` when unauthenticated).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7, Vitest, React Testing Library
- **Backend:** Node.js, Express 4, TypeScript, Mongoose 8, Zod, `jsonwebtoken`, `bcryptjs`, Vitest, Supertest
- **Database:** MongoDB 9.0 (persistent local/cloud database)

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js `>= 20` (verified on `v24.21.0`)
- npm `>= 10` (verified on `11.19.0`)
- MongoDB running on `127.0.0.1:27017` (or a reachable MongoDB URI)

### 1. Environment Variables
Copy `.env.example` values into `backend/.env` and `frontend/.env` (never commit `.env` files):

**`backend/.env`**
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/event_booking_dev
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/event_booking_test
JWT_SECRET=replace-with-a-strong-random-secret-at-least-32-chars
JWT_EXPIRES_IN=24h
CORS_ORIGIN=http://localhost:5173
ADMIN_NAME=System Admin
ADMIN_EMAIL=admin@eventpass.dev
ADMIN_PASSWORD=ReplaceWithStrongAdminPassword123!
```

**`frontend/.env`**
```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_CURRENCY_SYMBOL=₹
```

### 2. Install Dependencies & Seed Admin
```bash
# Backend
cd backend
npm install
npm run seed:admin

# Frontend
cd ../frontend
npm install
```

### 3. Run Development Servers
```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

### 4. Run Lint, Tests & Production Builds
```bash
# Backend checks (requires MongoDB running on MONGODB_TEST_URI)
cd backend
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build

# Frontend checks & build
cd ../frontend
npm run lint
npm run typecheck
npm test
npm run build
```

### 5. CI Pipeline
GitHub Actions ([.github/workflows/ci.yml](./.github/workflows/ci.yml)) runs `backend-ci` (with a `mongo:8.0` service container) and `frontend-ci` in parallel on every push and pull request (`lint`, `typecheck`, automated tests with coverage, and production builds).

---

## REST API Reference

All responses follow `{ "success": true, "data": ... }` or `{ "success": false, "error": { "code": "...", "message": "..." } }`.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a regular user (`role: "user"`) |
| `POST` | `/api/auth/login` | Public | Authenticate and issue JWT |
| `POST` | `/api/events` | Admin | Create an event (`eventCode` must be unique) |
| `GET` | `/api/events` | Protected | List upcoming events (`dateTime > now`) |
| `GET` | `/api/events/search` | Protected | Filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete event (blocked with `409` if bookings exist) |
| `POST` | `/api/events/:id/add-seats` | Admin | Increment `seatsAvailable` by `{ "seats": number }` |
| `POST` | `/api/events/:id/book` | Protected | Atomically book `{ "tickets": number }` |
| `GET` | `/api/bookings/me` | Protected | Fetch current authenticated user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Owner | Atomically cancel own upcoming booking & restore seats |

### Example Requests

**1. Register (`POST /api/auth/register`)**
```json
// Request
{ "name": "Alice Johnson", "email": "alice@example.com", "password": "Password123!" }

// Response (201 Created)
{
  "success": true,
  "data": {
    "user": {
      "id": "675...",
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "role": "user",
      "createdAt": "2026-12-13T10:15:00.000Z"
    }
  }
}
```

**2. Login (`POST /api/auth/login`)**
```json
// Request
{ "email": "alice@example.com", "password": "Password123!" }

// Response (200 OK)
{
  "success": true,
  "data": {
    "token": "<jwt-token>",
    "user": { "id": "675...", "name": "Alice Johnson", "email": "alice@example.com", "role": "user" }
  }
}
```

**3. Create Event — Admin Only (`POST /api/events`)**
```json
// Request (Authorization: Bearer <admin-jwt>)
{
  "eventCode": "ROCK-2027",
  "name": "Indie Rock Night",
  "venue": "Mumbai Arena",
  "category": "Concert",
  "dateTime": "2027-01-15T18:30:00.000Z",
  "ticketPrice": 799,
  "seatsAvailable": 120
}

// Response (201 Created)
{
  "success": true,
  "data": {
    "event": {
      "id": "675...",
      "eventCode": "ROCK-2027",
      "name": "Indie Rock Night",
      "venue": "Mumbai Arena",
      "category": "Concert",
      "dateTime": "2027-01-15T18:30:00.000Z",
      "ticketPrice": 799,
      "seatsAvailable": 120
    }
  }
}
```

**4. Search Upcoming Events (`GET /api/events/search?venue=Mumbai&category=Concert&maxPrice=1000`)**
```json
// Response (200 OK)
{
  "success": true,
  "data": {
    "events": [
      {
        "id": "675...",
        "eventCode": "ROCK-2027",
        "name": "Indie Rock Night",
        "venue": "Mumbai Arena",
        "category": "Concert",
        "dateTime": "2027-01-15T18:30:00.000Z",
        "ticketPrice": 799,
        "seatsAvailable": 120
      }
    ]
  }
}
```

**5. Book Tickets (`POST /api/events/:id/book`)**
```json
// Request (Authorization: Bearer <user-jwt>)
{ "tickets": 2 }

// Response (201 Created)
{
  "success": true,
  "data": {
    "booking": {
      "id": "675...",
      "userId": "675...",
      "eventId": "675...",
      "tickets": 2,
      "totalPrice": 1598,
      "bookedAt": "2026-12-13T10:30:00.000Z",
      "status": "confirmed"
    },
    "seatsAvailable": 118
  }
}
```

**6. Cancel Booking (`POST /api/bookings/:id/cancel`)**
```json
// Response (200 OK)
{
  "success": true,
  "data": {
    "booking": {
      "id": "675...",
      "status": "cancelled",
      "tickets": 2,
      "totalPrice": 1598
    },
    "seatsAvailable": 120
  }
}
```

---

## Application Screenshots

### Login Screen
![Login Screen](./docs/screenshots/login.png)

### Upcoming Events Dashboard & Multi-Filter Search
![Upcoming Events Dashboard](./docs/screenshots/events-dashboard.png)

### Ticket Booking Modal (Live Total Calculation)
![Booking Modal](./docs/screenshots/booking-modal.png)

### My Bookings & Cancellation
![My Bookings Page](./docs/screenshots/my-bookings.png)

### Admin Event Management Panel
![Admin Panel](./docs/screenshots/admin-panel.png)

---

## My AI Usage

### AI Tools Used
- **Antigravity IDE with Google Gemini** (configured Gemini model) was used as the engineering pair-programmer across planning, Spec-Driven Development, Test-Driven Development, implementation, and documentation.

### How AI Was Used
- **Requirements Analysis & SDD:** Parsed `requirements.md`, clarified open specification items (Section 14), and produced `CLAUDE.md` and `specs/SPEC.md` before writing production code.
- **TDD & Code Generation:** Generated Red-stage unit/integration/concurrency tests first for each phase (`auth`, `events`, `booking`, `cancellation`, and React pages), followed by minimal Green implementations and refactoring.
- **Debugging & Verification:** Resolved npm registry `rollup@4.71.0` 404 resolution by switching to `vite@8.4.2` / `vitest@5.1.2` and `bcryptjs`; fixed Express v5 `req.params` strict TypeScript narrowing, Zod transform typing in `validateQuery`, and Vite `ImportMeta.env` types.
- **Documentation & Logging:** Maintained phase-by-phase Git commits with `Co-authored-by` trailers, wrote `TEST-REPORT.md` from observed Vitest/v8 outputs, and archived the raw session transcript in `prompts/`.

### Developer Review & Verification
- Reviewed and approved the phased implementation plan prior to Phase 0 execution and reviewed progress at every phase checkpoint (`Phase 0` through `Phase 6`).
- Verified all 59 backend tests (including concurrent `Promise.all` oversell & cancellation race tests against live MongoDB 9.0), all 17 frontend tests, ESLint checks, TypeScript builds, and backend restart persistence (`BR-13`).
- Executed a live end-to-end walkthrough in Chrome (`http://localhost:5173`) covering login, event dashboard, ticket booking, My Bookings, and Admin Event Management, and captured all screenshots in `docs/screenshots/`.

### Reflection
- **Benefits:** Spec-first (`specs/SPEC.md`) + TDD (`Red -> Green -> Refactor`) kept AI-generated code tightly aligned to business rules (`BR-01`–`BR-14`) and prevented UI work from masking concurrency or authorization gaps.
- **Limitations:** Required careful oversight around environment-specific tooling issues (transient npm tarball 404s, Express type definitions, and enabling Chrome remote debugging for DevTools verification) and strict verification that test assertions tested real MongoDB atomicity rather than mocked shortcuts.
