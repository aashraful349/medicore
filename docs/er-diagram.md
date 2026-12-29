# MediCore Entity-Relationship (ER) Diagram

This document visualizes the PostgreSQL database architecture for **MediCore**, defined in [schema.prisma](file:///mnt/Data/Study/job%20tasks/medicore/server/prisma/schema.prisma) with custom PostgreSQL constraints in `server/prisma/migrations/20261228194000_add_postgresql_constraints/migration.sql`.

## Overview ER Diagram

```mermaid
erDiagram
    Role ||--o{ User : "assigned to"
    User ||--o{ RefreshToken : "owns sessions"
    User ||--o{ UserBranchAccess : "granted access"
    Branch ||--o{ UserBranchAccess : "scopes access"
    User ||--o| Patient : "optional portal login"
    User ||--o| Doctor : "staff profile"

    Branch ||--o{ Patient : "registered at"
    Branch ||--o{ DoctorBranch : "hosts"
    Doctor ||--o{ DoctorBranch : "works at"
    Doctor ||--o{ DoctorSpecialization : "has"
    Specialization ||--o{ DoctorSpecialization : "categorizes"

    Doctor ||--o{ DoctorSchedule : "defines availability"
    Branch ||--o{ DoctorSchedule : "hosts schedule"

    Patient ||--o{ Appointment : "books"
    Doctor ||--o{ Appointment : "attends"
    Branch ||--o{ Appointment : "hosts"
    DoctorSchedule ||--o{ Appointment : "slots"

    Appointment ||--o| Consultation : "results in"
    Patient ||--o{ Consultation : "receives"
    Doctor ||--o{ Consultation : "conducts"
    Branch ||--o{ Consultation : "recorded at"

    Branch ||--o{ QueueCounter : "tracks serials"
    Branch ||--o{ QueueEntry : "maintains queue"
    Patient ||--o{ QueueEntry : "waits in"
    Doctor ||--o{ QueueEntry : "optional doctor queue"
    Appointment ||--o| QueueEntry : "checks in to"
    TestOrder ||--o| QueueEntry : "diagnostic queue"

    Patient ||--o{ TestOrder : "subject of"
    Branch ||--o{ TestOrder : "processed at"
    Doctor ||--o{ TestOrder : "orders"
    Consultation ||--o{ TestOrder : "generates"
    User ||--o{ TestOrder : "created by"

    TestOrder ||--o{ TestOrderItem : "contains"
    DiagnosticTest ||--o{ TestOrderItem : "catalog ref"
    TestOrder ||--o{ TestSample : "collects"
    TestOrderItem ||--o{ TestSample : "optional item ref"

    TestOrder ||--o{ DiagnosticReport : "produces versions"
    DiagnosticReport ||--o| DiagnosticReport : "amends previous"
    DiagnosticReport ||--o{ DiagnosticReportReview : "review history"
    User ||--o{ DiagnosticReportReview : "reviewed by"

    Patient ||--o{ Invoice : "billed to"
    Branch ||--o{ Invoice : "issued by branch"
    Appointment ||--o| Invoice : "optional appt invoice"
    TestOrder ||--o| Invoice : "optional order invoice"
    Invoice ||--o{ InvoiceItem : "line items"
    DiagnosticTest ||--o{ InvoiceItem : "optional test ref"
    Invoice ||--o{ Payment : "paid via"
    Payment ||--o{ Refund : "refunded via"
    Invoice ||--o{ Refund : "adjusted by"

    User ||--o{ Notification : "receives"
    Branch ||--o{ Notification : "optional branch"
    User ||--o{ AuditLog : "actor"
    Branch ||--o{ AuditLog : "context branch"
```

## Domain Grouping & Key Constraints

| Domain | Tables | Key Engineering Guarantees |
| --- | --- | --- |
| Identity & Access | `roles`, `users`, `refresh_tokens`, `user_branch_access`, `branches` | UUID PKs, soft delete on `users`, rotated hashed refresh tokens, multi-branch RBAC with revocation history (`revoked_at`) |
| Clinical Directory | `specializations`, `doctors`, `doctor_specializations`, `doctor_branches`, `patients` | Centralized `patients` across branches (optional portal `user_id` for walk-ins), multi-branch doctors with optional branch-level fee override |
| Scheduling & Queues | `doctor_schedules`, `appointments`, `consultations`, `queue_counters`, `queue_entries` | `btree_gist` exclusion constraint preventing overlapping doctor appointments across ALL branches; atomic `queue_counters` upsert for concurrency-safe serials |
| Diagnostics & Lab | `diagnostic_tests`, `test_orders`, `test_order_items`, `test_samples`, `diagnostic_reports`, `diagnostic_report_reviews` | Multi-test orders with `price_at_order` snapshot; sample barcode tracking; versioned reports with partial unique index (`is_latest = true`) and immutable review history |
| Billing & Finance | `invoices`, `invoice_items`, `payments`, `refunds` | `Decimal(12, 2)` for all money fields; partial payments & refunds; non-negative / strictly positive CHECK constraints; `ON DELETE RESTRICT` |
| Observability | `notifications`, `audit_logs` | Multi-channel user notifications; append-only `audit_logs` protected by PostgreSQL `BEFORE UPDATE` and `BEFORE DELETE` trigger |

## Concurrency & History Guarantees

1. **No double-booked doctors (cross-branch)**:
   ```sql
   EXCLUDE USING gist (
     "doctor_id" WITH =,
     tstzrange("scheduled_start_at", "scheduled_end_at", '[)') WITH &&
   )
   WHERE ("status" NOT IN ('CANCELLED', 'NO_SHOW'));
   ```
   Cancelled and no-show appointments automatically release their slot.

2. **Atomic queue serial numbers**:
   Each branch/date/scope (`DOCTOR:<uuid>`, `DIAGNOSTIC`, `BILLING`) increments `queue_counters` inside a PostgreSQL transaction via `INSERT ... ON CONFLICT DO UPDATE ... RETURNING current_serial`, paired with unique `(branch_id, queue_date, scope_key, serial_number)` and `(branch_id, queue_date, token_code)` indexes on `queue_entries`.

3. **UTC timestamps & non-destructive history**:
   - All timestamps use PostgreSQL `TIMESTAMPTZ(3)` (UTC); calendar-only fields use `DATE`.
   - Medical and financial relations use `ON DELETE RESTRICT`, preventing accidental cascading deletion of clinical or ledger records.
   - `audit_logs` rejects direct `UPDATE` and `DELETE` operations via a PostgreSQL trigger.
