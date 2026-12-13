# Event Ticket Booking System — Requirements

> **Project:** Incubyte TDD Kata — Event Ticket Booking System  
> **Purpose:** Implementation brief for Antigravity (using the configured Google Gemini model)  
> **Source of truth:** `Event Ticket Booking System Incubyte Assessment.pdf`  
> **Status:** Requirements breakdown for implementation

---

## 1. Project Overview

Build a full-stack, single-page Event Ticket Booking System. The application allows users to discover upcoming events, search and filter events, book one or more tickets, view their bookings, and cancel eligible bookings. Administrators can create, update, and delete events and increase an event's available seat count.

The backend is responsible for authentication, authorization, validation, business rules, booking records, and seat availability. The React frontend provides the user-facing experience and communicates with the backend through REST APIs.

This is an assessment of more than UI development. Correctness of the booking rules, database persistence, automated tests, TDD workflow, clean code, Git history, and transparent AI usage are all part of the expected work.

### Main application areas

1. Authentication and account access
2. User roles and authorization
3. Event creation and management
4. Event discovery, search, and filtering
5. Ticket booking
6. Seat availability and concurrency safety
7. Booking history
8. Booking cancellation
9. Automated testing and test reporting
10. Documentation, Git workflow, and AI usage records

---

## 2. Technology and Architecture

### 2.1 Assessment-mandated technologies

- **Frontend:** HTML5, CSS3, Tailwind CSS, React.
- **Backend:** One permitted option must be selected:
  - Node.js with TypeScript and Express or NestJS
  - Python with Django or FastAPI
  - Ruby on Rails
- **Database:** A persistent database such as PostgreSQL, MongoDB, or SQLite. An in-memory database alone is not acceptable.
- **API style:** REST.
- **Authentication:** Token-based authentication, for example JWT.

### 2.2 Recommended implementation stack

For this implementation, use the following coherent stack unless the project owner explicitly changes it:

- React with TypeScript
- Tailwind CSS
- Node.js with TypeScript
- Express.js
- MongoDB with Mongoose
- JWT for authentication
- bcrypt for password hashing
- A backend test framework such as Jest or Vitest, with an HTTP/API testing library such as Supertest
- Git and GitHub for version control

This is an implementation recommendation, not a restriction imposed by the assessment. The assessment permits other listed backend/database combinations. Keep the code modular so the frontend, backend, database layer, and tests remain understandable and maintainable.

### 2.3 High-level architecture

Use a clear separation of responsibilities:

- **React frontend:** pages, components, forms, client-side validation, loading/error states, and API communication.
- **REST API:** receives requests, validates input, checks authentication and permissions, and returns consistent responses.
- **Controllers/routes:** handle HTTP concerns and delegate application work.
- **Services:** contain business rules such as booking, cancellation, event updates, and seat adjustments.
- **Models/data layer:** define persistent users, events, and bookings.
- **Middleware:** authentication, role authorization, request validation, and centralized error handling.
- **Tests:** verify service/business logic and API behavior, especially failure cases and booking edge cases.

Do not put all application logic in route handlers or React components.

---

## 3. User Roles and Permissions

The application must support at least two roles.

### 3.1 Regular user

A regular user can:

- Register an account and log in.
- View the list of upcoming events.
- Search and filter events.
- View event information and available seats.
- Book tickets for an eligible event.
- View only their own bookings.
- Cancel only their own eligible bookings.
- Log out.

A regular user must not be able to create, update, delete, or add seats to events.

### 3.2 Admin

An admin can:

- Log in.
- View events.
- Create events.
- Update event details.
- Delete events.
- Add seats to an existing event.

The admin role must be checked on the backend, not merely hidden in the frontend. Hiding an admin button is not authorization.

### 3.3 Admin account provisioning

The assessment requires admin-only event operations but does not specify how an admin account is created. Recommended approach:

- Do not allow a public registration form to grant admin privileges simply by accepting `role: "admin"` from the client.
- Create an admin through a controlled seed script, environment-controlled setup process, or another documented secure mechanism.
- Public registration should create a regular user by default.

Treat this as a security implementation decision, not a separately stated assessment endpoint.

---

