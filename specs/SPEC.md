# Formal Technical Specification (`specs/SPEC.md`)

> **Source:** Derived from [requirements.md](../requirements.md) and [CLAUDE.md](../CLAUDE.md).  
> **Role:** Canonical Spec-Driven Development (SDD) contract for schemas, endpoints, status codes, validation rules, and concurrency guarantees.

---

## 1. Standard API Response Envelope

### Success Response
```json
{
  "success": true,
  "data": {}
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable safe error message",
    "details": []
  }
}
```

- Never expose stack traces, Mongoose internals, or `passwordHash` in any response.
- Standard HTTP status codes:
  - `200 OK` — successful read, update, delete, login, cancellation
  - `201 Created` — successful registration, event creation, booking creation
  - `400 Bad Request` — malformed ObjectId, missing/invalid fields, invalid ranges, non-integer ticket/seat values
  - `401 Unauthorized` — missing/invalid/expired JWT or invalid login credentials
  - `403 Forbidden` — authenticated user lacks required role (`admin`) or does not own the booking
  - `404 Not Found` — event or booking ID does not exist
  - `409 Conflict` — duplicate email, duplicate `eventCode`, insufficient seats, past/started event, already cancelled booking, deleting event with existing bookings
  - `500 Internal Server Error` — unexpected unhandled error

---

## 2. Data Models (MongoDB / Mongoose)

### 2.1 `User`
| Field | Type | Constraints |
|---|---|---|
| `_id` | ObjectId | Primary key (serialized as `id`) |
| `name` | String | Required, trimmed, 2–100 chars |
| `email` | String | Required, unique index, lowercase, valid email |
| `passwordHash` | String | Required, bcrypt hash (never serialized) |
| `role` | String | Enum `'user' | 'admin'`, default `'user'` |
| `createdAt` | Date | Auto UTC timestamp |
| `updatedAt` | Date | Auto UTC timestamp |

### 2.2 `Event`
| Field | Type | Constraints |
|---|---|---|
| `_id` | ObjectId | Primary key (serialized as `id`) |
| `eventCode` | String | Required, unique index, trimmed, uppercase normalized |
| `name` | String | Required, trimmed, 1–150 chars |
| `venue` | String | Required, trimmed, 1–150 chars |
| `category` | String | Required, trimmed, 1–60 chars |
| `dateTime` | Date | Required, indexed, UTC |
| `ticketPriceCents` | Number | Required, integer `>= 0` (serialized as `ticketPrice: cents / 100`) |
| `seatsAvailable` | Number | Required, integer `>= 0` |
| `createdAt` | Date | Auto UTC timestamp |
| `updatedAt` | Date | Auto UTC timestamp |

### 2.3 `Booking`
| Field | Type | Constraints |
|---|---|---|
| `_id` | ObjectId | Primary key (serialized as `id`) |
| `userId` | ObjectId (ref `User`) | Required, indexed |
| `eventId` | ObjectId (ref `Event`) | Required, indexed |
| `tickets` | Number | Required, integer `>= 1` |
| `totalPriceCents` | Number | Required, integer `>= 0` (`event.ticketPriceCents * tickets` snapshot; serialized as `totalPrice`) |
| `bookedAt` | Date | Required, default `Date.now` (UTC) |
| `status` | String | Enum `'confirmed' | 'cancelled'`, default `'confirmed'` |
| `createdAt` | Date | Auto UTC timestamp |
| `updatedAt` | Date | Auto UTC timestamp |

---

## 3. REST Endpoint Contracts

### 3.1 Auth

#### `POST /api/auth/register` (Public)
- **Request:** `{ "name": string, "email": string, "password": string (min 6) }`
- **Behavior:** Ignores any client-provided `role`; forces `role: 'user'`. Rejects duplicate email (`409`). Hashes password via `bcrypt`.
- **201 Data:** `{ "user": { "id", "name", "email", "role", "createdAt" } }`

#### `POST /api/auth/login` (Public)
- **Request:** `{ "email": string, "password": string }`
- **Behavior:** Verifies email & bcrypt hash; returns `401` on mismatch without leaking which field failed.
- **200 Data:** `{ "token": string, "user": { "id", "name", "email", "role" } }`

---

### 3.2 Events

