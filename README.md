# MediCore

**MediCore** is a multi-branch healthcare and diagnostic center management system built with a monorepo architecture separating the frontend (`client/`) and backend (`server/`).

## Monorepo Structure

```text
medicore/
├── client/          # Frontend application (React 19, TypeScript, Vite, Tailwind CSS)
├── server/          # Backend REST API, PostgreSQL/Prisma ORM, & Socket.IO server
├── docs/            # Shared architecture, ER diagram, OpenAPI spec, & workflow docs
└── README.md        # Monorepo overview & setup guide
```

## Technology Stack

- **Frontend**: React 19, TypeScript (strict mode), Vite 6, Tailwind CSS 4, React Router 7, TanStack Query 5, React Hook Form, Zod, Axios, Recharts, Socket.IO Client
- **Backend**: Node.js (>=20), Express.js 5, TypeScript (strict mode), Zod, Pino
- **Database**: PostgreSQL + Prisma ORM v7 (`@prisma/adapter-pg`)
- **Authentication & Security**: JWT (access + HTTP-only rotated refresh cookies), `scrypt`, `helmet`, `cors`, `express-rate-limit`
- **Real-Time**: Socket.IO (JWT-authenticated rooms)
- **Testing**: Vitest & Supertest

## Prerequisites

- **Node.js** `>= 20.0.0` (verified on `v24.21.0`)
- **npm** `>= 10`
- **PostgreSQL** `>= 14` (local or hosted, e.g., Prisma Postgres)

## Installation & Setup

### 1. Backend (`server/`)

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env` and set `DATABASE_URL`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` (at least 16 characters; 32+ recommended).

### 2. Database Setup & Seeding

```bash
cd server
npm run prisma:generate
npm run prisma:migrate:deploy
npm run prisma:seed
```

### 3. Running the Backend

```bash
cd server

# Development (hot reload)
npm run dev

# Type-check, build, and test
npm run type-check
npm run build
npm test

# Production
npm start
```

The API listens on `http://localhost:5000` with base prefix `/api/v1` (health check: `GET /api/v1/health`).

### 4. Frontend (`client/`)

```bash
cd client
npm install
cp .env.example .env

# Development (http://localhost:5173)
npm run dev

# Type-check, build, and test
npm run type-check
npm run build
npm test
```

Ensure `CORS_ORIGIN` in `server/.env` matches the frontend dev server URL (default: `http://localhost:5173`). See [Frontend README](client/README.md) for full details.

## Documentation Index

- [Frontend README](client/README.md)
- [Backend README](server/README.md)
- [OpenAPI 3.0 Specification](docs/openapi.yaml)
- [ER Diagram & Database Decisions](docs/er-diagram.md)
- [Core Clinical Modules (Branches, Patients, Doctors, Appointments)](docs/api-core-modules.md)
- [Real-Time Queues (REST & Socket.IO)](docs/queues-realtime.md)
- [Diagnostic Tests & Lab Reports](docs/diagnostics-workflow.md)
- [Billing, Payments & Refunds](docs/billing-workflow.md)
- [Notifications, Audit Logs & Analytics](docs/notifications-audit-analytics.md)
- [Security & Reliability Audit](docs/security-and-audit.md)