## 4. Functional Requirements

## 4.1 Authentication

### Registration

**Endpoint:** `POST /api/auth/register`

The user must be able to create an account.

Expected behavior:

1. Accept the required registration details, such as name, email, and password.
2. Validate required fields and email format.
3. Reject an already registered email.
4. Hash the password before storing it. Never store a plain-text password.
5. Create a regular user account by default.
6. Return a success response without exposing the password or password hash.

### Login

**Endpoint:** `POST /api/auth/login`

Expected behavior:

1. Accept the user's login credentials.
2. Find the account using its email or configured login identifier.
3. Verify the submitted password against the stored password hash.
4. Reject invalid credentials with a clear, safe error.
5. On success, issue a JWT.
6. Return the token and safe user information needed by the frontend, including the user's role.

### Protected API access

- The frontend must send the token with protected requests, normally using the `Authorization: Bearer <token>` header.
- Backend authentication middleware must verify the token.
- Requests with a missing, invalid, or expired token must be rejected.
- Role authorization must be applied to admin-only endpoints.
- The frontend should handle expired sessions and unauthorized responses cleanly.

---

## 4.2 Event Management

Each event must have:

| Field | Meaning |
|---|---|
| Unique ID | Database identifier for the event |
| Event code | Human-readable unique code; must not be shared by two events |
| Name | Event name |
| Venue | Event location |
| Category | Event type, for example concert, conference, sports, or theatre |
| Date and time | Scheduled event start |
| Ticket price | Price per ticket |
| Seats available | Number of tickets currently available to book |

Use appropriate data types. Store dates as date/time values, prices as a consistent numeric or decimal representation, and seat counts as integers. Do not use a floating-point representation that can introduce inaccurate money calculations if the selected database/runtime offers a safer decimal or integer-minor-unit option.

### Create event

**Endpoint:** `POST /api/events`  
**Permission:** Admin only

Expected behavior:

1. Accept all required event details.
2. Validate required fields and their formats.
3. Ensure the event code is unique.
4. Validate that the ticket price and available seat count are valid non-negative values; an event with zero available seats is sold out.
5. Persist the event.
6. Return the created event.

Reject duplicate event codes with a clear error. Enforce uniqueness in the database as well as in application validation so simultaneous requests cannot create duplicate codes.

### List upcoming events

**Endpoint:** `GET /api/events`

Expected behavior:

- Return upcoming events.
- Do not include events whose start date/time has already passed in the upcoming list.
- Include the information needed by the frontend, especially event name, venue, category, date/time, ticket price, and seats available.
- Support a useful empty state when no upcoming events exist.

The assessment groups event routes under “Events (Protected)”. Implement authentication for these routes unless a deliberate, documented interpretation is chosen.

### Search events

**Endpoint:** `GET /api/events/search`

Users must be able to search/filter events by:

- Event name
- Venue
- Category
- Date range
- Price range

Recommended query-parameter design:

- `name`
- `venue`
- `category`
- `startDate`
- `endDate`
- `minPrice`
- `maxPrice`

These parameter names are implementation suggestions; the assessment specifies the searchable fields, not exact query parameter names.

Expected behavior:

1. Accept one or more filters.
2. Combine supplied filters so users can narrow results.
3. Validate date and price range inputs.
4. Return matching upcoming events.
5. Return an empty array/result state when no event matches.
6. Avoid requiring every filter to be supplied.

Search should be implemented by the backend API, not only by filtering the currently loaded frontend list.

### Update event

**Endpoint:** `PUT /api/events/:id`  
**Permission:** Admin only

Expected behavior:

- Find the event by ID.
- Validate updated fields.
- If the event code is changed, ensure the new code is unique.
- Reject updates that would violate event data rules.
- Persist the changes and return the updated event.
- Return a clear not-found error if the event does not exist.

Consider the relationship between an event's current ticket price and existing bookings. Each booking must retain the total price calculated at booking time; changing an event price must not rewrite historical booking totals.

### Delete event

**Endpoint:** `DELETE /api/events/:id`  
**Permission:** Admin only

Expected behavior:

- Find the event by ID.
- Delete it according to the chosen data policy.
- Return a clear not-found error if it does not exist.

