# Automated Test Report — Event Ticket Booking System

> **Generated from verified test runs on:** 2026-12-13  
> **Database:** Local persistent MongoDB 9.0 (`mongodb://127.0.0.1:27017/event_booking_test`)

---

## 1. Summary

| Suite | Command | Test Files | Total Tests | Passed | Failed | Exit Code |
|---|---|---:|---:|---:|---:|---:|
| Backend (Unit + Integration + Concurrency + Security + Coverage) | `npm run test:coverage` (in `backend/`) | 10 | 66 | 66 | 0 | 0 |
| Frontend (Component & Routing Tests) | `npm test` (in `frontend/`) | 7 | 17 | 17 | 0 | 0 |
| Backend TypeScript Build & ESLint | `npm run lint && npm run typecheck && npm run build` (in `backend/`) | — | — | — | — | 0 |
| Frontend TypeScript Build & ESLint | `npm run lint && npm run typecheck && npm run build` (in `frontend/`) | — | — | — | — | 0 |

**Combined Automated Tests:** **83 passed / 83 executed (0 failed)** across **17 test files**.

---

## 2. Backend Test Breakdown (66 Tests)

- `tests/unit/authMiddleware.test.ts` (4 tests): Missing/malformed Bearer token (`401`), valid JWT payload extraction, `requireRole` (`403`).
- `tests/unit/money.test.ts` (2 tests): Integer-cents conversion without float drift, rejection of negative prices or >2 decimals.
- `tests/unit/bookingPrice.test.ts` (2 tests): Exact booking-time `totalPriceCents` calculation, rejection of zero/negative/decimal ticket counts.
- `tests/unit/cancellationRules.test.ts` (4 tests): Owner-only cancellation (`403`), pre-start time check (`409`), duplicate cancel rejection (`409`).
- `tests/integration/health.test.ts` (1 test): `/api/health` returns `200` and reports `dbState: 'connected'`.
- `tests/integration/auth.test.ts` (11 tests): Registration (`201`), forced `role: 'user'`, `passwordHash` omitted, duplicate email (`409`), Zod validation (`400`), login JWT issuance (`200`), invalid credentials (`401`), expired/invalid JWT (`401`), regular user blocked from admin route (`403`), idempotent `seedAdmin`.
- `tests/integration/events.test.ts` (16 tests): Admin-only create/update/delete/add-seats (`403` for regular users), unique `eventCode` (`409`), updating own unchanged `eventCode`, malformed/missing ID (`400`/`404`), upcoming-only list excluding past events, combined & single-field backend search, invalid date/price range (`400`), incremental seat addition (`$inc`), deletion when unbooked.
- `tests/integration/booking.test.ts` (10 tests): Auth required (`401`), booking record persistence + seat decrement, exact remaining seats vs `1` over (`409`), validation (`0`, negative, decimal, string, missing), past/missing/malformed event rejection, booking-time `totalPrice` snapshot preserved after admin price update (`BR-07`), concurrent `Promise.all` oversell protection (`3` seats left -> `[201, 409]`, `seatsAvailable === 1`; `2` seats left with 2 users requesting `2` each -> `[201, 409]`, only `2` tickets booked, `seatsAvailable === 0`), compensating seat rollback on `Booking.create` failure, `409 EVENT_HAS_BOOKINGS` delete guard.
- `tests/integration/cancellation.test.ts` (9 tests): `GET /api/bookings/me` auth + owner isolation, `POST /api/bookings/:id/cancel` seat restoration, cross-user `403`, late cancel `409`, repeat cancel `409`, concurrent `Promise.all` cancellation (`[200, 409]`, seats restored once), malformed/missing ID (`400`/`404`).
- `tests/integration/security.test.ts` (7 tests): Production `JWT_SECRET`/`CORS_ORIGIN` guard, `helmet` headers & JSON 404, `alg:none` & invalid-claim JWT rejection, NoSQL operator injection rejection, server-side price/mass-assignment protection, integer overflow & prototype pollution checks, rate limiting (`429`) and payload size limit (`413`).

