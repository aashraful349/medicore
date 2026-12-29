# MediCore Backend (`server/`)

Express.js + TypeScript + PostgreSQL + Prisma 7 + Socket.IO backend for the **MediCore** multi-branch healthcare and diagnostic center management system.

## 1. Architecture

```text
server/
├── prisma/
│   ├── migrations/              # SQL migrations + PostgreSQL GiST/CHECK/Trigger constraints
│   ├── schema.prisma            # 27 models, 17 enums, UUID PKs, Decimal(12,2), UTC Timestamptz(3)
│   └── seed.ts                  # Idempotent realistic seed data
├── prisma.config.ts             # Prisma 7 CLI & datasource configuration
├── src/
│   ├── config/
│   │   ├── database.ts          # PrismaClient singleton using @prisma/adapter-pg
│   │   ├── env.ts               # Zod-validated environment configuration
│   │   ├── logger.ts            # Pino structured logger (pretty in dev, redacted secrets)
│   │   └── socket.ts            # JWT-authenticated Socket.IO server & room authorization
│   ├── middleware/
│   │   ├── auth.middleware.ts           # authenticate, authorize, requireBranchAccess, requireSelfOrRoles
│   │   ├── error.middleware.ts          # Centralized error normalization (AppError, Zod, Prisma, Multer, JSON)
│   │   ├── not-found.middleware.ts      # Structured 404 handler
│   │   ├── rate-limit.middleware.ts     # express-rate-limit for auth routes
│   │   ├── request-logger.middleware.ts # HTTP logging with x-request-id
│   │   └── validate.middleware.ts       # Zod request validator (body, query, params)
│   ├── modules/
│   │   ├── analytics/           # DB-aggregated KPIs & trends
│   │   ├── appointments/        # Concurrency-safe booking, rescheduling, lifecycle
│   │   ├── audit-logs/          # Append-only audit log queries (ADMIN)
│   │   ├── auth/                # Register, login, refresh rotation, logout, password reset
│   │   ├── billing/             # Invoices, Decimal math, idempotent payments, receipts, refunds
│   │   ├── branches/            # Multi-branch management & UserBranchAccess
│   │   ├── diagnostics/         # Test catalog, multi-test orders, samples, reports & review
│   │   ├── doctors/             # Specializations, branch assignments, schedules & slots
│   │   ├── health/              # Health check endpoint
│   │   ├── notifications/       # Persisted notifications, Socket.IO & simulated email
│   │   ├── patients/            # Centralized patient profiles & search
│   │   ├── queues/              # Real-time queue management & atomic serial counters
│   │   └── index.ts             # Central /api/v1 router
│   ├── types/                   # API contracts, Express Request augmentation, Socket.IO types
│   ├── utils/                   # AppError, api-response, jwt, password, cookies, money, storage, schedule-time
│   ├── app.ts                   # Express app factory
│   └── server.ts                # HTTP server, Socket.IO init & graceful shutdown
└── tests/                       # Vitest + Supertest unit & integration tests
```

Each feature module separates `*.routes.ts` → `*.controller.ts` → `*.service.ts` → `*.repository.ts`, with `*.validation.ts` (Zod) and `*.types.ts`.

## 2. Installation & Environment Setup

```bash
cd server
npm install
cp .env.example .env
```

### Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `PORT` | No | `5000` | HTTP + Socket.IO server port |
| `API_PREFIX` | No | `/api/v1` | Base API route prefix |
| `LOG_LEVEL` | No | `info` | Pino log level (`debug` in `.env.example`) |
| `CORS_ORIGIN` | No | `http://localhost:5173` | Comma-separated allowed frontend origins |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection string (`postgresql://...`) |
| `JWT_ACCESS_SECRET` | **Yes** | — | Secret for access JWTs (min 16 chars; 32+ recommended) |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token TTL |
| `JWT_REFRESH_SECRET` | **Yes** | — | Secret for refresh JWTs (min 16 chars; 32+ recommended) |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token & cookie TTL |

## 3. PostgreSQL & Prisma 7 Setup

