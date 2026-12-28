import type { Server as HttpServer } from 'node:http';
import { RoleName } from '@prisma/client';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { z } from 'zod';
import type {
  ClientToServerEvents,
  InterServerEvents,
  NotificationBroadcastPayload,
  QueueEventPayload,
  QueueUpdatedPayload,
  ServerToClientEvents,
  SocketAckResponse,
  SocketData,
} from '../types/socket.types';
import { verifyAccessToken } from '../utils/jwt';
import { prisma } from './database';
import { env } from './env';
import { logger } from './logger';

export type MediCoreSocketServer = SocketIOServer<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

export type MediCoreSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

const joinBranchSchema = z.object({
  branchId: z.string().uuid('Invalid branchId'),
});

const joinDoctorSchema = z.object({
  branchId: z.string().uuid('Invalid branchId'),
  doctorId: z.string().uuid('Invalid doctorId'),
});

const joinPatientSchema = z.object({
  patientId: z.string().uuid('Invalid patientId'),
});

export const socketRooms = {
  user: (userId: string) => `user:${userId}`,
  branch: (branchId: string) => `branch:${branchId}`,
  doctor: (branchId: string, doctorId: string) => `branch:${branchId}:doctor:${doctorId}`,
  patient: (patientId: string) => `patient:${patientId}`,
};

let ioInstance: MediCoreSocketServer | null = null;

function extractHandshakeToken(socket: MediCoreSocket): string | null {
  const authToken = socket.handshake.auth?.['token'];
  if (typeof authToken === 'string' && authToken.trim().length > 0) {
    return authToken.startsWith('Bearer ') ? authToken.slice(7).trim() : authToken.trim();
  }

  const headerAuth = socket.handshake.headers.authorization;
  if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    const token = headerAuth.slice(7).trim();
    return token.length > 0 ? token : null;
  }

  return null;
}

async function authorizeBranchRoom(userId: string, role: string, branchId: string): Promise<boolean> {
  if (role === RoleName.ADMIN) {
    const branch = await prisma.branch.findFirst({
      where: { id: branchId, isActive: true },
      select: { id: true },
    });
    return Boolean(branch);
  }

  if (role === RoleName.PATIENT) {
    // Patients are not allowed to subscribe to full branch-wide patient queues;
    // they should subscribe to their own patient room (`queue:join_patient`).
    return false;
  }

  const access = await prisma.userBranchAccess.findUnique({
    where: { userId_branchId: { userId, branchId } },
    select: { revokedAt: true, branch: { select: { isActive: true } } },
  });

  return Boolean(access && access.revokedAt === null && access.branch.isActive);
}

async function authorizeDoctorRoom(
  userId: string,
  role: string,
  branchId: string,
  doctorId: string,
): Promise<boolean> {
  if (role === RoleName.ADMIN) {
    const assignment = await prisma.doctorBranch.findUnique({
      where: { doctorId_branchId: { doctorId, branchId } },
      select: { isActive: true },
    });
    return Boolean(assignment?.isActive);
  }

  if (role === RoleName.DOCTOR) {
    const doctor = await prisma.doctor.findUnique({
      where: { id: doctorId },
      select: { userId: true, isActive: true },
    });
    if (!doctor || !doctor.isActive || doctor.userId !== userId) {
      return false;
    }
    const assignment = await prisma.doctorBranch.findUnique({
      where: { doctorId_branchId: { doctorId, branchId } },
      select: { isActive: true },
    });
    return Boolean(assignment?.isActive);
  }

  if (role === RoleName.RECEPTIONIST) {
    return authorizeBranchRoom(userId, role, branchId);
  }

  return false;
}

async function authorizePatientRoom(
  userId: string,
  role: string,
  patientId: string,
): Promise<boolean> {
  if (role === RoleName.ADMIN || role === RoleName.RECEPTIONIST || role === RoleName.DOCTOR) {
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, deletedAt: null },
      select: { id: true },
    });
    return Boolean(patient);
  }

  if (role === RoleName.PATIENT) {
    const patient = await prisma.patient.findFirst({
      where: { id: patientId, userId, deletedAt: null },
      select: { id: true },
    });
    return Boolean(patient);
  }

  return false;
}

function sendAck<T>(
  callback: ((response: SocketAckResponse<T>) => void) | undefined,
  response: SocketAckResponse<T>,
): void {
  if (typeof callback === 'function') {
    callback(response);
  }
}

