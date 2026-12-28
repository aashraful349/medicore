-- Custom PostgreSQL constraints that Prisma schema syntax cannot express natively.

-- 1. Enable btree_gist for exclusion constraints combining scalar (=) and range (&&) operators.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Prevent overlapping active doctor appointments across ALL branches (concurrency-safe at DB level).
--    Cancelled and no-show appointments release the time slot.
ALTER TABLE "appointments"
  ADD CONSTRAINT "appointments_valid_time_range"
  CHECK ("scheduled_end_at" > "scheduled_start_at");

ALTER TABLE "appointments"
  ADD CONSTRAINT "appointments_no_doctor_overlap"
  EXCLUDE USING gist (
    "doctor_id" WITH =,
    tstzrange("scheduled_start_at", "scheduled_end_at", '[)') WITH &&
  )
  WHERE ("status" NOT IN ('CANCELLED', 'NO_SHOW'));

-- 3. Doctor & schedule integrity checks.
ALTER TABLE "doctors"
  ADD CONSTRAINT "doctors_non_negative_experience" CHECK ("years_experience" >= 0),
  ADD CONSTRAINT "doctors_non_negative_fee" CHECK ("consultation_fee" >= 0);

ALTER TABLE "doctor_branches"
  ADD CONSTRAINT "doctor_branches_non_negative_fee"
  CHECK ("consultation_fee" IS NULL OR "consultation_fee" >= 0);

ALTER TABLE "doctor_schedules"
  ADD CONSTRAINT "doctor_schedules_valid_day_of_week" CHECK ("day_of_week" BETWEEN 0 AND 6),
  ADD CONSTRAINT "doctor_schedules_valid_slot_duration" CHECK ("slot_duration_minutes" > 0),
  ADD CONSTRAINT "doctor_schedules_valid_time_range"
  CHECK (
    "start_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    AND "end_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
    AND "start_time" < "end_time"
  );

-- 4. Queue sequence integrity checks.
ALTER TABLE "queue_counters"
  ADD CONSTRAINT "queue_counters_non_negative_serial" CHECK ("current_serial" >= 0);

ALTER TABLE "queue_entries"
  ADD CONSTRAINT "queue_entries_positive_serial" CHECK ("serial_number" > 0);

-- 5. Diagnostics integrity checks.
ALTER TABLE "diagnostic_tests"
  ADD CONSTRAINT "diagnostic_tests_valid_price_and_tat"
  CHECK ("unit_price" >= 0 AND "turnaround_hours" > 0);

ALTER TABLE "test_order_items"
  ADD CONSTRAINT "test_order_items_non_negative_price" CHECK ("price_at_order" >= 0);

ALTER TABLE "diagnostic_reports"
  ADD CONSTRAINT "diagnostic_reports_positive_version" CHECK ("version" >= 1);

-- Guarantee at most one latest report per test order.
CREATE UNIQUE INDEX "diagnostic_reports_one_latest_per_order"
  ON "diagnostic_reports" ("test_order_id")
  WHERE ("is_latest" = true);

-- 6. Financial integrity checks (non-negative totals & strictly positive transactions).
ALTER TABLE "invoices"
  ADD CONSTRAINT "invoices_non_negative_amounts"
  CHECK (
    "subtotal" >= 0
    AND "discount_amount" >= 0
    AND "tax_amount" >= 0
    AND "total_amount" >= 0
    AND "paid_amount" >= 0
    AND "refunded_amount" >= 0
    AND "balance_due" >= 0
  );

ALTER TABLE "invoice_items"
  ADD CONSTRAINT "invoice_items_valid_amounts"
  CHECK (
    "quantity" > 0
    AND "unit_price" >= 0
    AND "discount_amount" >= 0
    AND "tax_amount" >= 0
    AND "line_total" >= 0
  );

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_positive_amount" CHECK ("amount" > 0);

ALTER TABLE "refunds"
  ADD CONSTRAINT "refunds_positive_amount" CHECK ("amount" > 0);

-- 7. Enforce append-only immutability on audit logs.
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only; % operations are not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_logs_prevent_update"
  BEFORE UPDATE ON "audit_logs"
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_log_mutation();

CREATE TRIGGER "audit_logs_prevent_delete"
  BEFORE DELETE ON "audit_logs"
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_log_mutation();