The assessment does not define what should happen if an event already has bookings. Choose and document a safe policy before implementation. A reasonable approach is to prevent destructive deletion when bookings exist, or use a clearly defined soft-delete/archive policy. Do not silently destroy booking history.

### Add seats to an event

**Endpoint:** `POST /api/events/:id/add-seats`  
**Permission:** Admin only  
**Request example:** `{ "seats": 50 }`

Expected behavior:

1. Accept a positive whole number of seats.
2. Find the event.
3. Increase its currently available seat count by the requested number.
4. Persist the updated count.
5. Return the updated event/availability.
6. Reject invalid values and unknown event IDs.

The assessment says to add seats to the event and gives an example of adding 50. Implement this as an increment to the existing available-seat count, not as replacement of the count.

---

## 4.3 Ticket Booking

**Endpoint:** `POST /api/events/:id/book`  
**Permission:** Authenticated user  
**Request example:** `{ "tickets": 2 }`

This is one of the most important workflows in the application.

### Successful booking flow

1. The user opens an upcoming event.
2. The frontend displays its current ticket price and available seats.
3. The user selects a ticket quantity.
4. The frontend submits the quantity to the booking endpoint.
5. The backend authenticates the user.
6. The backend finds the event and verifies that it exists.
7. The backend verifies that the event has not started.
8. The backend validates the requested ticket quantity.
9. The backend verifies that enough seats are available.
10. The backend safely decreases the available seat count.
11. The backend calculates the total price using the event ticket price at that moment.
12. The backend creates a booking linked to the user and event.
13. The API returns the confirmed booking and updated availability.

### Booking record

Every successful booking must persist:

- User who made the booking
- Event being booked
- Number of tickets
- Total price
- Date and time of booking
- Status: `confirmed` or `cancelled`

The total price must be:

`ticket price at booking time × number of tickets`

Store the resulting total on the booking. Do not calculate historical booking totals from the event's current price, because an admin may update that price later.

### Booking validation rules

- Ticket quantity must be a whole number.
- Minimum ticket quantity is 1.
- Quantity must not exceed currently available seats.
- A past/started event cannot be booked.
- A nonexistent event cannot be booked.
- A failed booking must not decrease available seats.
- A successful booking must decrease available seats by exactly the number booked.

### Concurrency and seat consistency

The backend must prevent overselling.

Example: an event has 3 seats remaining. Two users submit a request for 2 tickets at almost the same time. The system must not confirm both requests.

Use a database-safe atomic update or transaction strategy. With MongoDB, use an atomic conditional update that only decrements seats when the current available count is at least the requested quantity. If creating the booking and updating the event cannot be completed together, use a transaction or a carefully designed rollback strategy. Do not rely only on a frontend availability check.

If the booking record cannot be saved after seats are reserved, the system must not leave the event with seats permanently deducted without a corresponding booking.

---

## 4.4 My Bookings

**Endpoint:** `GET /api/bookings/me`  
**Permission:** Authenticated user

Expected behavior:

- Return bookings belonging to the currently authenticated user only.
- Do not accept a user ID from the client as the basis for ownership.
- Include the booking ID, event information, ticket count, total price, booking date/time, and status.
- Show whether the booking is confirmed or cancelled.
- Provide a useful empty state when the user has no bookings.

The frontend must have a “My Bookings” page accessible to logged-in users.

---

## 4.5 Booking Cancellation

**Endpoint:** `POST /api/bookings/:id/cancel`  
**Permission:** Only the user who created the booking

### Successful cancellation flow

1. The user opens My Bookings.
2. The frontend identifies bookings that may still be cancelled.
3. The user selects Cancel.
4. The backend authenticates the user.
5. The backend finds the booking.
6. The backend verifies that the booking belongs to the authenticated user.
7. The backend verifies that the booking is not already cancelled.
8. The backend verifies that the event has not started.
9. The backend changes the booking status to `cancelled`.
10. The backend returns the cancelled tickets to the event's available-seat count.
11. The API returns the updated booking/availability.

### Cancellation rules