#### `POST /api/events` (Admin only)
- **Request:** `{ "eventCode", "name", "venue", "category", "dateTime", "ticketPrice", "seatsAvailable" }`
- **Validation:** `ticketPrice >= 0` (max 2 decimals), `seatsAvailable >= 0` integer, valid ISO `dateTime`. Unique `eventCode` (`409` on duplicate).
- **201 Data:** `{ "event": EventDTO }`

#### `GET /api/events` (Protected: User or Admin)
- **Behavior:** Returns upcoming events (`dateTime > now`) sorted ascending by `dateTime`.
- **200 Data:** `{ "events": EventDTO[] }`

#### `GET /api/events/search` (Protected: User or Admin)
- **Query Params (all optional):** `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`
- **Validation:** `startDate <= endDate` (`400` if invalid), `minPrice <= maxPrice` (`400` if invalid), non-negative prices.
- **Behavior:** Filters upcoming events (`dateTime > now`) combining all supplied filters (`name`/`venue` case-insensitive partial match; `category` case-insensitive exact/match).
- **200 Data:** `{ "events": EventDTO[] }`

#### `PUT /api/events/:id` (Admin only)
- **Validation:** Valid ObjectId (`400` if malformed), `404` if missing. Allows retaining the event's own `eventCode`; rejects collision with another event (`409`). Updating `ticketPrice` does **not** alter existing `Booking.totalPriceCents`.
- **200 Data:** `{ "event": EventDTO }`

#### `DELETE /api/events/:id` (Admin only)
- **Validation:** Valid ObjectId (`400`), `404` if missing.
- **Policy:** If any `Booking` exists for `eventId`, reject with `409 Conflict` (`EVENT_HAS_BOOKINGS`) to protect booking history. Otherwise delete event.
- **200 Data:** `{ "message": "Event deleted successfully" }`

#### `POST /api/events/:id/add-seats` (Admin only)
- **Request:** `{ "seats": number }` (positive whole integer `>= 1`)
- **Behavior:** Atomically increments `seatsAvailable` by `seats` (`$inc: { seatsAvailable: seats }`).
- **200 Data:** `{ "event": EventDTO }`

---

### 3.3 Bookings

#### `POST /api/events/:id/book` (Protected: Authenticated User/Admin)
- **Request:** `{ "tickets": number }` (whole integer `>= 1`)
- **Concurrency & Atomicity:**
  1. Verify event exists (`404`) and `event.dateTime > now` (`409` if already started).
  2. Atomic conditional update:
     `Event.findOneAndUpdate({ _id: id, dateTime: { $gt: now }, seatsAvailable: { $gte: tickets } }, { $inc: { seatsAvailable: -tickets } }, { new: true })`
  3. If `null` returned, re-check event state to return `409` (`EVENT_ALREADY_STARTED` or `INSUFFICIENT_SEATS`).
  4. Snapshot `totalPriceCents = updatedEvent.ticketPriceCents * tickets`.
  5. Create `Booking` record; if `Booking.create` throws, execute compensating rollback `Event.updateOne({ _id: id }, { $inc: { seatsAvailable: tickets } })` before propagating error.
- **201 Data:** `{ "booking": BookingDTO, "seatsAvailable": number }`

#### `GET /api/bookings/me` (Protected)
- **Behavior:** Queries `Booking.find({ userId: req.user.id }).populate('eventId').sort({ bookedAt: -1 })`. Ignores any user ID in query/body.
- **200 Data:** `{ "bookings": BookingDTO[] }`

#### `POST /api/bookings/:id/cancel` (Protected: Booking Owner only)
- **Concurrency & Atomicity:**
  1. Look up booking by `:id` (`400` malformed ID, `404` not found).
  2. Check ownership: `booking.userId.toString() === req.user.id` (`403` otherwise).
  3. Check event start time: `event.dateTime > now` (`409` if already started).
  4. Atomic conditional transition:
     `Booking.findOneAndUpdate({ _id: id, userId: req.user.id, status: 'confirmed' }, { $set: { status: 'cancelled' } }, { new: true })`
  5. If `null`, return `409` (`BOOKING_ALREADY_CANCELLED`).
  6. Restore seats: `Event.findOneAndUpdate({ _id: booking.eventId }, { $inc: { seatsAvailable: booking.tickets } }, { new: true })`.
- **200 Data:** `{ "booking": BookingDTO, "seatsAvailable": number }`
