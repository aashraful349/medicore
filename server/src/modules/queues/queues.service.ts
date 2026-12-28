import {
  AppointmentStatus,
  NotificationType,
  QueuePriority,
  QueueStatus,
  QueueType,
  RoleName,
} from '@prisma/client';
import { logger } from '../../config/logger';
import {
  emitQueueLifecycleEvent,
  type QueueLifecycleEventName,
} from '../../config/socket';
import { notificationService } from '../notifications/notifications.service';
import type { QueueBroadcastEntry, QueueUpdatedPayload } from '../../types/socket.types';
import { AppError } from '../../utils/app-error';
import { getZonedParts } from '../../utils/schedule-time';
import {
  queueRepository,
  type QueueEntryWithRelations,
  type QueueRepository,
} from './queues.repository';
import type {
  AssignDoctorQueueInput,
  CallNextQueueInput,
  CreateQueueEntryInput,
  PatientQueuePositionQuery,
  QueueActorContext,
  QueuePositionSummary,
  QueueSnapshotQuery,
  UpdateQueueStatusInput,
} from './queues.types';

const DEFAULT_AVERAGE_SERVICE_MINUTES = 15;

const TOKEN_PREFIX_BY_TYPE: Record<QueueType, string> = {
  [QueueType.CONSULTATION]: 'DOC',
  [QueueType.DIAGNOSTIC]: 'LAB',
  [QueueType.PHARMACY]: 'PHM',
  [QueueType.BILLING]: 'BIL',
};

const PRIORITY_WEIGHT: Record<QueuePriority, number> = {
  [QueuePriority.EMERGENCY]: 0,
  [QueuePriority.URGENT]: 1,
  [QueuePriority.NORMAL]: 2,
};

const ALLOWED_TRANSITIONS: Record<QueueStatus, QueueStatus[]> = {
  [QueueStatus.WAITING]: [
    QueueStatus.CALLED,
    QueueStatus.IN_SERVICE,
    QueueStatus.SKIPPED,
    QueueStatus.CANCELLED,
  ],
  [QueueStatus.CALLED]: [
    QueueStatus.IN_SERVICE,
    QueueStatus.SKIPPED,
    QueueStatus.CANCELLED,
    QueueStatus.WAITING,
  ],
  [QueueStatus.IN_SERVICE]: [
    QueueStatus.COMPLETED,
    QueueStatus.SKIPPED,
    QueueStatus.CANCELLED,
  ],
  [QueueStatus.SKIPPED]: [
    QueueStatus.WAITING,
    QueueStatus.CALLED,
    QueueStatus.CANCELLED,
  ],
  [QueueStatus.COMPLETED]: [],
  [QueueStatus.CANCELLED]: [],
};

const EVENT_BY_STATUS: Partial<Record<QueueStatus, QueueLifecycleEventName>> = {
  [QueueStatus.CALLED]: 'queue:patient_called',
  [QueueStatus.IN_SERVICE]: 'queue:consultation_started',
  [QueueStatus.COMPLETED]: 'queue:entry_completed',
  [QueueStatus.SKIPPED]: 'queue:entry_skipped',
  [QueueStatus.CANCELLED]: 'queue:entry_cancelled',
};

export class QueueService {
  constructor(private readonly repository: QueueRepository = queueRepository) {}

  private resolveQueueDate(dateInput: string | undefined, timezone: string): {
    dateStr: string;
    queueDateUtc: Date;
  } {
    const dateStr = dateInput ?? getZonedParts(new Date(), timezone).dateStr;
    return {
      dateStr,
      queueDateUtc: new Date(`${dateStr}T00:00:00.000Z`),
    };
  }

  private buildScopeKey(queueType: QueueType, doctorId?: string | null): string {
    if (queueType === QueueType.CONSULTATION && doctorId) {
      return `DOCTOR:${doctorId}`;
    }
    return queueType;
  }

