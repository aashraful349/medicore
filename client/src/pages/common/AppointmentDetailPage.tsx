import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Building2, CalendarDays, CheckCircle2, RefreshCw, Stethoscope, User, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CancelAppointmentModal } from '@/components/appointments/CancelAppointmentModal';
import { RescheduleAppointmentModal } from '@/components/appointments/RescheduleAppointmentModal';
import { UpdateAppointmentStatusModal } from '@/components/appointments/UpdateAppointmentStatusModal';
import { ErrorState, LoadingState } from '@/components/common/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { appointmentsService } from '@/services/appointments.service';
import {
  ALLOWED_APPOINTMENT_TRANSITIONS,
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_TYPE_LABELS,
} from '@/types/appointment.types';

export function AppointmentDetailPage() {
  const { appointmentId = '' } = useParams<{ appointmentId: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const canConfirmOrUpdateStatus =
    user?.role === 'RECEPTIONIST' || user?.role === 'DOCTOR' || user?.role === 'ADMIN';
  const canReschedule =
    user?.role === 'PATIENT' || user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN';

  const backPath =
    user?.role === 'PATIENT'
      ? '/patient/appointments'
      : user?.role === 'DOCTOR'
        ? '/doctor/appointments'
        : '/receptionist/appointments';

  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const appointmentQuery = useQuery({
    queryKey: ['appointment', appointmentId],
    queryFn: () => appointmentsService.getById(appointmentId),
    enabled: Boolean(appointmentId),
  });

  const confirmMutation = useMutation({
    mutationFn: () => appointmentsService.confirm(appointmentId),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['appointment', appointmentId] });
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setBanner(`Appointment ${updated.appointmentNumber} confirmed.`);
    },
    onError: (err) => {
      setActionError(getApiErrorMessage(err));
    },
  });

  if (appointmentQuery.isLoading) {
    return <LoadingState message="Loading appointment details..." />;
  }

  if (appointmentQuery.isError || !appointmentQuery.data) {
    return (
      <ErrorState
        title="Unable to load appointment"
        message={getApiErrorMessage(appointmentQuery.error)}
        onRetry={() => void appointmentQuery.refetch()}
      />
    );
  }

  const appointment = appointmentQuery.data;
  const isTerminal =
    appointment.status === 'COMPLETED' ||
    appointment.status === 'CANCELLED' ||
    appointment.status === 'NO_SHOW';
  const hasTransitions = ALLOWED_APPOINTMENT_TRANSITIONS[appointment.status].length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            to={backPath}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to appointments
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">{appointment.appointmentNumber}</h1>
            <Badge tone="sky">{APPOINTMENT_TYPE_LABELS[appointment.type]}</Badge>
            <Badge
              tone={
                appointment.status === 'CONFIRMED' || appointment.status === 'COMPLETED'
                  ? 'emerald'
                  : appointment.status === 'CANCELLED' || appointment.status === 'NO_SHOW'
                    ? 'rose'
                    : 'amber'
              }
            >
              {APPOINTMENT_STATUS_LABELS[appointment.status]}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {canConfirmOrUpdateStatus && appointment.status === 'PENDING' && (
            <Button
              variant="outline"
              isLoading={confirmMutation.isPending}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => confirmMutation.mutate()}
            >
              Confirm
            </Button>
          )}
          {canReschedule && !isTerminal && (
            <Button
              variant="outline"
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={() => setIsRescheduleOpen(true)}
            >
              Reschedule
            </Button>
          )}
          {canConfirmOrUpdateStatus && hasTransitions && (
            <Button variant="outline" onClick={() => setIsStatusOpen(true)}>
              Update status
            </Button>
          )}
          {!isTerminal && (
            <Button
              variant="danger"
              leftIcon={<XCircle className="h-4 w-4" />}
              onClick={() => setIsCancelOpen(true)}
            >
              Cancel appointment
            </Button>
          )}
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {banner}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {actionError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <Card>
          <CardHeader title="Schedule & Branch" />
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start gap-2.5 text-slate-700">
              <CalendarDays className="mt-0.5 h-4 w-4 text-teal-600" />
              <div>
                <p className="font-medium text-slate-900">
                  {new Date(appointment.scheduledStartAt).toLocaleString()}
                </p>
                <p className="text-xs text-slate-500">
                  Ends: {new Date(appointment.scheduledEndAt).toLocaleTimeString()}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 text-slate-700">
              <Building2 className="mt-0.5 h-4 w-4 text-teal-600" />
              <div>
                <p className="font-medium text-slate-900">{appointment.branch.name}</p>
                <p className="text-xs text-slate-500">
                  {appointment.branch.code} · {appointment.branch.city}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Patient" />
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-start gap-2.5 text-slate-700">
              <User className="mt-0.5 h-4 w-4 text-teal-600" />
              <div>
                <p className="font-medium text-slate-900">
                  {appointment.patient.firstName} {appointment.patient.lastName}
                </p>
                <p className="text-xs text-slate-500">{appointment.patient.patientCode}</p>
                <p className="text-xs text-slate-500">{appointment.patient.phone}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Physician" />
          <CardContent className="space-y-2 text-sm">
            <div className="flex items-start gap-2.5 text-slate-700">
              <Stethoscope className="mt-0.5 h-4 w-4 text-teal-600" />
              <div>
                <p className="font-medium text-slate-900">
                  Dr. {appointment.doctor.user.firstName} {appointment.doctor.user.lastName}
                </p>
                <p className="text-xs text-slate-500">{appointment.doctor.qualification}</p>
                <p className="text-xs font-medium text-slate-700">
                  Fee: ${appointment.doctor.consultationFee}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader title="Clinical & Visit Notes" />
        <CardContent className="space-y-3 text-sm text-slate-700">
          <div>
            <span className="font-semibold text-slate-900">Reason: </span>
            {appointment.reason ?? 'Not provided'}
          </div>
          <div>
            <span className="font-semibold text-slate-900">Notes: </span>
            {appointment.notes ?? 'No additional notes'}
          </div>
          {appointment.cancellationReason && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-rose-800">
              <span className="font-semibold">Cancellation Reason: </span>
              {appointment.cancellationReason}
            </div>
          )}
        </CardContent>
      </Card>

      <RescheduleAppointmentModal
        open={isRescheduleOpen}
        appointment={appointment}
        onClose={() => setIsRescheduleOpen(false)}
        onSuccess={(updated) =>
          setBanner(`Appointment ${updated.appointmentNumber} rescheduled successfully.`)
        }
      />

      <CancelAppointmentModal
        open={isCancelOpen}
        appointment={appointment}
        onClose={() => setIsCancelOpen(false)}
        onSuccess={(updated) => setBanner(`Appointment ${updated.appointmentNumber} cancelled.`)}
      />

      <UpdateAppointmentStatusModal
        open={isStatusOpen}
        appointment={appointment}
        onClose={() => setIsStatusOpen(false)}
        onSuccess={(updated) =>
          setBanner(
            `Appointment ${updated.appointmentNumber} updated to ${APPOINTMENT_STATUS_LABELS[updated.status]}.`,
          )
        }
      />
    </div>
  );
}