export function initializeSocket(httpServer: HttpServer): MediCoreSocketServer {
  const io: MediCoreSocketServer = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGINS,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Authenticate every incoming socket handshake using JWT
  io.use((socket, next) => {
    try {
      const token = extractHandshakeToken(socket);
      if (!token) {
        next(new Error('Authentication token is required'));
        return;
      }

      const payload = verifyAccessToken(token);
      socket.data.userId = payload.sub;
      socket.data.role = payload.role;
      next();
    } catch {
      next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, role } = socket.data;
    logger.info({ socketId: socket.id, userId, role }, 'Authenticated socket client connected');

    void socket.join(socketRooms.user(userId));

    socket.emit('system:connected', {
      socketId: socket.id,
      timestamp: new Date().toISOString(),
    });

    socket.on('system:ping', (callback) => {
      if (typeof callback === 'function') {
        callback({
          status: 'pong',
          timestamp: new Date().toISOString(),
        });
      }
    });

    socket.on('queue:join_branch', async (rawPayload, callback) => {
      const parsed = joinBranchSchema.safeParse(rawPayload);
      if (!parsed.success) {
        sendAck(callback, { ok: false, message: 'Invalid branchId' });
        return;
      }

      const allowed = await authorizeBranchRoom(userId, role, parsed.data.branchId);
      if (!allowed) {
        sendAck(callback, { ok: false, message: 'Unauthorized to join branch queue room' });
        return;
      }

      const room = socketRooms.branch(parsed.data.branchId);
      await socket.join(room);
      sendAck(callback, { ok: true, data: { room } });
    });

    socket.on('queue:leave_branch', async (rawPayload, callback) => {
      const parsed = joinBranchSchema.safeParse(rawPayload);
      if (!parsed.success) {
        sendAck(callback, { ok: false, message: 'Invalid branchId' });
        return;
      }

      await socket.leave(socketRooms.branch(parsed.data.branchId));
      sendAck(callback, { ok: true });
    });

    socket.on('queue:join_doctor', async (rawPayload, callback) => {
      const parsed = joinDoctorSchema.safeParse(rawPayload);
      if (!parsed.success) {
        sendAck(callback, { ok: false, message: 'Invalid branchId or doctorId' });
        return;
      }

      const allowed = await authorizeDoctorRoom(
        userId,
        role,
        parsed.data.branchId,
        parsed.data.doctorId,
      );
      if (!allowed) {
        sendAck(callback, { ok: false, message: 'Unauthorized to join doctor queue room' });
        return;
      }

      const room = socketRooms.doctor(parsed.data.branchId, parsed.data.doctorId);
      await socket.join(room);
      sendAck(callback, { ok: true, data: { room } });
    });

    socket.on('queue:leave_doctor', async (rawPayload, callback) => {
      const parsed = joinDoctorSchema.safeParse(rawPayload);
      if (!parsed.success) {
        sendAck(callback, { ok: false, message: 'Invalid branchId or doctorId' });
        return;
      }

      await socket.leave(socketRooms.doctor(parsed.data.branchId, parsed.data.doctorId));
      sendAck(callback, { ok: true });
    });

    socket.on('queue:join_patient', async (rawPayload, callback) => {
      const parsed = joinPatientSchema.safeParse(rawPayload);
      if (!parsed.success) {
        sendAck(callback, { ok: false, message: 'Invalid patientId' });
        return;
      }

      const allowed = await authorizePatientRoom(userId, role, parsed.data.patientId);
      if (!allowed) {
        sendAck(callback, { ok: false, message: 'Unauthorized to join patient queue room' });
        return;
      }

      const room = socketRooms.patient(parsed.data.patientId);
      await socket.join(room);
      sendAck(callback, { ok: true, data: { room } });
    });

    socket.on('queue:leave_patient', async (rawPayload, callback) => {
      const parsed = joinPatientSchema.safeParse(rawPayload);
      if (!parsed.success) {
        sendAck(callback, { ok: false, message: 'Invalid patientId' });
        return;
      }

      await socket.leave(socketRooms.patient(parsed.data.patientId));
      sendAck(callback, { ok: true });
    });

    socket.on('disconnect', (reason) => {
      logger.info({ socketId: socket.id, userId, reason }, 'Socket client disconnected');
    });
  });

  ioInstance = io;
  logger.info('Socket.IO server initialized with JWT authentication');
  return io;
}

export function getSocketIO(): MediCoreSocketServer {
  if (!ioInstance) {
    throw new Error('Socket.IO server has not been initialized');
  }
  return ioInstance;
}

export type QueueLifecycleEventName =
  | 'queue:entry_created'
  | 'queue:patient_called'
  | 'queue:consultation_started'
  | 'queue:entry_completed'
  | 'queue:entry_skipped'
  | 'queue:entry_cancelled';

/**
 * Broadcasts a queue lifecycle event and summary update to authorized rooms.
 * Safe no-op when Socket.IO is not initialized (e.g., isolated unit tests).
 */
export function emitQueueLifecycleEvent(params: {
  eventName: QueueLifecycleEventName;
  payload: QueueEventPayload;
  patientId: string;
  summary: QueueUpdatedPayload;
}): void {
  if (!ioInstance) {
    return;
  }

  const { entry } = params.payload;
  const targets = [
    socketRooms.branch(entry.branchId),
    socketRooms.patient(params.patientId),
  ];

  if (entry.doctorId) {
    targets.push(socketRooms.doctor(entry.branchId, entry.doctorId));
  }

  for (const room of targets) {
    ioInstance.to(room).emit(params.eventName, params.payload);
    ioInstance.to(room).emit('queue:updated', params.summary);
  }
}

/**
 * Emits a persisted notification to the target user's private Socket.IO room.
 * Must be called only after the database transaction commits.
 */
export function emitUserNotification(
  userId: string,
  payload: NotificationBroadcastPayload,
): void {
  if (!ioInstance) {
    return;
  }
  ioInstance.to(socketRooms.user(userId)).emit('notification:new', payload);
}

export async function closeSocket(): Promise<void> {
  if (!ioInstance) {
    return;
  }

  const instance = ioInstance;
  ioInstance = null;

  await new Promise<void>((resolve, reject) => {
    instance.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });

  logger.info('Socket.IO server closed');
}