  private toBroadcastEntry(entry: QueueEntryWithRelations): QueueBroadcastEntry {
    return {
      id: entry.id,
      branchId: entry.branchId,
      queueDate: entry.queueDate.toISOString().slice(0, 10),
      scopeKey: entry.scopeKey,
      serialNumber: entry.serialNumber,
      tokenCode: entry.tokenCode,
      queueType: entry.queueType,
      priority: entry.priority,
      status: entry.status,
      doctorId: entry.doctorId,
      roomNumber: entry.roomNumber,
      calledAt: entry.calledAt ? entry.calledAt.toISOString() : null,
      startedAt: entry.startedAt ? entry.startedAt.toISOString() : null,
      completedAt: entry.completedAt ? entry.completedAt.toISOString() : null,
      skippedAt: entry.skippedAt ? entry.skippedAt.toISOString() : null,
      updatedAt: entry.updatedAt.toISOString(),
    };
  }

  private async broadcastAfterCommit(
    eventName: QueueLifecycleEventName,
    entry: QueueEntryWithRelations,
  ): Promise<void> {
    const counts = await this.repository.getQueueCounts({
      branchId: entry.branchId,
      queueDate: entry.queueDate,
      queueType: entry.queueType,
      doctorId: entry.doctorId,
    });

    const timestamp = new Date().toISOString();
    const summary: QueueUpdatedPayload = {
      branchId: entry.branchId,
      queueDate: entry.queueDate.toISOString().slice(0, 10),
      queueType: entry.queueType,
      doctorId: entry.doctorId,
      waitingCount: counts.waitingCount,
      inServiceCount: counts.inServiceCount,
      timestamp,
    };

    emitQueueLifecycleEvent({
      eventName,
      payload: {
        entry: this.toBroadcastEntry(entry),
        timestamp,
      },
      patientId: entry.patientId,
      summary,
    });

    if (eventName === 'queue:patient_called' && entry.patient.userId) {
      try {
        await notificationService.createAndDispatch({
          userId: entry.patient.userId,
          branchId: entry.branchId,
          type: NotificationType.QUEUE_TURN,
          title: 'Your Queue Turn Has Been Called',
          message: `Token ${entry.tokenCode} is now called${entry.roomNumber ? ` at room ${entry.roomNumber}` : ''}.`,
          entityType: 'QueueEntry',
          entityId: entry.id,
        });
      } catch (error) {
        logger.warn({ err: error, queueEntryId: entry.id }, 'Post-commit queue notification failed');
      }
    }
  }

  private async ensureStaffBranchAccess(
    actor: QueueActorContext,
    branchId: string,
  ): Promise<void> {
    if (actor.role === RoleName.ADMIN) {
      return;
    }

    const allowed = await this.repository.hasBranchAccess(actor.userId, branchId);
    if (!allowed) {
      throw AppError.forbidden('You do not have access to this branch queue');
    }
  }

  private async calculateAverageServiceMinutes(params: {
    branchId: string;
    doctorId?: string | null;
    queueType: QueueType;
  }): Promise<number> {
    const completed = await this.repository.findCompletedDurations(params);
    const durations = completed
      .filter((item) => item.startedAt && item.completedAt && item.completedAt > item.startedAt)
      .map((item) => (item.completedAt!.getTime() - item.startedAt!.getTime()) / 60_000);

    if (durations.length === 0) {
      return DEFAULT_AVERAGE_SERVICE_MINUTES;
    }

    const avg = durations.reduce((sum, val) => sum + val, 0) / durations.length;
    return Math.max(5, Math.round(avg));
  }

  private sortQueueByPriority<T extends { priority: QueuePriority; serialNumber: number }>(
    entries: T[],
  ): T[] {
    return [...entries].sort((a, b) => {
      const pDiff = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
      return pDiff !== 0 ? pDiff : a.serialNumber - b.serialNumber;
    });
  }