- A user cannot cancel another user's booking.
- A booking can only be cancelled before the event starts.
- A booking cannot be cancelled twice.
- Cancellation must mark the booking as `cancelled`; preserve the booking record.
- Cancelled ticket quantity must be returned to the event's available seats.
- Repeated or invalid cancellation requests must not return seats more than once.

Cancellation status change and seat restoration must be performed atomically or transactionally. Protect against two cancellation requests arriving at the same time.

---

## 5. Frontend Requirements

The frontend must be a modern React single-page application using HTML5, CSS3, and Tailwind CSS. It must be responsive and provide a clear, usable experience.

### 5.1 Public/authentication screens

**Registration page**
- Name, email, and password inputs (plus any other fields the backend actually requires).
- Required-field and format validation.
- Loading and API error states.
- Link to login.

**Login page**
- Email and password inputs.
- Validation and clear invalid-credential feedback.
- Store/use the authentication token using a considered security approach.
- Redirect the user to the appropriate application area after login.
- Link to registration.

### 5.2 User event dashboard

Display upcoming events in a readable card or list layout.

Each event item should show:

- Event name
- Event code, if useful
- Venue
- Category
- Date and time
- Ticket price
- Seats available
- Booking action

Include:

- Search by name and venue.
- Category filter.
- Date-range filter.
- Price-range filter.
- Loading state.
- Empty-results state.
- API error state.
- Refresh/update of availability after booking.

### 5.3 Booking interaction

When a user selects Book:

1. Open a clear booking form, modal, or dedicated interaction.
2. Let the user choose the number of tickets.
3. Enforce a minimum of one ticket.
4. Show the estimated total based on the displayed ticket price.
5. Submit to the backend.
6. Display a clear success or failure message.
7. Refresh the event's available-seat count after success.

The frontend must disable the Book action if the event is sold out or has already started. The backend must still enforce these rules because client-side checks can be bypassed.

### 5.4 My Bookings page

Show the logged-in user's bookings, including:

- Event name and relevant event details
- Number of tickets
- Total price
- Booking date/time
- Booking status
- Cancel action when cancellation is still allowed

Do not show a working Cancel action for a cancelled booking or an event that has already started. The backend remains the final authority.

### 5.5 Admin interface

Provide admin-only UI for:

- Viewing/manage events
- Creating an event
- Editing an event
- Deleting an event
- Adding seats to an event

Forms should show field-level validation and API errors. Confirm destructive actions such as deletion.

Regular users must not see admin controls, but backend authorization must still protect every admin endpoint.

### 5.6 UI quality and responsiveness

- Use a consistent design system: typography, spacing, colors, buttons, form fields, cards, and status labels.
- Create a clear navigation structure.
- Make layouts usable on mobile, tablet, and desktop.
- Provide visible loading, success, error, empty, sold-out, and cancelled states.
- Avoid placeholder buttons or controls that do nothing.
- Ensure forms are accessible and have labels.
- Keep user-facing error messages understandable; do not expose stack traces or internal server details.

The assessment asks for a visually appealing, responsive application and a great user experience. The exact visual theme is not prescribed.

---

## 6. Data Model Requirements

The following is a recommended logical model. Exact schema syntax depends on the selected database.

### 6.1 User

Suggested fields:

- `id`
- `name`
- `email` — unique
- `passwordHash`
- `role` — `user` or `admin`
- `createdAt`
- `updatedAt`

Rules:

- Email must be unique.
- Passwords must be hashed.
- Never return `passwordHash` in API responses.
- New public registrations default to `user`.

### 6.2 Event

Suggested fields:

- `id`
- `eventCode` — unique
- `name`
- `venue`
- `category`
- `dateTime`
- `ticketPrice`
- `seatsAvailable`
- `createdAt`
- `updatedAt`

Rules:

- `eventCode` must be unique at database level.
- `seatsAvailable` must be a whole number and cannot become negative.
- Validate date/time and price.
- Use a consistent timezone policy for event start comparisons.

### 6.3 Booking

Suggested fields:

- `id`
- `userId`
- `eventId`
- `tickets`
- `totalPrice`
- `bookedAt`
- `status` — `confirmed` or `cancelled`

Rules:

