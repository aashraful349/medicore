# MediCore Frontend (`client/`)

React + TypeScript + Vite web application for the **MediCore** multi-branch healthcare and diagnostic center management system.

## Technology Stack

- **Framework**: React 19, TypeScript (strict mode), Vite 6
- **Styling**: Tailwind CSS 4
- **Routing**: React Router 7
- **Data Fetching**: TanStack Query 5 + Axios (centralized client with HTTP-only refresh cookie interceptor)
- **Forms & Validation**: React Hook Form + Zod
- **Charts**: Recharts
- **Real-Time**: Socket.IO Client (JWT-authenticated rooms for live queues & notifications)
- **Testing**: Vitest, React Testing Library, jsdom

## Implemented Modules

- **Authentication & Role Navigation**: Login, patient registration, automatic refresh token rotation, logout / sign-out all devices, profile page, protected routes, and branch-aware dashboards for all 6 roles (`PATIENT`, `RECEPTIONIST`, `DOCTOR`, `LAB_TECHNICIAN`, `LAB_REVIEWER`, `ADMIN`).
- **Patients**: Search, filter, register, edit, view centralized profile & appointment history, patient self-service medical profile.
- **Doctors & Schedules**: Physician directory, specialization management, multi-branch assignments, weekly schedules, live slot availability checker, doctor self-service schedule.
- **Branches (`ADMIN`)**: Paginated branch directory, create/edit branch, branch detail view, user-to-branch access assignment & revocation.
- **Appointments**: Live slot-based booking, confirmation, rescheduling, cancellation with reason, allowed status transitions, detail view.
- **Live Queues**: Branch-aware live queue board with Socket.IO real-time updates, token issuance, `Call next`, doctor assignment, consultation start/complete/skip/cancel, patient live queue status page.
- **Diagnostics & Reports**: Multi-test order creation, sample collection & processing, result entry, draft report creation/editing with attachment upload/download, submission, reviewer approve/reject/revision workflow, publishing, patient published reports view.
- **Billing & Payments**: Itemized invoice creation & management, partial payments (with idempotency key & dev gateway failure simulation), official receipt viewer, void invoice, refund request & admin review workflow.
- **Notifications**: Header bell icon with live unread badge, paginated inbox with read/unread & type filters, mark read / mark all read, real-time Socket.IO delivery, appointment reminder trigger (`RECEPTIONIST` / `ADMIN`).
- **Admin Analytics**: Branch & date-range filtered KPI cards, daily/monthly appointment charts, revenue by payment method chart, branch performance table, doctor appointment stats, top diagnostic tests.

## Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_APP_NAME` | Application display name | `MediCore` |
| `VITE_API_BASE_URL` | Backend REST API base URL | `http://localhost:5000/api/v1` |
| `VITE_SOCKET_URL` | Backend Socket.IO server URL | `http://localhost:5000` |

## Setup & Commands

```bash
cd client
npm install
cp .env.example .env

# Development server (http://localhost:5173)
npm run dev

# Type-check
npm run type-check

# Production build
npm run build

# Preview production build
npm run preview

# Run frontend tests (Vitest)
npm run test
```

## Notes & Remaining Gaps

- `/admin/audit-logs` currently renders `SectionPlaceholderPage` (backend endpoint exists under `/api/v1/audit-logs`).
- No ESLint script is configured in `client/package.json`.
- `POST /api/v1/doctors` and `POST /api/v1/branches/:branchId/users` require a user UUID because the backend does not expose a `GET /api/v1/users` directory endpoint.