  async createQueueEntry(input: CreateQueueEntryInput, actor: QueueActorContext) {
    await this.ensureStaffBranchAccess(actor, input.branchId);

    const branch = await this.repository.findBranch(input.branchId);
    if (!branch) {
      throw AppError.notFound('Active branch not found');
    }

    const patient = await this.repository.findPatient(input.patientId);
    if (!patient) {
      throw AppError.notFound('Active patient not found');
    }

    let resolvedDoctorId = input.doctorId;
    let resolvedRoomNumber = input.roomNumber;

    if (input.appointmentId) {
      const appointment = await this.repository.findAppointment(input.appointmentId);
      if (!appointment) {
        throw AppError.notFound('Appointment not found');
      }
      if (appointment.patientId !== input.patientId || appointment.branchId !== input.branchId) {
        throw AppError.badRequest('Appointment does not match the specified patient and branch');
      }
      if (
        appointment.status === AppointmentStatus.CANCELLED ||
        appointment.status === AppointmentStatus.NO_SHOW ||
        appointment.status === AppointmentStatus.COMPLETED
      ) {
        throw AppError.badRequest(
          `Appointment with status ${appointment.status} is not eligible for queue entry`,
        );
      }
      if (appointment.queueEntry) {
        throw AppError.conflict('This appointment already has a queue entry');
      }
      resolvedDoctorId = resolvedDoctorId ?? appointment.doctorId;
    }

    if (input.testOrderId) {
      const order = await this.repository.findTestOrder(input.testOrderId);
      if (!order) {
        throw AppError.notFound('Test order not found');
      }
      if (order.patientId !== input.patientId || order.branchId !== input.branchId) {
        throw AppError.badRequest('Test order does not match the specified patient and branch');
      }
      if (order.status === 'CANCELLED' || order.status === 'COMPLETED') {
        throw AppError.badRequest(`Test order with status ${order.status} is not eligible for queue`);
      }
      if (order.queueEntry) {
        throw AppError.conflict('This test order already has a queue entry');
      }
    }

    if (resolvedDoctorId) {
      const { doctor, assignment } = await this.repository.findDoctorBranch(
        resolvedDoctorId,
        input.branchId,
      );
      if (!doctor) {
        throw AppError.notFound('Active doctor not found');
      }
      if (!assignment || !assignment.isActive) {
        throw AppError.badRequest('Doctor is not actively assigned to this branch');
      }
      resolvedRoomNumber = resolvedRoomNumber ?? assignment.roomNumber ?? undefined;
    }

    const { dateStr, queueDateUtc } = this.resolveQueueDate(input.queueDate, branch.timezone);
    const scopeKey = this.buildScopeKey(input.queueType, resolvedDoctorId);

    const existingActive = await this.repository.findActivePatientQueueEntry({
      branchId: input.branchId,
      queueDate: queueDateUtc,
      scopeKey,
      patientId: input.patientId,
    });
    if (existingActive) {
      throw AppError.conflict(
        `Patient is already active in this queue (token: ${existingActive.tokenCode})`,
      );
    }

    const entry = await this.repository.createEntryAtomic({
      branchId: input.branchId,
      queueDate: queueDateUtc,
      dateStr,
      scopeKey,
      tokenPrefix: TOKEN_PREFIX_BY_TYPE[input.queueType],
      queueType: input.queueType,
      priority: input.priority ?? QueuePriority.NORMAL,
      patientId: input.patientId,
      doctorId: resolvedDoctorId,
      appointmentId: input.appointmentId,
      testOrderId: input.testOrderId,
      roomNumber: resolvedRoomNumber,
      notes: input.notes,
      actorId: actor.userId,
    });

    await this.broadcastAfterCommit('queue:entry_created', entry);
    return entry;
  }

  async assignDoctor(
    queueEntryId: string,
    input: AssignDoctorQueueInput,
    actor: QueueActorContext,
  ) {
    const entry = await this.repository.findById(queueEntryId);
    if (!entry) {
      throw AppError.notFound('Queue entry not found');
    }

    await this.ensureStaffBranchAccess(actor, entry.branchId);

    if (entry.status === QueueStatus.COMPLETED || entry.status === QueueStatus.CANCELLED) {
      throw AppError.badRequest(`Cannot assign doctor to ${entry.status} queue entry`);
    }

    const { doctor, assignment } = await this.repository.findDoctorBranch(
      input.doctorId,
      entry.branchId,
    );
    if (!doctor) {
      throw AppError.notFound('Active doctor not found');
    }
    if (!assignment || !assignment.isActive) {
      throw AppError.badRequest('Doctor is not actively assigned to this branch');
    }

    const updated = await this.repository.assignDoctor({
      queueEntryId,
      branchId: entry.branchId,
      doctorId: input.doctorId,
      roomNumber: input.roomNumber ?? assignment.roomNumber ?? undefined,
      actorId: actor.userId,
    });

    const eventName = EVENT_BY_STATUS[updated.status] ?? 'queue:entry_created';
    await this.broadcastAfterCommit(eventName, updated);
    return updated;
  }

