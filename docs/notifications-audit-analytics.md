# MediCore Notifications, Audit Logging & Analytics

This document covers the notification workflow, immutable audit log access, and database-aggregated analytics endpoints.

## 1. Notifications (`/api/v1/notifications`)

### Workflow & Delivery Guarantees

1. Notifications are persisted to PostgreSQL (`notifications` table) with `IN_APP` channel and `sentAt` timestamp.
2. In non-production environments, email delivery is simulated via structured Pino logs (`Simulated email notification delivered`).
3. Real-time Socket.IO `notification:new` events are emitted to the user's private room (`user:<userId>`) **only after** the database transaction commits.
4. Triggered across:
   - Appointment confirmation & cancellation (`appointments.service.ts`)
   - Appointment reminders (`POST /api/v1/notifications/reminders`)
   - Queue turn called (`queues.service.ts`)
   - Diagnostic report published (`diagnostics.service.ts` / `diagnostics.repository.ts`)
   - Payment received & refund processed (`billing.repository.ts`)

### Endpoints

| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/notifications` | Authenticated user | List own notifications (`?isRead=&type=&page=&limit=`) with `meta.unreadCount`. |
| `PATCH` | `/api/v1/notifications/:notificationId/read` | Owner user | Mark a notification as read. |
| `PATCH` | `/api/v1/notifications/read-all` | Authenticated user | Mark all unread notifications as read. |
| `POST` | `/api/v1/notifications/reminders` | `RECEPTIONIST` (branch), `ADMIN` | Dispatch reminders for upcoming appointments (`hoursAhead`, default `24`). |

## 2. Audit Logging (`/api/v1/audit-logs`)

- Append-only `audit_logs` table protected by PostgreSQL `BEFORE UPDATE` and `BEFORE DELETE` triggers (`prevent_audit_log_mutation`).
- Sensitive fields (`passwordHash`, `refreshToken`, `cvv`, `diagnosis`, `findings`, etc.) are never stored or are redacted via `sanitizeAuditValues`.
- Read-only endpoints restricted to `ADMIN`:
  - `GET /api/v1/audit-logs` (`actorId`, `branchId`, `action`, `entityType`, `entityId`, `fromDate`, `toDate`)
  - `GET /api/v1/audit-logs/:auditLogId`

## 3. Analytics (`/api/v1/analytics`)

All analytics endpoints compute results using PostgreSQL `COUNT`, `SUM`, `GROUP BY`, and `DATE_TRUNC` aggregations and support `?branchId=&fromDate=&toDate=`. Non-`ADMIN` staff are scoped to their authorized `UserBranchAccess` branches.

| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/overview` | `ADMIN`, `RECEPTIONIST` | Total patients, appointments, diagnostic orders, and financial summary. |
| `GET` | `/appointments/daily` | `ADMIN`, `RECEPTIONIST`, `DOCTOR` | Daily appointment counts (`total`, `completed`, `cancelled`, `noShow`). |
| `GET` | `/appointments/monthly` | `ADMIN`, `RECEPTIONIST`, `DOCTOR` | Monthly appointment counts. |
| `GET` | `/revenue` | `ADMIN`, `RECEPTIONIST` | Gross/net revenue, discounts, refunds, outstanding balances, and breakdown by payment method. |
| `GET` | `/diagnostics` | `ADMIN`, `LAB_REVIEWER`, `RECEPTIONIST` | Order/report status counts and top 10 requested tests. |
| `GET` | `/doctors` | `ADMIN`, `RECEPTIONIST` | Per-doctor appointment volume and completion/cancellation breakdown. |
| `GET` | `/branches` | `ADMIN`, `RECEPTIONIST` | Per-branch appointments, diagnostic orders, and revenue performance. |