- Each booking belongs to one user and one event.
- `tickets` is a whole number of at least 1.
- `totalPrice` is a snapshot of the price calculation at booking time.
- `bookedAt` records when the booking was created.
- `status` must be one of the permitted values.
- Preserve cancelled booking records.

### 6.4 Relationships

- One user can have many bookings.
- One event can have many bookings.
- Each booking belongs to exactly one user and one event.

Use appropriate indexes for unique email, unique event code, event date/time, and booking lookups by user/event where supported.

---

## 7. REST API Contract Summary

The assessment explicitly lists these endpoints:

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register user |
| POST | `/api/auth/login` | Public | Log in |
| POST | `/api/events` | Admin | Create event |
| GET | `/api/events` | Protected | List upcoming events |
| GET | `/api/events/search` | Protected | Search/filter events |
| PUT | `/api/events/:id` | Admin | Update event |
| DELETE | `/api/events/:id` | Admin | Delete event |
| POST | `/api/events/:id/book` | Protected user | Book tickets |
| POST | `/api/events/:id/add-seats` | Admin | Add seats |
| GET | `/api/bookings/me` | Protected user | Get current user's bookings |
| POST | `/api/bookings/:id/cancel` | Booking owner | Cancel own booking |

### API implementation expectations

- Use appropriate HTTP status codes.
- Validate request bodies and query parameters.
- Return consistent JSON response shapes.
- Return clear validation, authorization, and not-found errors.
- Do not expose secrets, password hashes, stack traces, or internal implementation details.
- Keep authentication and role checks on the server.
- Document request and response examples in the README or API documentation.

The assessment does not prescribe exact response JSON shapes or status codes for every case. Define a consistent convention and use it throughout the application.

---

## 8. Business Rules and Acceptance Criteria

These are core requirements and must be covered by automated tests.

| ID | Rule | Expected result |
|---|---|---|
| BR-01 | Event codes are unique | Duplicate code on create/update is rejected |
| BR-02 | Ticket quantity is a whole number | Decimal quantity is rejected |
| BR-03 | Minimum ticket quantity is 1 | Zero or negative quantity is rejected |
| BR-04 | Quantity cannot exceed available seats | Request is rejected and seats remain unchanged |
| BR-05 | Past/started events cannot be booked | Booking is rejected |
| BR-06 | Successful booking creates a record | User, event, tickets, total, time, and status are stored |
| BR-07 | Booking total uses booking-time ticket price | Historical total remains unchanged after event price update |
| BR-08 | Only booking owner can cancel | Other users receive an authorization failure |
| BR-09 | Cancellation is only allowed before event start | Late cancellation is rejected |
| BR-10 | Booking cannot be cancelled twice | Repeated cancellation is rejected and seats are not restored twice |
| BR-11 | Successful cancellation restores seats | Available seats increase by the cancelled ticket count |
| BR-12 | Admin-only event actions are protected | Regular user cannot create/update/delete/add seats |
| BR-13 | Database is persistent | Data remains after application restart |
| BR-14 | Concurrent bookings cannot oversell | Confirmed tickets never exceed available inventory |

### Important edge cases

Test at least the following:

- Duplicate email registration.
- Duplicate event code on creation.
- Duplicate event code when updating an event.
- Updating an event with its own unchanged event code.
- Missing or malformed event ID.
- Event not found.
- Event with zero seats.
- Booking exactly the remaining number of seats.
- Booking one ticket more than the remaining number.
- Zero, negative, decimal, string, or missing ticket quantity.
- Booking an event that has already started.
- Two users trying to book the last available seats concurrently.
- Booking creation/database failure after seat reservation.
- User attempting to view another user's bookings.
- User attempting to cancel another user's booking.
- Cancelling an already cancelled booking.
- Cancelling after event start.
- Concurrent cancellation requests.
- Adding invalid seat quantities.
- Updating an event's ticket price after a booking exists.
- Searching with no matches, invalid date ranges, or invalid price ranges.
- Expired/invalid JWT.
- Regular user calling an admin endpoint directly.

---

## 9. Test-Driven Development (Mandatory Process)

The assessment explicitly expects TDD and a visible Red-Green-Refactor pattern, especially for backend logic.

### Required workflow