  async callNext(input: CallNextQueueInput, actor: QueueActorContext) {
    await this.ensureStaffBranchAccess(actor, input.branchId);

    const branch = await this.repository.findBranch(input.branchId);
    if (!branch) {
      throw AppError.notFound('Active branch not found');
    }

    const { queueDateUtc } = this.resolveQueueDate(input.queueDate, branch.timezone);

    const called = await this.repository.callNextWaiting({
      branchId: input.branchId,
      queueDate: queueDateUtc,
      queueType: input.queueType,
      doctorId: input.doctorId,
      roomNumber: input.roomNumber,
      actorId: actor.userId,
    });

    if (!called) {
      throw AppError.notFound('No waiting patients found in this queue');
    }

    await this.broadcastAfterCommit('queue:patient_called', called);
    return called;
  }

  async updateStatus(
    queueEntryId: string,
    input: UpdateQueueStatusInput,
    actor: QueueActorContext,
  ) {
    const entry = await this.repository.findById(queueEntryId);
    if (!entry) {
      throw AppError.notFound('Queue entry not found');
    }

    await this.ensureStaffBranchAccess(actor, entry.branchId);

    // Doctors can only update queue entries assigned to them (unless ADMIN/RECEPTIONIST)
    if (actor.role === RoleName.DOCTOR && entry.doctor?.userId !== actor.userId) {
      throw AppError.forbidden('Doctors can only update their own assigned queue entries');
    }

    const allowedNext = ALLOWED_TRANSITIONS[entry.status];
    if (!allowedNext.includes(input.status)) {
      throw AppError.badRequest(
        `Invalid queue status transition from ${entry.status} to ${input.status}`,
      );
    }

    const updated = await this.repository.updateStatus({
      queueEntryId,
      branchId: entry.branchId,
      appointmentId: entry.appointmentId,
      status: input.status,
      notes: input.notes,
      roomNumber: input.roomNumber,
      actorId: actor.userId,
    });

    const eventName = EVENT_BY_STATUS[updated.status];
    if (eventName) {
      await this.broadcastAfterCommit(eventName, updated);
    }

    return updated;
  }

  async getQueueSnapshot(query: QueueSnapshotQuery, actor: QueueActorContext) {
    await this.ensureStaffBranchAccess(actor, query.branchId);

    const branch = await this.repository.findBranch(query.branchId);
    if (!branch) {
      throw AppError.notFound('Active branch not found');
    }

    const { dateStr, queueDateUtc } = this.resolveQueueDate(query.queueDate, branch.timezone);
    const entries = await this.repository.findQueueSnapshot({
      branchId: query.branchId,
      queueDate: queueDateUtc,
      queueType: query.queueType,
      doctorId: query.doctorId,
      status: query.status,
    });

    const avgMinutes = await this.calculateAverageServiceMinutes({
      branchId: query.branchId,
      doctorId: query.doctorId ?? null,
      queueType: query.queueType ?? QueueType.CONSULTATION,
    });

    const waitingEntries = this.sortQueueByPriority(
      entries.filter((e) => e.status === QueueStatus.WAITING),
    );
    const inServiceCount = entries.filter((e) => e.status === QueueStatus.IN_SERVICE).length;
    const calledCount = entries.filter((e) => e.status === QueueStatus.CALLED).length;

    const positionMap = new Map<string, number>();
    waitingEntries.forEach((item, index) => {
      positionMap.set(item.id, index + 1);
    });

    const enrichedEntries = entries.map((entry) => {
      const pos = positionMap.get(entry.id) ?? null;
      const estimatedWaitMinutes =
        pos !== null ? Math.max(0, (pos - 1 + (inServiceCount > 0 ? 1 : 0)) * avgMinutes) : 0;

      return {
        ...entry,
        queuePosition: pos,
        estimatedWaitMinutes,
      };
    });

    return {
      branchId: branch.id,
      branchCode: branch.code,
      branchName: branch.name,
      queueDate: dateStr,
      averageServiceMinutes: avgMinutes,
      summary: {
        total: entries.length,
        waiting: waitingEntries.length,
        called: calledCount,
        inService: inServiceCount,
        completed: entries.filter((e) => e.status === QueueStatus.COMPLETED).length,
        skipped: entries.filter((e) => e.status === QueueStatus.SKIPPED).length,
        cancelled: entries.filter((e) => e.status === QueueStatus.CANCELLED).length,
      },
      entries: enrichedEntries,
    };
  }

