# Security Audit Report — Event Ticket Booking System

> **Audit Standard:** *The Ultimate Vibe Coding Security Audit Guide* (30 Security Categories & 15-Item Pre-Deployment Checklist)  
> **Scope:** `backend/` (Express + TypeScript + Mongoose + MongoDB 9), `frontend/` (React + TypeScript + Vite), `.github/workflows/ci.yml`, dependencies (`npm audit`)

---

## 1. Architecture & Trust Boundaries

1. **Untrusted Browser Client (`frontend/`):** React SPA stores JWT in `localStorage` and attaches `Authorization: Bearer <token>`. All client checks (disabled buttons, role-hidden links, total preview) are UX-only and never trusted for security.
2. **REST API Boundary (`backend/src/middleware/` & `validators/`):** Enforces `helmet()`, explicit `CORS_ORIGIN` allowlist, `16kb` JSON body limit, `express-rate-limit`, strict Zod input validation/stripping, `HS256` JWT signature/issuer/audience verification (`authenticate`), and role authorization (`requireRole('admin')`).
3. **Business & Persistence Layer (`backend/src/services/` & `models/`):** Atomic conditional MongoDB operations (`$inc`), integer-cents price calculations, server-side ownership enforcement (`userId === req.user.id`), and compensating rollback guards.

---

## 2. Findings Remediated (Security Audit Format)

### Finding 1 — Dependency Vulnerabilities (Category #28)
| Field | Details |
|---|---|
| **Vulnerability** | Dependency Vulnerabilities (`mongodb` driver & `zod`) |
| **Severity** | Critical |
| **Affected File** | `backend/package.json`, `backend/package-lock.json` |
| **Description** | `npm audit` reported 2 critical advisories in `mongodb` (`<7.8.0` via `mongoose@8.9.5`) and 1 high advisory in `zod` (`<4.6.6`). |
| **Evidence** | Initial `npm audit` in `backend/` reported `3 vulnerabilities (1 high, 2 critical)`. |
| **Impact** | Potential SRV validation redirect, driver timeout reply exposure, and Zod oversized collection memory exhaustion. |
| **Recommended Fix** | Upgrade to `mongoose@^9` and `zod@^4`, update Zod v4 parameter syntax and Mongoose 9 `returnDocument: 'after'`. |
| **Test Result** | `npm audit` in both `backend/` and `frontend/` reports `0 vulnerabilities`; all 83 tests pass. |
| **Status** | **Fixed** |

### Finding 2 — Production JWT Fallback & Wildcard CORS Misconfiguration (Categories #13, #20, #30)
| Field | Details |
|---|---|
| **Vulnerability** | Security Misconfiguration / Weak Default JWT Secret in Production |
| **Severity** | High |
| **Affected File** | `backend/src/config/env.ts` (lines 17–41) |
| **Description** | `JWT_SECRET` previously defaulted to a static dev string even if `NODE_ENV=production`, and `CORS_ORIGIN` did not reject `*` in production. |
| **Evidence** | Prior `envSchema` had `.default('dev-only-jwt-secret-change-in-production')` without a `production` guard. |
| **Impact** | Accidental production startup without a real secret would allow token forgery. |
| **Recommended Fix** | Enforce `superRefine` in `validateEnv`: fail fast in `production` if `JWT_SECRET` is missing, `<32` chars, or equal to the dev default, or if `CORS_ORIGIN` includes `*`. |
| **Test Result** | Verified by `security.test.ts` (`rejects default or short JWT_SECRET and wildcard CORS_ORIGIN in production`). |
| **Status** | **Fixed** |

