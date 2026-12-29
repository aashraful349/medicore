# MediCore Real-Time Queue Management (REST & Socket.IO)

This document covers the queue management REST API (`/api/v1/queues`) and real-time Socket.IO architecture implemented in `server/src/modules/queues/` and [socket.ts](file:///mnt/Data/Study/job%20tasks/medicore/server/src/config/socket.ts).

## 1. Architecture & Reliability Guarantees

- **PostgreSQL as Source of Truth**: Every queue entry, serial number, and status transition is persisted in PostgreSQL (`queue_entries` + `queue_counters`) inside a database transaction.
- **Atomic Serial Generation**: `queue_counters` is incremented atomically per `(branch_id, queue_date, scope_key)` via `INSERT ... ON CONFLICT DO UPDATE ... RETURNING current_serial`, preventing duplicate serials under concurrent check-ins.
- **Post-Commit Broadcasts**: Socket.IO events are emitted **only after** the Prisma transaction commits.
- **Reconnection Recovery**: Clients reconnecting after a network drop fetch the authoritative state via `GET /api/v1/queues/snapshot` (staff) or `GET /api/v1/queues/patients/:patientId/position` (patients).
- **Status Mapping**: The PostgreSQL `QueueStatus` enum uses `WAITING`, `CALLED`, `IN_SERVICE`, `COMPLETED`, `SKIPPED`, `CANCELLED`. API inputs also accept `IN_PROGRESS` as an alias for `IN_SERVICE`.

## 2. REST API Endpoints (`/api/v1/queues`)

All endpoints require `Authorization: Bearer <accessToken>`.

| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/queues` | `RECEPTIONIST` (branch), `ADMIN` | Create a queue entry for an eligible patient visit (`appointmentId` or `testOrderId` optional). |
| `GET` | `/api/v1/queues/snapshot` | `RECEPTIONIST`, `DOCTOR`, `LAB_TECHNICIAN`, `ADMIN` (branch) | Fetch full branch queue snapshot, summary counts, and estimated wait times. |
| `POST` | `/api/v1/queues/call-next` | `RECEPTIONIST`, `DOCTOR`, `LAB_TECHNICIAN`, `ADMIN` (branch) | Atomically select and call the next `WAITING` patient (`EMERGENCY > URGENT > NORMAL`, then lowest `serialNumber`). |
| `GET` | `/api/v1/queues/:queueEntryId/position` | `PATIENT` (self), `RECEPTIONIST`, `DOCTOR`, `ADMIN` | Get current queue position, patients ahead, and estimated wait time for a queue entry. |
| `GET` | `/api/v1/queues/patients/:patientId/position` | `PATIENT` (self), `RECEPTIONIST`, `DOCTOR`, `ADMIN` | Get active queue positions for a patient on a date. |
| `PATCH` | `/api/v1/queues/:queueEntryId/assign-doctor` | `RECEPTIONIST` (branch), `ADMIN` | Assign or reassign a doctor to a queue entry. |
| `PATCH` | `/api/v1/queues/:queueEntryId/status` | `RECEPTIONIST`, `DOCTOR` (own), `LAB_TECHNICIAN`, `ADMIN` | Update queue status (`IN_SERVICE`/`IN_PROGRESS`, `COMPLETED`, `SKIPPED`, `CANCELLED`, etc.). |
| `POST` | `/api/v1/queues/:queueEntryId/start` | `DOCTOR` (own), `LAB_TECHNICIAN`, `ADMIN` | Convenience endpoint to start consultation/service (`IN_SERVICE`). |
| `POST` | `/api/v1/queues/:queueEntryId/complete` | `DOCTOR` (own), `LAB_TECHNICIAN`, `RECEPTIONIST`, `ADMIN` | Mark queue entry `COMPLETED` (syncs linked appointment to `COMPLETED`). |
| `POST` | `/api/v1/queues/:queueEntryId/skip` | `RECEPTIONIST`, `DOCTOR` (own), `LAB_TECHNICIAN`, `ADMIN` | Mark queue entry `SKIPPED`. |
| `POST` | `/api/v1/queues/:queueEntryId/cancel` | `RECEPTIONIST` (branch), `ADMIN` | Mark queue entry `CANCELLED`. |

## 3. Socket.IO Security & Rooms

- **Handshake Authentication**: Every connection must provide a valid access JWT in `socket.handshake.auth.token` or the `Authorization: Bearer <token>` header.
- **Room Authorization**:
  - `queue:join_branch` (`branch:<branchId>`): Staff only; verified against `UserBranchAccess` (`ADMIN` allowed for active branches, `PATIENT` denied).
  - `queue:join_doctor` (`branch:<branchId>:doctor:<doctorId>`): Allowed for the owning `DOCTOR`, branch `RECEPTIONIST`, or `ADMIN`.
  - `queue:join_patient` (`patient:<patientId>`): Allowed for the owning `PATIENT` or clinical/admin staff.
- **Payload Validation & Privacy**: All incoming socket payloads are validated with Zod. Broadcast payloads (`QueueBroadcastEntry`) omit patient phone, email, DOB, and clinical notes.

### Client-to-Server Events

- `system:ping`
- `queue:join_branch` `{ branchId }` / `queue:leave_branch` `{ branchId }`
- `queue:join_doctor` `{ branchId, doctorId }` / `queue:leave_doctor` `{ branchId, doctorId }`
- `queue:join_patient` `{ patientId }` / `queue:leave_patient` `{ patientId }`

### Server-to-Client Events

- `system:connected`
- `queue:entry_created`
- `queue:patient_called`
- `queue:consultation_started`
- `queue:entry_completed`
- `queue:entry_skipped`
- `queue:entry_cancelled`
- `queue:updated` (live `waitingCount` and `inServiceCount` summary)
