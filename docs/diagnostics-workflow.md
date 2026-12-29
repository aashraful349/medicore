# MediCore Diagnostic Tests & Laboratory Workflow

This document describes the diagnostic catalog, order/sample lifecycle, report review & publishing workflow, authorization rules, and file storage abstraction implemented in `server/src/modules/diagnostics/` and [storage.ts](file:///mnt/Data/Study/job%20tasks/medicore/server/src/utils/storage.ts).

## 1. End-to-End Diagnostic Workflow

```mermaid
flowchart LR
    A[Order Created] --> B[Sample Collected]
    B --> C[Processing / IN_TESTING]
    C --> D[Result Entered]
    D --> E[Report Draft]
    E --> F[Submitted for Review]
    F -->|LAB_REVIEWER| G{Decision}
    G -->|Approve| H[APPROVED]
    G -->|Reject / Revise| I[REJECTED / REVISION_REQUESTED]
    H --> J[Published]
    J --> K[Patient & Doctor Access + Notification]
```

## 2. Authorization Matrix

- **Catalog (`GET/POST/PATCH /api/v1/diagnostics/tests`)**: All authenticated users can view/search active tests; only `ADMIN` can create or update catalog items.
- **Orders (`POST /orders`, `GET /orders`)**: `RECEPTIONIST` (branch-scoped), `DOCTOR`, and `ADMIN` can create multi-test orders. `PATIENT` can view only their own orders.
- **Samples & Results**: `LAB_TECHNICIAN` (branch-scoped) and `ADMIN` can collect samples (`COLLECTED`), update status (`RECEIVED`, `IN_TESTING` / `PROCESSING` alias, `REJECTED`, `DISPOSED`), assign technicians, and enter test results.
- **Reports & Review**:
  - `LAB_TECHNICIAN` / `ADMIN` create drafts, attach report files, and submit for review (`SUBMITTED_FOR_REVIEW`).
  - `LAB_REVIEWER` / `ADMIN` review (`APPROVED`, `REJECTED`, `REVISION_REQUESTED`) and publish (`publishedAt`).
  - **Self-approval prevention**: A report's author (`authoredById`) is blocked (`403`) from reviewing/approving their own report.
  - **Patient privacy**: `PATIENT` can only view/download reports that belong to them AND are both `APPROVED` and published (`publishedAt != null`). `RECEPTIONIST` is blocked (`403`) from reading medical reports.

## 3. File Storage Abstraction

- Defined by `FileStorageProvider` in [storage.ts](file:///mnt/Data/Study/job%20tasks/medicore/server/src/utils/storage.ts) with `LocalFileStorageProvider` writing to `server/uploads/reports/` in development.
- Validates allowed MIME types (`application/pdf`, `image/png`, `image/jpeg`), file size (`<= 10 MB`), magic-byte signatures, and path-traversal-safe storage keys.
- Designed to swap in cloud object storage (S3 / GCS) without modifying `DiagnosticService` or `DiagnosticController`.

## 4. API Endpoints (`/api/v1/diagnostics`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/tests` | Search & filter diagnostic test catalog (`category`, `sampleType`, `search`). |
| `GET` | `/tests/:testId` | Get diagnostic test details. |
| `POST` | `/tests` | Create diagnostic test (`ADMIN`). |
| `PATCH` | `/tests/:testId` | Update diagnostic test (`ADMIN`). |
| `POST` | `/orders` | Create multi-test diagnostic order. |
| `GET` | `/orders` | List/filter diagnostic orders. |
| `GET` | `/orders/patients/:patientId` | View patient diagnostic orders. |
| `GET` | `/orders/:orderId` | Get diagnostic order details. |
| `PATCH` | `/orders/:orderId/items/:itemId/assign-technician` | Assign `LAB_TECHNICIAN` to an order item. |
| `POST` | `/orders/:orderId/samples` | Record sample collection (`COLLECTED`). |
| `PATCH` | `/samples/:sampleId/status` | Update sample status (`RECEIVED`, `PROCESSING`/`IN_TESTING`, `REJECTED`, `DISPOSED`). |
| `PATCH` | `/orders/:orderId/items/:itemId/result` | Enter test result values (`AWAITING_REVIEW`). |
| `POST` | `/reports` | Create diagnostic report draft. |
| `GET` | `/reports` | List diagnostic reports (patients see published only). |
| `GET` | `/reports/:reportId` | Get diagnostic report details. |
| `PATCH` | `/reports/:reportId` | Update draft/revision-requested report. |
| `POST` | `/reports/:reportId/attachment` | Upload PDF/PNG/JPEG report attachment. |
| `GET` | `/reports/:reportId/attachment` | Download report attachment (enforces report access rules). |
| `POST` | `/reports/:reportId/submit` | Submit report for reviewer evaluation. |
| `POST` | `/reports/:reportId/review` | Approve, reject, or request revision (`LAB_REVIEWER`). |
| `POST` | `/reports/:reportId/publish` | Publish approved report & notify patient. |
