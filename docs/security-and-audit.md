# MediCore Backend Audit Report & Security Considerations

This document summarizes the quality, security, and reliability audit performed on `server/`.

## 1. Security Review Summary

| Area | Status | Notes |
| --- | --- | --- |
| Authentication & Passwords | Verified | `scrypt` with 16-byte random salt + `timingSafeEqual`; `SHA-256` hashed refresh tokens stored in `refresh_tokens`; rotation + reuse detection revokes all sessions on replay. |
| Token & Cookie Handling | Verified | Short-lived access JWTs (`Bearer`); `HttpOnly` refresh cookie scoped to `/api/v1/auth` (`secure` + `sameSite: 'strict'` in production). |
| RBAC & Branch Isolation | Verified | `authenticate`, `authorize(...roles)`, `requireBranchAccess`, and `requireSelfOrRoles` enforce role, `UserBranchAccess`, and ownership checks. Fixed `PATCH /api/v1/doctors/:doctorId/schedules/:scheduleId` to enforce branch access for non-`ADMIN` staff. |
| SQL Injection | Verified | All database access uses Prisma parameterized queries or tagged template `$queryRaw`. No raw string interpolation in SQL. |
| Input Validation | Verified | All route params, query strings, and request bodies are validated with Zod (`validateRequest`). |
| Rate Limiting & Headers | Verified | `express-rate-limit` protects `/auth/{register,login,forgot-password,reset-password}`; `helmet` + strict `CORS_ORIGINS` allowlist enabled. |
| File Upload & Download | Verified | MIME allowlist (`PDF`, `PNG`, `JPEG`), 10 MB limit, magic-byte signature validation, path-traversal guard, and report ownership checks. Added `MulterError` normalization (`413`/`400`) to `errorHandler`. |
| Socket.IO Security | Verified | JWT handshake authentication middleware; room joins (`branch:*`, `branch:*:doctor:*`, `patient:*`) validated with Zod and authorized against PostgreSQL; broadcast payloads omit sensitive patient PII. |

## 2. Reliability & Data Integrity Summary

- **Concurrency-Safe Booking & Queues**: `appointments_no_doctor_overlap` GiST exclusion constraint prevents double-booking across branches; `queue_counters` atomic `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` prevents duplicate serials.
- **Exact Financial Arithmetic**: All monetary calculations use `Prisma.Decimal` (`ROUND_HALF_UP` to 2 decimals) via [money.ts](file:///mnt/Data/Study/job%20tasks/medicore/server/src/utils/money.ts).
- **Idempotency & Immutability**: Payment endpoint supports `Idempotency-Key` mapped to unique `payments.transaction_reference`; `audit_logs` is protected by PostgreSQL `BEFORE UPDATE` / `BEFORE DELETE` triggers.
- **Graceful Shutdown**: `SIGINT`, `SIGTERM`, `unhandledRejection`, and `uncaughtException` close Socket.IO, HTTP server, and Prisma cleanly with a 10-second timeout.

## 3. Remaining Limitations & Production Considerations

1. **In-Memory Password Reset Store & Rate Limiter**: `AuthService.resetTokenStore` and `express-rate-limit` default to in-memory stores. For multi-instance horizontal scaling, back both with Redis (and add `@socket.io/redis-adapter` for Socket.IO).
2. **Local File Storage**: `LocalFileStorageProvider` writes attachments to `server/uploads/reports/`. Before multi-instance production deployment, implement an S3/GCS `FileStorageProvider`.
3. **Simulated Email & Payment Gateway**: Email delivery logs to Pino in non-production, and `SimulatedPaymentGateway` mocks online charges/refunds. Wire real SMTP/SES and Stripe/SSLCommerz providers before go-live.
4. **DatabaseSSL Warning (`pg`)**: `pg` emits a deprecation notice for `sslmode=require` in `.env`; switch to `sslmode=verify-full` when updating production connection strings.
5. **Audit Log Coverage**: Integration tests mock the Prisma client boundary in memory for fast deterministic CI execution; live PostgreSQL constraint verification (`appointments_no_doctor_overlap`, `audit_logs` trigger, concurrent `queue_counters`) was executed directly against the configured PostgreSQL database.
