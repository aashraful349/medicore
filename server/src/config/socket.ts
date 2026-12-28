import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import type {
  ClientToServerEvents,
  InterServerEvents,
  ServerToClientEvents,
  SocketData,
} from '../types/socket.types';
import { env } from './env';
import { logger } from './logger';

export type MediCoreSocketServer = SocketIOServer<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

let ioInstance: MediCoreSocketServer | null = null;

export function initializeSocket(httpServer: HttpServer): MediCoreSocketServer {
  const io: MediCoreSocketServer = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGINS,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket) => {
    logger.info({ socketId: socket.id }, 'Socket client connected');

    socket.emit('system:connected', {
      socketId: socket.id,
      timestamp: new Date().toISOString(),
    });

    socket.on('system:ping', (callback) => {
      callback?.({
        status: 'pong',
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('disconnect', (reason) => {
      logger.info({ socketId: socket.id, reason }, 'Socket client disconnected');
    });
  });

  ioInstance = io;
  logger.info('Socket.IO server initialized');
  return io;
}

export function getSocketIO(): MediCoreSocketServer {
  if (!ioInstance) {
    throw new Error('Socket.IO server has not been initialized');
  }
  return ioInstance;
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