  async getEntryPosition(
    queueEntryId: string,
    actor: QueueActorContext,
  ): Promise<QueuePositionSummary> {
    const entry = await this.repository.findById(queueEntryId);
    if (!entry) {
      throw AppError.notFound('Queue entry not found');
    }

    if (actor.role === RoleName.PATIENT) {
      if (entry.patient.userId !== actor.userId) {
        throw AppError.forbidden('You can only view your own queue position');
      }
    } else {
      await this.ensureStaffBranchAccess(actor, entry.branchId);
    }

    return this.computePositionForEntry(entry);
  }

  async getPatientPositions(
    patientId: string,
    query: PatientQueuePositionQuery,
    actor: QueueActorContext,
  ): Promise<QueuePositionSummary[]> {
    const patient = await this.repository.findPatient(patientId);
    if (!patient) {
      throw AppError.notFound('Active patient not found');
    }

    if (actor.role === RoleName.PATIENT && patient.userId !== actor.userId) {
      throw AppError.forbidden('You can only view your own queue positions');
    }

    if (actor.role !== RoleName.PATIENT && query.branchId) {
      await this.ensureStaffBranchAccess(actor, query.branchId);
    }

    const { queueDateUtc } = this.resolveQueueDate(query.queueDate, 'UTC');
    const entries = await this.repository.findPatientQueueEntries({
      patientId,
      queueDate: queueDateUtc,
      branchId: query.branchId,
    });

    return Promise.all(entries.map((entry) => this.computePositionForEntry(entry)));
  }

  private async computePositionForEntry(
    entry: QueueEntryWithRelations,
  ): Promise<QueuePositionSummary> {
    const activeEntries = await this.repository.findActiveEntriesForScope({
      branchId: entry.branchId,
      queueDate: entry.queueDate,
      scopeKey: entry.scopeKey,
    });

    const avgMinutes = await this.calculateAverageServiceMinutes({
      branchId: entry.branchId,
      doctorId: entry.doctorId,
      queueType: entry.queueType,
    });

    const waitingSorted = this.sortQueueByPriority(
      activeEntries.filter((e) => e.status === QueueStatus.WAITING),
    );
    const inServiceCount = activeEntries.filter((e) => e.status === QueueStatus.IN_SERVICE).length;

    let position = 0;
    let patientsAhead = 0;

    if (entry.status === QueueStatus.WAITING) {
      const idx = waitingSorted.findIndex((e) => e.id === entry.id);
      patientsAhead = idx >= 0 ? idx : 0;
      position = patientsAhead + 1;
    }

    const estimatedWaitMinutes =
      entry.status === QueueStatus.WAITING
        ? (patientsAhead + (inServiceCount > 0 ? 1 : 0)) * avgMinutes
        : 0;

    return {
      queueEntryId: entry.id,
      branchId: entry.branchId,
      queueDate: entry.queueDate.toISOString().slice(0, 10),
      tokenCode: entry.tokenCode,
      serialNumber: entry.serialNumber,
      queueType: entry.queueType,
      priority: entry.priority,
      status: entry.status,
      doctorId: entry.doctorId,
      roomNumber: entry.roomNumber,
      position,
      patientsAhead,
      estimatedWaitMinutes,
      averageServiceMinutes: avgMinutes,
    };
  }
}

export const queueService = new QueueService();