For each important behavior:

1. **Red:** Write a test that expresses the expected behavior. Run it and confirm it fails for the expected reason.
2. **Green:** Implement the smallest amount of code required to make the test pass.
3. **Refactor:** Improve the implementation while keeping the tests passing.
4. Commit the work with a meaningful message.

Do not write the whole application first and add tests only at the end.

### Recommended testing layers

**Unit tests**
- Input validation.
- Event-code uniqueness behavior.
- Booking quantity rules.
- Booking total calculation.
- Event start-time checks.
- Cancellation eligibility.
- Role/permission decisions.

**Integration/API tests**
- Registration and login.
- Protected endpoint behavior.
- Admin-only event operations.
- Event create/update/delete.
- Event search filters.
- Booking and seat updates.
- My Bookings ownership.
- Cancellation and seat restoration.

**Concurrency/integrity tests**
- Simultaneous bookings cannot oversell.
- Failed booking does not leave seats deducted.
- Simultaneous cancellation cannot restore seats twice.

Use a real test database or an isolated persistent-database test setup appropriate to the chosen database. Do not treat an in-memory-only production data store as satisfying the assessment's database requirement.

### Test report

Provide a test report showing:

- Test command(s) used.
- Total tests executed.
- Passed and failed tests.
- Coverage information where available.
- Any known limitations.

The report must reflect an actual test run. Do not fabricate test counts or coverage percentages.

---

## 10. Code Quality and Project Structure

Follow clean coding practices and SOLID principles where appropriate.

Recommended separation:

- `routes/` — route definitions
- `controllers/` — HTTP request/response handling
- `services/` — business logic
- `models/` — database models
- `middleware/` — authentication, authorization, validation, error handling
- `validators/` — request validation schemas
- `config/` — database and environment configuration
- `tests/` — unit and integration tests
- Frontend `pages/` — route-level screens
- Frontend `components/` — reusable UI
- Frontend `services/` or `api/` — backend communication
- Frontend `hooks/` and `context/` or equivalent — shared client state where useful

This structure is a guide, not a requirement to create empty folders or unnecessary abstractions. Keep the implementation as simple as possible while preserving clear separation of responsibilities.

Additional expectations:

- Use meaningful names.
- Avoid duplicated business logic.
- Centralize error handling.
- Validate untrusted input on the backend.
- Keep secrets and credentials in environment variables.
- Include an `.env.example` without real secrets.
- Do not commit real `.env` files, passwords, tokens, or private credentials.
- Add useful comments where logic is non-obvious; do not comment every line.

---

## 11. Git and AI Usage Requirements

These requirements are explicitly part of the assessment and must not be skipped.

### 11.1 Fresh repository

- Start a new repository specifically for this Event Ticket Booking System kata.
- The first commit must be dated after receiving the assessment.
- Do not reuse or adapt an earlier Incubyte assessment repository.
- Commit frequently with clear messages that narrate development progress.

### 11.2 AI co-author on AI-assisted commits

The assessment requires an AI co-author trailer for every commit where an AI tool was used for work such as boilerplate generation, test writing, or debugging.

Use the required format at the end of the commit message, with two blank lines before the trailer:

```text
feat: Implement user registration endpoint

Used Gemini to generate an initial controller outline; reviewed and
manually verified the validation and authentication behavior.


Co-authored-by: AI Tool Name <AI@users.noreply.github.com>
```

Use the correct AI tool name and the appropriate co-author identity/trailer format. Do not claim that AI generated work it did not generate. Follow the assessment's instruction for every AI-assisted commit.

### 11.3 README — mandatory “My AI Usage” section

The README must include a section titled exactly:

`My AI Usage`

It must explain:

- Which AI tools were used (for example, Antigravity and the configured Google Gemini model).
- How each tool was used: planning, requirements analysis, architecture, code generation, test generation, debugging, refactoring, or documentation, as applicable.
- What the developer reviewed, changed, tested, and verified.
- A reflection on how AI affected the workflow, including benefits and limitations.

Be transparent and accurate. Do not state that generated code was manually tested or reviewed unless that actually happened.

### 11.4 Mandatory prompts folder

Create a `prompts/` directory at the repository root.