---

## 3. Backend Coverage Report (Vitest v8)

Observed output from `npm run test:coverage` in `backend/`:

| File / Scope | % Stmts | % Branch | % Funcs | % Lines |
|---|---:|---:|---:|---:|
| **All files** | **91.17%** | **83.70%** | **100%** | **91.78%** |
| `src/app.ts` | 100% | 85.71% | 100% | 100% |
| `src/config/*` | 90.47% | 87.50% | 100% | 90.00% |
| `src/constants/errorCodes.ts` | 100% | 100% | 100% | 100% |
| `src/models/*` (`User`, `Event`, `Booking`) | 100% | 100% | 100% | 100% |
| `src/routes/*` (`auth`, `event`, `booking`) | 100% | 100% | 100% | 100% |
| `src/utils/*` (`AppError`, `jwt`, `money`, `mongoErrors`) | 96.42% | 91.66% | 100% | 96.42% |
| `src/services/authService.ts` | 85.00% | 75.00% | 100% | 85.00% |
| `src/services/bookingService.ts` | 91.66% | 88.88% | 100% | 91.48% |
| `src/services/eventService.ts` | 85.71% | 78.12% | 100% | 88.88% |
| `src/validators/*` | 96.00% | 75.00% | 100% | 96.00% |
| `src/controllers/*` | 93.61% | 100% | 100% | 93.61% |
| `src/middleware/*` | 86.88% | 85.00% | 100% | 86.44% |
| `src/middleware/*` | 82.75% | 79.48% | 100% | 82.14% |

---

## 4. Frontend Test Breakdown (17 Tests)

- `src/components/EventCard.test.tsx` (3 tests): Enabled `Book Tickets` for upcoming available events, disabled `Sold Out` when `seatsAvailable === 0`, and disabled `Started` + `Event Started` badge when `dateTime` is in the past.
- `src/App.test.tsx` (2 tests): Unauthenticated redirect to `/login`; regular user blocked from `/admin` and redirected to `/events`.
- `src/pages/LoginPage.test.tsx` (3 tests): Validation errors, user login redirect, API error alert.
- `src/pages/RegisterPage.test.tsx` (2 tests): Field validation, registration success redirect to `/login`.
- `src/pages/EventsDashboardPage.test.tsx` (3 tests): Upcoming events display, sold-out button disabled, `BookingModal` live total + seat refresh, backend `/events/search` query call + empty state, and `SearchFilterBar` range validation.
- `src/pages/MyBookingsPage.test.tsx` (1 test): Cancel button shown only on eligible upcoming confirmed bookings; confirmation dialog updates booking status to `cancelled`.
- `src/pages/AdminDashboardPage.test.tsx` (3 tests): Admin event table, `+ Create Event`, `Edit`, `Delete` with `ConfirmDialog`, and incremental `+ Add Seats` flow.

---

## 5. Persistence & Live Server Verification

- **Restart Persistence (`BR-13`):** Started compiled backend (`node dist/server.js`) against `event_booking_dev`, seeded admin (`admin@eventpass.dev`), created 3 events (`ROCK-2027`, `CONF-2027`, `THEA-2027`), stopped the backend process, restarted it, and confirmed `GET /api/events` still returned all 3 events (`PersistedCount=3`).
- **Live HTTP Check:** Verified `http://localhost:5173/` (`200`) and `http://127.0.0.1:5000/api/health` (`ok`, `dbState: 'connected'`).
- **Live Browser E2E Walkthrough (Chrome DevTools):** Verified login (`pastcheck@eventpass.dev` & `admin@eventpass.dev`), Upcoming Events dashboard (including disabled Sold Out card), Booking Modal live total (`₹1,598` for 2 tickets), My Bookings confirmed reservation, and Admin Panel table (`1440×900`, screenshots saved in `docs/screenshots/`).

---

## 6. Known Limitations

- Automated frontend Vitest suites mock `fetch` for fast deterministic component testing (supplemented by the live Chrome E2E browser walkthrough against the running Express + MongoDB backend).
