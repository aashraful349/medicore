# MediCore Core Modules API Reference

Base prefix: `/api/v1` (all endpoints require `Authorization: Bearer <accessToken>`).

## 1. Branch Management (`/api/v1/branches`)

| Method | Endpoint | Roles | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/branches` | All authenticated | List active branches (`includeInactive=true` for `ADMIN`), filter by `city` or `search`. |
| `GET` | `/api/v1/branches/:branchId` | All authenticated | Get branch details. |
| `POST` | `/api/v1/branches` | `ADMIN` | Create a new branch. |
| `PATCH` | `/api/v1/branches/:branchId` | `ADMIN` | Update branch info, opening hours, timezone, or active state. |
| `GET` | `/api/v1/branches/:branchId/users` | `ADMIN` | List active user-to-branch access grants. |
| `POST` | `/api/v1/branches/:branchId/users` | `ADMIN` | Assign (or reactivate) user branch access (`UserBranchAccess`). |
| `DELETE` | `/api/v1/branches/:branchId/users/:userId` | `ADMIN` | Revoke user branch access non-destructively (`revokedAt`). |

## 2. Patient Management (`/api/v1/patients`)

Centralized patient profiles shared across all branches.

| Method | Endpoint | Authorization | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/patients` | `RECEPTIONIST` (branch-scoped), `ADMIN` | Register a centralized patient and generate a unique `MC-P-<YEAR>-<HEX>` ID. |
| `GET` | `/api/v1/patients` | `RECEPTIONIST`, `DOCTOR`, `LAB_TECHNICIAN`, `LAB_REVIEWER`, `ADMIN` | Search by `search`, `patientCode`, `phone`, `email`, `branchId`. |
| `GET` | `/api/v1/patients/:patientId` | Owner `PATIENT` or clinical/admin roles | View centralized patient profile. |
| `PATCH` | `/api/v1/patients/:patientId` | Owner `PATIENT` (contact/clinical self-fields), `RECEPTIONIST`, `ADMIN` | Update patient profile. |
| `GET` | `/api/v1/patients/:patientId/appointments` | Owner `PATIENT`, `RECEPTIONIST`, `DOCTOR`, `ADMIN` | View patient appointment history across all branches. |

## 3. Doctor Management (`/api/v1/doctors`)

Supports multi-branch assignments and per-branch weekly schedules.

| Method | Endpoint | Authorization | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/doctors/specializations` | All authenticated | List active specializations. |
| `POST` | `/api/v1/doctors/specializations` | `ADMIN` | Create a specialization. |
| `PATCH` | `/api/v1/doctors/specializations/:specializationId` | `ADMIN` | Update specialization. |
| `POST` | `/api/v1/doctors` | `ADMIN` | Create a doctor profile for a `DOCTOR` user. |
| `GET` | `/api/v1/doctors` | All authenticated | List/search doctors by `branchId`, `specializationId`, `search`. |
| `GET` | `/api/v1/doctors/:doctorId` | All authenticated | View doctor profile, specializations, and branch assignments. |
| `PATCH` | `/api/v1/doctors/:doctorId` | Owner `DOCTOR`, `ADMIN` | Update doctor profile and specializations. |
| `POST` | `/api/v1/doctors/:doctorId/branches` | `ADMIN` | Assign doctor to a branch (`DoctorBranch`) with optional room and fee override. |
| `DELETE` | `/api/v1/doctors/:doctorId/branches/:branchId` | `ADMIN` | Deactivate doctor-branch assignment. |
| `GET` | `/api/v1/doctors/:doctorId/schedules` | All authenticated | List doctor schedules (`?branchId=&dayOfWeek=`). |
| `POST` | `/api/v1/doctors/:doctorId/schedules` | `ADMIN`, `RECEPTIONIST` (branch-scoped) | Create branch schedule; prevents overlapping weekday schedules across branches. |
| `PATCH` | `/api/v1/doctors/:doctorId/schedules/:scheduleId` | `ADMIN`, `RECEPTIONIST` | Update or deactivate schedule. |
| `GET` | `/api/v1/doctors/:doctorId/availability` | All authenticated | Compute open slots for `branchId` + `date` (`YYYY-MM-DD`) subtracting booked appointments across all branches. |
| `GET` | `/api/v1/doctors/:doctorId/appointments` | Owner `DOCTOR`, `RECEPTIONIST`, `ADMIN` | View doctor appointment history. |

## 4. Appointment Management (`/api/v1/appointments`)

### Validation & Concurrency Guarantees

- Validates active branch, active patient, active doctor, active `DoctorBranch` assignment, future time range, duration (`5–240` min), and matching `DoctorSchedule` in the branch's IANA timezone.
- Executes inside a PostgreSQL transaction backed by the `appointments_no_doctor_overlap` GiST exclusion constraint. Concurrent overlapping bookings for the same doctor (even across different branches) result in one success (`201`) and one `409 Conflict`.

### Endpoints

| Method | Endpoint | Authorization | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/appointments` | `PATIENT` (self), `RECEPTIONIST` (branch-scoped), `ADMIN` | Book an appointment (`PENDING` for patients, `CONFIRMED` for staff). |
| `GET` | `/api/v1/appointments` | `PATIENT` (self), `DOCTOR` (self), `RECEPTIONIST` (branch-scoped), `ADMIN` | Search & filter appointments (`patientId`, `doctorId`, `branchId`, `status`, `type`, `date`, `fromDate`, `toDate`, `search`). |
| `GET` | `/api/v1/appointments/by-patient/:patientId` | `PATIENT` (self), `RECEPTIONIST`, `DOCTOR`, `ADMIN` | Filter appointments by patient. |
| `GET` | `/api/v1/appointments/by-doctor/:doctorId` | `DOCTOR` (self), `RECEPTIONIST`, `ADMIN` | Filter appointments by doctor. |
| `GET` | `/api/v1/appointments/by-branch/:branchId` | `RECEPTIONIST` (branch-scoped), `DOCTOR`, `ADMIN` | Filter appointments by branch. |
| `GET` | `/api/v1/appointments/by-date/:date` | `RECEPTIONIST` (branch-scoped), `DOCTOR` (self), `ADMIN` | Filter appointments by calendar date (`YYYY-MM-DD`). |
| `GET` | `/api/v1/appointments/:appointmentId` | Owning `PATIENT`/`DOCTOR`, branch `RECEPTIONIST`, `ADMIN` | View appointment details. |
| `PATCH` | `/api/v1/appointments/:appointmentId/confirm` | `RECEPTIONIST` (branch-scoped), `DOCTOR`, `ADMIN` | Confirm a `PENDING` appointment. |
| `PATCH` | `/api/v1/appointments/:appointmentId/reschedule` | Owning `PATIENT`, branch `RECEPTIONIST`, `ADMIN` | Reschedule with full schedule & concurrency validation. |
| `PATCH` | `/api/v1/appointments/:appointmentId/cancel` | Owning `PATIENT`/`DOCTOR`, branch `RECEPTIONIST`, `ADMIN` | Cancel appointment (releases exclusion slot). |
| `PATCH` | `/api/v1/appointments/:appointmentId/status` | `RECEPTIONIST` (branch-scoped), `DOCTOR`, `ADMIN` | Transition status (`CHECKED_IN`, `IN_CONSULTATION`, `COMPLETED`, `NO_SHOW`). |
