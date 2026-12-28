/**
 * Typed Socket.IO event contracts.
 * Queue and real-time notification events will be added in future phases.
 */

export interface ServerToClientEvents {
  'system:connected': (payload: { socketId: string; timestamp: string }) => void;
}

export interface ClientToServerEvents {
  'system:ping': (callback?: (response: { status: 'pong'; timestamp: string }) => void) => void;
}

export interface InterServerEvents {
  // Placeholder for future multi-instance adapter events
  readonly _brand?: never;
}

export interface SocketData {
  userId?: string;
  role?: string;
}
