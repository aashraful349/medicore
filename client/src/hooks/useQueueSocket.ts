import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { getAccessToken } from '@/services/api-client';
import { clientEnv } from '@/utils/env';

const QUEUE_EVENTS = [
  'queue:entry_created',
  'queue:patient_called',
  'queue:consultation_started',
  'queue:entry_completed',
  'queue:entry_skipped',
  'queue:entry_cancelled',
  'queue:updated',
] as const;

export function useQueueSocket(options: {
  branchId?: string | undefined;
  doctorId?: string | undefined;
  patientId?: string | undefined;
  enabled?: boolean;
}) {
  const { branchId, doctorId, patientId, enabled = true } = options;
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const token = getAccessToken();
    if (!enabled || !token) return;

    const socket: Socket = io(clientEnv.socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });

    const joinRooms = () => {
      if (branchId) {
        socket.emit('queue:join_branch', { branchId });
      }
      if (branchId && doctorId) {
        socket.emit('queue:join_doctor', { branchId, doctorId });
      }
      if (patientId) {
        socket.emit('queue:join_patient', { patientId });
      }
    };

    socket.on('connect', () => {
      setConnected(true);
      joinRooms();
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    const handleQueueChange = () => {
      void queryClient.invalidateQueries({ queryKey: ['queue-snapshot'] });
      void queryClient.invalidateQueries({ queryKey: ['patient-queue-positions'] });
    };

    for (const eventName of QUEUE_EVENTS) {
      socket.on(eventName, handleQueueChange);
    }

    return () => {
      for (const eventName of QUEUE_EVENTS) {
        socket.off(eventName, handleQueueChange);
      }
      if (branchId) socket.emit('queue:leave_branch', { branchId });
      if (branchId && doctorId) socket.emit('queue:leave_doctor', { branchId, doctorId });
      if (patientId) socket.emit('queue:leave_patient', { patientId });
      socket.disconnect();
      setConnected(false);
    };
  }, [branchId, doctorId, patientId, enabled, queryClient]);

  return { connected };
}