- Include every AI chat session used for this assessment.
- Preserve each session exactly as exported or saved by the tool.
- Accepted examples include `.md`, `.json`, `.jsonl`, and `.txt`, or public share links.
- Do not summarize, edit, or convert the exported chat history.
- If a tool cannot export/store its history, paste the complete conversation into a file and name the tool.
- Redact credentials, personal information, and local file paths where necessary, as allowed by the assessment.
- Keep adding sessions as work progresses; do not wait until the end and risk losing them.

The requirements document itself is not a substitute for the complete AI chat history.

---

## 12. Required Deliverables

The final submission must contain:

1. **Public Git repository link or Git bundle link.**
2. **Comprehensive `README.md`**, including:
   - Clear project explanation.
   - Local setup/run instructions for backend and frontend.
   - Required environment variables and configuration instructions.
   - Screenshots of the final application in action.
   - Mandatory `My AI Usage` section.
3. **Test report** showing actual test-suite results.
4. **`prompts/` folder** containing every AI chat session used, preserved in the required form.

### Optional deliverable

A deployed live application link on a platform such as Vercel, Netlify, Heroku, or AWS is optional and may earn additional credit.

### Submission options

**Option 1 — GitHub:** Share the public repository link.

**Option 2 — Git bundle:**

Run from the project root after committing all work:

```bash
git bundle create <your-full-name>.bundle --all
git bundle verify <your-full-name>.bundle
```

Verify that the bundle is valid before submitting it. Uncommitted work will not be included.

---

## 13. Important Scope Boundaries

The assessment does **not** require the following features. Do not spend time building them unless the core assessment is complete and there is a clear reason:

- Online payment gateway or payment processing.
- Refund processing.
- QR-code tickets or ticket scanning.
- Email/SMS notifications.
- Seat maps or selection of specific numbered seats.
- Organizer/venue multi-tenancy.
- Reviews, ratings, comments, or social features.
- Event recommendations or AI chatbot functionality.

The required booking total is a stored price calculation. The assessment does not ask the system to collect money.

Keep the project focused on correctness, usability, maintainability, and test coverage.

---

## 14. Requirements Not Fully Specified by the Assessment

The following details are not explicitly defined. Make a sensible, minimal decision, document it, and keep behavior consistent. Do not silently treat these recommendations as direct assessment requirements.

1. **Admin provisioning:** The assessment requires admin-only operations but does not define admin creation. Recommended: controlled seed/bootstrap process.
2. **Registration fields:** It does not define an exact registration payload. Recommended: name, email, password.
3. **Event deletion with bookings:** It does not define whether booked events can be deleted. Recommended: preserve booking history by preventing destructive deletion or using a documented archive policy.
4. **Timezone policy:** It requires event date/time comparisons but does not define a timezone. Recommended: store timestamps consistently (UTC) and display them in the intended user timezone.
5. **Booking history after event deletion:** Preserve historical booking information; avoid broken references or loss of records.
6. **Search query parameter names and response shapes:** Define a consistent API contract because the assessment only specifies the searchable fields.
7. **Pagination and sorting:** Not explicitly required. Add only if useful and do not let it delay core functionality.
8. **Token storage and session lifetime:** JWT is required as an example of token-based authentication, but exact expiry and browser storage strategy are not specified. Choose a defensible approach and document it.
9. **Event update constraints:** Define how to handle changes to an event's date, price, or seat availability after bookings exist. Never rewrite the historical total price stored on a booking.
10. **GET route protection:** The assessment places event endpoints under “Events (Protected)”. Keep the listing and search authenticated unless a documented interpretation is agreed.

---

## 15. Suggested Implementation Milestones

Build incrementally. Each milestone should have tests and meaningful Git commits.

### Milestone 1 — Project foundation
- Create a fresh repository.
- Set up frontend and backend applications.
- Configure TypeScript, Tailwind, database connection, environment variables, linting/formatting if selected.
- Establish the test framework.
- Add a minimal README and prompts directory.

### Milestone 2 — Authentication and authorization
- User model and registration.
- Password hashing.
- Login and JWT.
- Authentication middleware.
- Admin authorization.
- Tests for valid/invalid login and protected routes.