### Finding 3 — JWT Algorithm Allowlist & Claims Enforcement (Category #15)
| Field | Details |
|---|---|
| **Vulnerability** | Unconstrained JWT Algorithm / Missing Issuer & Audience Claims |
| **Severity** | High |
| **Affected File** | `backend/src/utils/jwt.ts`, `backend/src/middleware/authMiddleware.ts`, `backend/src/services/authService.ts` |
| **Description** | `jwt.sign` and `jwt.verify` previously lacked explicit `HS256` algorithm allowlist, `issuer`, `audience`, and `ObjectId` `sub` validation. |
| **Evidence** | Prior `jwt.verify(token, env.JWT_SECRET)` relied on defaults. |
| **Impact** | Weak claim validation increases risk of cross-app token reuse or algorithm confusion. |
| **Recommended Fix** | Centralize `signAuthToken`/`verifyAuthToken` enforcing `algorithm: 'HS256'`, `algorithms: ['HS256']`, `issuer: 'event-booking-api'`, `audience: 'event-booking-client'`, valid `ObjectId`, and strict role check. |
| **Test Result** | Verified by `security.test.ts` (`rejects alg:none unsigned JWTs, missing issuer/audience tokens, and invalid sub claims`). |
| **Status** | **Fixed** |

### Finding 4 — Missing Rate Limiting & Request Payload Size Cap (Categories #09, #16, #25)
| Field | Details |
|---|---|
| **Vulnerability** | Rate Limit Bypass & Denial of Service / Unbounded Inputs |
| **Severity** | Medium |
| **Affected File** | `backend/src/middleware/rateLimiters.ts`, `backend/src/app.ts`, `backend/src/validators/*.ts` |
| **Description** | API routes had no `express-rate-limit` protection, no JSON body size cap, and unbounded search/quantity upper limits. |
| **Evidence** | `app.use(express.json())` had no `limit` option and no rate limiter middleware. |
| **Impact** | Brute-force login attempts, giant JSON body DoS, or unsafe integer overflow inputs. |
| **Recommended Fix** | Add `createAuthRateLimiter` and `createApiRateLimiter`, `express.json({ limit: '16kb' })`, `413 PAYLOAD_TOO_LARGE` error mapping, and explicit `.max()` bounds across Zod schemas. |
| **Test Result** | Verified by `security.test.ts` (`429 RATE_LIMIT_EXCEEDED`, `413 PAYLOAD_TOO_LARGE`, `400` on `1e30` tickets). |
| **Status** | **Fixed** |

---

## 3. Complete 30-Category Coverage Summary

