import { QueueStatus } from '@prisma/client';
import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import { queueService, type QueueService } from './queues.service';
import type {
  AssignDoctorQueueInput,
  CallNextQueueInput,
  CreateQueueEntryInput,
  PatientQueuePositionQuery,
  QueueActorContext,
  QueueSnapshotQuery,
  UpdateQueueStatusInput,
} from './queues.types';

function getActor(req: Request): QueueActorContext {
  if (!req.user) {
    throw AppError.unauthorized('Authentication required');
  }
  return { userId: req.user.sub, role: req.user.role };
}

export class QueueController {
  constructor(private readonly service: QueueService = queueService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const input = req.body as CreateQueueEntryInput;
    const entry = await this.service.createQueueEntry(input, actor);
    sendSuccess(res, entry, 'Queue entry created successfully', 201);
  };

  snapshot = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const query = req.query as unknown as QueueSnapshotQuery;
    const snapshot = await this.service.getQueueSnapshot(query, actor);
    sendSuccess(res, snapshot, 'Queue snapshot retrieved successfully');
  };

  callNext = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const input = req.body as CallNextQueueInput;
    const entry = await this.service.callNext(input, actor);
    sendSuccess(res, entry, 'Next patient called successfully');
  };

  assignDoctor = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const queueEntryId = req.params['queueEntryId'] as string;
    const input = req.body as AssignDoctorQueueInput;
    const entry = await this.service.assignDoctor(queueEntryId, input, actor);
    sendSuccess(res, entry, 'Doctor assigned to queue entry successfully');
  };

  updateStatus = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const queueEntryId = req.params['queueEntryId'] as string;
    const input = req.body as UpdateQueueStatusInput;
    const entry = await this.service.updateStatus(queueEntryId, input, actor);
    sendSuccess(res, entry, 'Queue entry status updated successfully');
  };

  startConsultation = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const queueEntryId = req.params['queueEntryId'] as string;
    const entry = await this.service.updateStatus(
      queueEntryId,
      { status: QueueStatus.IN_SERVICE },
      actor,
    );
    sendSuccess(res, entry, 'Consultation started');
  };

  complete = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const queueEntryId = req.params['queueEntryId'] as string;
    const entry = await this.service.updateStatus(
      queueEntryId,
      { status: QueueStatus.COMPLETED },
      actor,
    );
    sendSuccess(res, entry, 'Queue entry completed');
  };

  skip = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const queueEntryId = req.params['queueEntryId'] as string;
    const entry = await this.service.updateStatus(
      queueEntryId,
      { status: QueueStatus.SKIPPED },
      actor,
    );
    sendSuccess(res, entry, 'Queue entry skipped');
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const queueEntryId = req.params['queueEntryId'] as string;
    const entry = await this.service.updateStatus(
      queueEntryId,
      { status: QueueStatus.CANCELLED },
      actor,
    );
    sendSuccess(res, entry, 'Queue entry cancelled');
  };

  entryPosition = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const queueEntryId = req.params['queueEntryId'] as string;
    const position = await this.service.getEntryPosition(queueEntryId, actor);
    sendSuccess(res, position, 'Queue position retrieved successfully');
  };

  patientPositions = async (req: Request, res: Response): Promise<void> => {
    const actor = getActor(req);
    const patientId = req.params['patientId'] as string;
    const query = req.query as unknown as PatientQueuePositionQuery;
    const positions = await this.service.getPatientPositions(patientId, query, actor);
    sendSuccess(res, positions, 'Patient queue positions retrieved successfully');
  };
}

export const queueController = new QueueController();