### Milestone 3 — Event management
- Event model and unique event code.
- Admin create/update/delete.
- Add seats.
- Upcoming events listing.
- Search/filter API.
- Tests for validation, uniqueness, permissions, and search.

### Milestone 4 — Booking engine
- Booking model.
- Booking quantity and event-time validation.
- Atomic seat decrement and booking persistence.
- Booking-time total-price snapshot.
- Tests for success, failures, and concurrency.

### Milestone 5 — Booking history and cancellation
- Current-user booking history.
- Ownership checks.
- Cancellation eligibility.
- Atomic status update and seat restoration.
- Tests for repeat/late/unauthorized cancellation.

### Milestone 6 — React application
- Authentication pages.
- Event dashboard and search controls.
- Booking interaction.
- My Bookings and cancellation.
- Admin event management.
- Responsive UI and all loading/empty/error states.

### Milestone 7 — Verification and submission
- Run backend and frontend tests.
- Fix failing tests and important edge cases.
- Review security and data integrity.
- Capture real application screenshots.
- Complete README and actual test report.
- Export all AI chat sessions into `prompts/`.
- Review AI co-author trailers in commit history.
- Verify fresh repository and Git bundle if using that submission option.

---

## 16. Definition of Done

The project is ready for submission only when all of the following are true:

- [ ] React SPA is implemented using HTML5, CSS3, and Tailwind CSS.
- [ ] Backend uses one of the permitted technology options.
- [ ] Persistent database is connected and used.
- [ ] Registration and login work.
- [ ] JWT-protected routes work.
- [ ] Admin-only operations are enforced by the backend.
- [ ] Admin can create, update, delete events, and add seats.
- [ ] Users can view upcoming events and search/filter by all required fields.
- [ ] Users can book valid ticket quantities.
- [ ] Past/started events cannot be booked.
- [ ] Seats cannot become negative or be oversold.
- [ ] Successful bookings store all required details and the booking-time total.
- [ ] Users can see only their own bookings.
- [ ] Users can cancel only their own bookings before event start.
- [ ] Cancellation cannot happen twice and restores seats exactly once.
- [ ] Meaningful automated tests cover core success and failure cases.
- [ ] TDD Red-Green-Refactor is reflected in the development/commit history.
- [ ] Code is organized, readable, and maintainable.
- [ ] README contains setup instructions, screenshots, and `My AI Usage`.
- [ ] Test report reflects an actual test run.
- [ ] `prompts/` contains every assessment-related AI session in the required form.
- [ ] AI-assisted commits include the required co-author trailer.
- [ ] Work is in a fresh repository whose first commit is after receipt of the assessment.

---

## 17. Instructions to Antigravity

Treat this document and the supplied Incubyte assessment PDF as the project requirements.

1. First inspect the existing workspace and identify whether it is empty or already contains project files. Do not overwrite useful work without checking.
2. Convert these requirements into a practical implementation plan and a small, clear project structure.
3. Follow the recommended stack in Section 2.2 unless the project owner explicitly chooses another permitted stack.
4. Implement the backend business logic and tests before considering the backend complete. Follow TDD rather than writing tests only after implementation.
5. Prioritize booking correctness, seat consistency, ownership checks, and cancellation correctness over decorative UI features.
6. Implement every mandatory endpoint and frontend workflow. Do not leave fake buttons, placeholder APIs, or nonfunctional forms.
7. Keep the UI professional, responsive, and consistent, but do not add features outside the assessment scope before core requirements are satisfied.
8. Use environment variables for secrets and provide an `.env.example`.
9. Run the relevant tests and build commands. Fix errors rather than claiming success without execution.
10. Maintain the README, test report, prompts folder, and AI co-author commit requirements throughout development.
11. If a requirement is ambiguous, use Section 14, make the smallest safe decision, and document it.
12. Do not fabricate screenshots, test results, deployment links, or AI usage records.
13. At completion, provide a concise summary of implemented features, tests actually run and their results, known limitations, and exact local run instructions.

**Primary success criterion:** A working, tested, persistent event ticket booking system that satisfies the assessment's stated business rules—not merely a visually complete frontend.