| # | Category | Status | Control / Evidence |
|---:|---|---|---|
| 1 | Broken Access Control | **Verified** | `authenticate` + `requireRole('admin')`, `ProtectedRoute`, `auth.test.ts` & `events.test.ts` |
| 2 | IDOR / BOLA | **Verified** | `GET /api/bookings/me` uses `req.user.id`; `cancelBooking` checks owner (`403`), `cancellation.test.ts` |
| 3 | Exposed API Keys | **Verified** | Zero secrets in `frontend/`; `.env` files gitignored |
| 4 | Price Manipulation | **Verified** | Server-side `ticketPriceCents * tickets`; strips client `totalPrice`, `security.test.ts` |
| 5 | Negative Quantity Exploit | **Verified** | Zod `.int().min(1).max(...)` + Mongoose `min` validators; `booking.test.ts` & `security.test.ts` |
| 6 | Fake Payment | **Not Applicable** | No payment processing in scope (`requirements.md` §13) |
| 7 | Coupon & Reward Abuse | **Not Applicable** | No coupons/rewards in scope; atomic inventory & single-cancel verified (`BR-10`, `BR-14`) |
| 8 | Privilege Escalation | **Verified** | Public register forces `role: 'user'`; admin via controlled `seedAdmin`, `auth.test.ts` |
| 9 | Auth & OTP Bypass | **Verified** | `bcryptjs` hash verify + `authRateLimiter` (no OTP flow), `auth.test.ts` & `security.test.ts` |
| 10 | Prompt Injection | **Not Applicable** | App itself has no AI/LLM integration (`requirements.md` §13) |
| 11 | Cross-Site Scripting (XSS) | **Verified** | React JSX escaping (no `dangerouslySetInnerHTML`), `helmet()` headers |
| 12 | Malicious File Upload | **Not Applicable** | No file upload/download endpoints |
| 13 | Environment Variable Exposure | **Verified** | `.env` gitignored; `validateEnv` enforces production secret |
| 14 | SQL / NoSQL Injection | **Verified** | Zod rejects non-strings (`$ne` objects) at HTTP boundary; `escapeRegex` in search; `security.test.ts` |
| 15 | JWT Vulnerabilities | **Verified** | Explicit `HS256`, `issuer`, `audience`, expiry, `ObjectId` & role validation (`utils/jwt.ts`) |
| 16 | Rate Limit Bypass & DoS | **Verified** | `express-rate-limit` (`429`) + `16kb` body limit (`413`), `security.test.ts` |
| 17 | Row-Level Security Bypass | **Not Applicable (MongoDB)** | App-layer user scoping enforced & tested across accounts |
| 18 | Predictable Security Tokens | **Verified** | `bcryptjs` random salts + HMAC-SHA256 JWTs |
| 19 | Cross-Site Request Forgery | **Verified** | Stateless `Bearer` header auth (no auth cookies); state changes only via POST/PUT/DELETE |
| 20 | CORS Misconfiguration | **Verified** | Explicit `CORS_ORIGIN` allowlist; `*` rejected in production; restricted methods/headers |
| 21 | Server-Side Request Forgery | **Not Applicable** | Backend makes no outbound HTTP requests to user-supplied URLs |
| 22 | Insecure Session Management | **Verified (Trade-off Noted)** | 24h JWT expiry + `401` auto-logout; SPA uses `localStorage` (mitigated via XSS controls; `HttpOnly` cookie optional for production) |
| 23 | OAuth / SSO Vulnerabilities | **Not Applicable** | No OAuth/SSO providers |
| 24 | Prototype Pollution | **Verified** | Zod strips unknown keys; verified `__proto__` payload in `security.test.ts` |
| 25 | Regular Expression DoS | **Verified** | `escapeRegex` + `.max(100)` caps on search queries; linear-time frontend email check |
| 26 | WebSocket Hijacking | **Not Applicable** | No WebSockets |
| 27 | Server-Side Template Injection | **Not Applicable** | JSON REST API + React SPA |
| 28 | Dependency Vulnerabilities | **Verified** | `npm audit` returns `0 vulnerabilities` in both `backend/` and `frontend/` |
| 29 | Mass Assignment | **Verified** | Explicit field allowlists in Zod & services; tested in `security.test.ts` |
| 30 | Security Misconfiguration | **Verified** | `helmet()`, `x-powered-by` disabled, safe `errorHandler` (no stack traces), JSON 404, graceful shutdown |

---

## 4. Pre-Deployment Security Checklist (PDF Section 7)

- [x] All API endpoints have appropriate authorization (`authenticate` + `requireRole('admin')`).
- [x] Resource ownership is validated (`GET /api/bookings/me`, `POST /api/bookings/:id/cancel`).
- [x] No confidential API keys are exposed in frontend or Git.
- [x] Prices are calculated and verified server-side (`ticketPriceCents * tickets` snapshot).
- [x] Authentication is secured (`bcryptjs`, `authRateLimiter`, constant-message `401`).
- [x] User inputs are validated on the backend (Zod schemas + ObjectId checks + integer bounds).
- [x] Database queries are protected against NoSQL injection (`Zod` + `escapeRegex`).
- [x] File uploads: *N/A (not present in application)*.
- [x] JWT security is implemented (`HS256` allowlist, `issuer`, `audience`, `exp`).
- [x] Rate limiting and payload size protection are enabled (`429` & `413`).
- [x] Database access & document isolation policies are verified.
- [x] AI tools: *N/A in runtime application*.
- [x] Dependencies are scanned (`npm audit`: `0` vulnerabilities in backend and frontend).
- [x] Production configurations are hardened (`validateEnv` production checks, `helmet()`, `CORS_ORIGIN` allowlist, no stack trace leaks).
- [x] Security regression tests have passed (`security.test.ts` + full 83-test suite).
