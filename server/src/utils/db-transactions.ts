import { Prisma, type Appointment, type AppointmentType, type QueueEntry, type QueuePriority, type QueueType } from '@prisma/client';
import { prisma } from '../config/database';
import { AppError } from './app-error';

export type DbTransactionClient = Prisma.TransactionClient;

const MAX_SERIALIZATION_RETRIES = 3;

function isSerializationError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
    return true;
  }
  if (error instanceof Error && 'code' in error && error.code === '40001') {
    return true;
  }
  return false;
}

function isExclusionViolation(error: unknown): boolean {
  if (error instanceof Error) {
    if ('code' in error && error.code === '23P01') {
      return true;
    }
    if (error.message.includes('appointments_no_doctor_overlap') || error.message.includes('23P01')) {
      return true;
    }
  }
  return false;
}

/**
 * Executes a database operation inside a transaction with automatic retries
 * on PostgreSQL serialization failures (SQLSTATE 40001 / Prisma P2034).
 */
export async function runInTransaction<T>(
  operation: (tx: DbTransactionClient) => Promise<T>,
  options?: {
    isolationLevel?: Prisma.TransactionIsolationLevel;
    maxWait?: number;
    timeout?: number;
  },
): Promise<T> {
  let attempt = 0;

  while (true) {
    attempt += 1;
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: options?.isolationLevel ?? Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: options?.maxWait ?? 5_000,
        timeout: options?.timeout ?? 10_000,
      });
    } catch (error) {
      if (isSerializationError(error) && attempt < MAX_SERIALIZATION_RETRIES) {
        continue;
      }
      throw error;
    }
  }
}

export interface BookAppointmentInput {
  appointmentNumber: string;
  patientId: string;
  doctorId: string;
  branchId: string;
  scheduleId?: string;
  scheduledStartAt: Date;
  scheduledEndAt: Date;
  type?: AppointmentType;
  reason?: string;
  notes?: string;
  bookedById?: string;
}

/**
 * Concurrency-safe appointment booking.
 *
 * Uses a PostgreSQL transaction backed by the `appointments_no_doctor_overlap`
 * GiST exclusion constraint so concurrent bookings for the same doctor across
 * any branch cannot double-book overlapping time slots.
 */
export async function bookAppointmentAtomic(input: BookAppointmentInput): Promise<Appointment> {
  if (input.scheduledEndAt <= input.scheduledStartAt) {
    throw AppError.badRequest('Appointment end time must be after start time');
  }

  try {
    return await runInTransaction(async (tx) => {
      const doctorBranch = await tx.doctorBranch.findUnique({
        where: {
          doctorId_branchId: {
            doctorId: input.doctorId,
            branchId: input.branchId,
          },
        },
        select: { isActive: true },
      });

      if (!doctorBranch || !doctorBranch.isActive) {
        throw AppError.badRequest('Selected doctor is not actively assigned to this branch');
      }

      const data: Prisma.AppointmentUncheckedCreateInput = {
        appointmentNumber: input.appointmentNumber,
        patientId: input.patientId,
        doctorId: input.doctorId,
        branchId: input.branchId,
        scheduledStartAt: input.scheduledStartAt,
        scheduledEndAt: input.scheduledEndAt,
        type: input.type ?? 'IN_PERSON',
        status: 'CONFIRMED',
      };

      if (input.scheduleId !== undefined) data.scheduleId = input.scheduleId;
      if (input.reason !== undefined) data.reason = input.reason;
      if (input.notes !== undefined) data.notes = input.notes;
      if (input.bookedById !== undefined) data.bookedById = input.bookedById;

      return tx.appointment.create({ data });
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (isExclusionViolation(error)) {
      throw AppError.conflict('Doctor already has an overlapping appointment in this time slot');
    }
    throw error;
  }
}

export interface NextQueueSerialInput {
  branchId: string;
  queueDate: Date; // Calendar date (UTC midnight recommended)
  scopeKey: string; // e.g. "DOCTOR:<uuid>", "DIAGNOSTIC", "BILLING"
}

/**
 * Atomically increments and returns the next serial number for a branch/day/scope queue.
 * Safe under high concurrency via PostgreSQL `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`.
 */
export async function getNextQueueSerial(
  tx: DbTransactionClient,
  input: NextQueueSerialInput,
): Promise<number> {
  const dateOnly = input.queueDate.toISOString().slice(0, 10);

  const rows = await tx.$queryRaw<Array<{ current_serial: number }>>`
    INSERT INTO "queue_counters" ("id", "branch_id", "queue_date", "scope_key", "current_serial", "updated_at")
    VALUES (gen_random_uuid(), ${input.branchId}::uuid, ${dateOnly}::date, ${input.scopeKey}, 1, NOW())
    ON CONFLICT ("branch_id", "queue_date", "scope_key")
    DO UPDATE SET
      "current_serial" = "queue_counters"."current_serial" + 1,
      "updated_at" = NOW()
    RETURNING "current_serial"
  `;

  const row = rows[0];
  if (!row) {
    throw AppError.serviceUnavailable('Failed to generate queue serial number');
  }

  return Number(row.current_serial);
}

export interface CreateQueueEntryInput {
  branchId: string;
  queueDate: Date;
  scopeKey: string;
  tokenPrefix: string; // e.g. "DOC", "LAB", "BIL"
  queueType: QueueType;
  priority?: QueuePriority;
  patientId: string;
  doctorId?: string;
  appointmentId?: string;
  testOrderId?: string;
  roomNumber?: string;
  notes?: string;
}

/**
 * Concurrency-safe queue entry creation combining atomic serial generation
 * and queue row insertion inside a single database transaction.
 */
export async function createQueueEntryAtomic(input: CreateQueueEntryInput): Promise<QueueEntry> {
  return runInTransaction(async (tx) => {
    const serialNumber = await getNextQueueSerial(tx, {
      branchId: input.branchId,
      queueDate: input.queueDate,
      scopeKey: input.scopeKey,
    });

    const tokenCode = `${input.tokenPrefix}-${String(serialNumber).padStart(3, '0')}`;
    const queueDateUtc = new Date(`${input.queueDate.toISOString().slice(0, 10)}T00:00:00.000Z`);

    const data: Prisma.QueueEntryUncheckedCreateInput = {
      branchId: input.branchId,
      queueDate: queueDateUtc,
      scopeKey: input.scopeKey,
      serialNumber,
      tokenCode,
      queueType: input.queueType,
      priority: input.priority ?? 'NORMAL',
      status: 'WAITING',
      patientId: input.patientId,
    };

    if (input.doctorId !== undefined) data.doctorId = input.doctorId;
    if (input.appointmentId !== undefined) data.appointmentId = input.appointmentId;
    if (input.testOrderId !== undefined) data.testOrderId = input.testOrderId;
    if (input.roomNumber !== undefined) data.roomNumber = input.roomNumber;
    if (input.notes !== undefined) data.notes = input.notes;

    return tx.queueEntry.create({ data });
  });
}