Prisma 7 uses [prisma.config.ts](file:///mnt/Data/Study/job%20tasks/medicore/server/prisma.config.ts) for CLI datasource configuration and `@prisma/adapter-pg` at runtime.

```bash
# Generate Prisma Client
npm run prisma:generate

# Validate schema
npx prisma validate

# Apply existing migrations to PostgreSQL
npm run prisma:migrate:deploy

# Create & apply a new migration during development
npm run prisma:migrate

# Seed realistic demo data (idempotent)
npm run prisma:seed

# Open Prisma Studio
npm run prisma:studio
```

Seeded demo accounts (password: `Password123!`):
- `admin@medicore.local` (`ADMIN`)
- `reception.hq@medicore.local`, `reception.north@medicore.local` (`RECEPTIONIST`)
- `dr.rahman@medicore.local`, `dr.patel@medicore.local`, `dr.chen@medicore.local` (`DOCTOR`)
- `lab.tech1@medicore.local`, `lab.tech2@medicore.local` (`LAB_TECHNICIAN`)
- `lab.reviewer@medicore.local` (`LAB_REVIEWER`)
- `alice.morgan@example.com`, `marcus.bennett@example.com`, `sofia.alvarez@example.com` (`PATIENT`)

## 4. Authentication, RBAC & Branch Permissions

- **Authentication**: `POST /api/v1/auth/login` and `/register` return a short-lived `accessToken` (`Authorization: Bearer <token>`) and set an `HttpOnly` refresh cookie (`medicore_refresh_token`, `SameSite=Strict` + `Secure` in production, `SameSite=Lax` in development). `POST /api/v1/auth/refresh` rotates refresh tokens and revokes all user sessions on replay.
- **Role-Based Access Control (RBAC)**: `authorize(...RoleName)` enforces permissions for `PATIENT`, `RECEPTIONIST`, `DOCTOR`, `LAB_TECHNICIAN`, `LAB_REVIEWER`, and `ADMIN`.
- **Branch-Level Permissions**: `UserBranchAccess` restricts non-`ADMIN` staff to their assigned active branches (`revokedAt IS NULL`).
- **Resource-Level Ownership**: `requireSelfOrRoles` ensures patients only access their own records, appointments, queue positions, published diagnostic reports, invoices, receipts, and notifications.

## 5. API Reference & Examples

Full OpenAPI 3.0.3 specification: [docs/openapi.yaml](../docs/openapi.yaml).

### Standard Success Response

```json
{
  "success": true,
  "message": "Appointment booked successfully",
  "data": {
    "id": "uuid",
    "appointmentNumber": "APT-2026-A1B2C3D4",
    "status": "CONFIRMED"
  }
}
```

### Standard Error Response

```json
{
  "success": false,
  "message": "Validation failed",
  "code": "BAD_REQUEST",
  "errors": [
    { "field": "email", "message": "Valid email address is required" }
  ],
  "requestId": "550e8400-e29b-41d4-a716-446655440000"
}
```

### Example Requests

```bash
# Login
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"reception.hq@medicore.local","password":"Password123!"}'

# Record partial payment with idempotency key
curl -X POST http://localhost:5000/api/v1/billing/invoices/<INVOICE_ID>/payments \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Idempotency-Key: pay-2026-0001" \
  -H "Content-Type: application/json" \
  -d '{"amount":"75.00","method":"CASH"}'
```

## 6. Socket.IO Real-Time Events & Authorization

- **Handshake Auth**: Clients pass JWT in `auth: { token }` or `Authorization: Bearer <token>`.
- **Automatic User Room**: Connected clients join `user:<userId>` for `notification:new`.
- **Authorized Queue Rooms**:
  - `queue:join_branch` (`{ branchId }`) → Staff with `UserBranchAccess` (or `ADMIN`); `PATIENT` denied.
  - `queue:join_doctor` (`{ branchId, doctorId }`) → Owning `DOCTOR`, branch `RECEPTIONIST`, or `ADMIN`.
  - `queue:join_patient` (`{ patientId }`) → Owning `PATIENT` or clinical/admin staff.
- **Broadcast Events**: `system:connected`, `notification:new`, `queue:entry_created`, `queue:patient_called`, `queue:consultation_started`, `queue:entry_completed`, `queue:entry_skipped`, `queue:entry_cancelled`, `queue:updated`.

## 7. Running, Testing & Production Build

```bash
# Development server (hot reload)
npm run dev

# TypeScript strict check
npm run type-check

# Run all Vitest + Supertest suites
npm test

# Watch mode
npm run test:watch

# Compile production build (outputs to server/dist/)
npm run build

# Start production server
npm start
```
