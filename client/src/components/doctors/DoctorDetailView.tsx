import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Building2,
  Calendar,
  Clock,
  Edit3,
  Plus,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { AssignBranchModal } from '@/components/doctors/AssignBranchModal';
import { DoctorFormModal } from '@/components/doctors/DoctorFormModal';
import { ScheduleFormModal } from '@/components/doctors/ScheduleFormModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { doctorsService } from '@/services/doctors.service';
import {
  DAY_OF_WEEK_LABELS,
  type DoctorScheduleRecord,
} from '@/types/doctor.types';
import type { AppointmentStatus } from '@/types/patient.types';

export interface DoctorDetailViewProps {
  doctorId: string;
  headerAction?: React.ReactNode;
}

export function DoctorDetailView({ doctorId, headerAction }: DoctorDetailViewProps) {
  const { user, selectedBranchId } = useAuth();
  const queryClient = useQueryClient();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAssignBranchOpen, setIsAssignBranchOpen] = useState(false);
  const [scheduleModalState, setScheduleModalState] = useState<{
    open: boolean;
    schedule: DoctorScheduleRecord | null;
  }>({ open: false, schedule: null });
  const [feedback, setFeedback] = useState<string | null>(null);

  const [availBranchId, setAvailBranchId] = useState<string>(selectedBranchId ?? '');
  const [availDate, setAvailDate] = useState<string>(
    new Date().toISOString().slice(0, 10),
  );
  const [apptStatusFilter, setApptStatusFilter] = useState<AppointmentStatus | ''>('');
  const [apptPage, setApptPage] = useState(1);

  const isAdmin = user?.role === 'ADMIN';
  const canEditProfile = isAdmin || (user?.role === 'DOCTOR' && user.doctorId === doctorId);
  const canManageSchedules = isAdmin || user?.role === 'RECEPTIONIST';
  const canViewAppointments =
    isAdmin || user?.role === 'RECEPTIONIST' || (user?.role === 'DOCTOR' && user.doctorId === doctorId);

  const doctorQuery = useQuery({
    queryKey: ['doctor', doctorId],
    queryFn: () => doctorsService.getById(doctorId),
    enabled: Boolean(doctorId),
  });

  const schedulesQuery = useQuery({
    queryKey: ['doctor-schedules', doctorId],
    queryFn: () => doctorsService.listSchedules(doctorId),
    enabled: Boolean(doctorId),
  });

  useEffect(() => {
    if (!availBranchId && doctorQuery.data?.branches.length) {
      setAvailBranchId(doctorQuery.data.branches[0]!.branchId);
    }
  }, [availBranchId, doctorQuery.data]);

  const availabilityQuery = useQuery({
    queryKey: ['doctor-availability', doctorId, availBranchId, availDate],
    queryFn: () =>
      doctorsService.getAvailability(doctorId, {
        branchId: availBranchId,
        date: availDate,
      }),
    enabled: Boolean(doctorId && availBranchId && availDate),
  });

  const appointmentsQuery = useQuery({
    queryKey: ['doctor-appointments-history', doctorId, apptStatusFilter, apptPage],
    queryFn: () =>
      doctorsService.getAppointments(doctorId, {
        ...(apptStatusFilter ? { status: apptStatusFilter } : {}),
        page: apptPage,
        limit: 10,
      }),
    enabled: Boolean(doctorId) && canViewAppointments,
  });

  const removeBranchMutation = useMutation({
    mutationFn: (branchId: string) => doctorsService.removeBranch(doctorId, branchId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['doctor', doctorId] });
      await queryClient.invalidateQueries({ queryKey: ['doctors'] });
      setFeedback('Branch assignment removed.');
    },
  });

  if (doctorQuery.isLoading) {
    return <LoadingState message="Loading doctor profile and schedules..." />;
  }

  if (doctorQuery.isError || !doctorQuery.data) {
    return (
      <ErrorState
        title="Could not load doctor profile"
        message={getApiErrorMessage(doctorQuery.error)}
        onRetry={() => void doctorQuery.refetch()}
      />
    );
  }

  const doctor = doctorQuery.data;

  // Receptionists can only create schedules for branches they have access to
  const manageableBranches = isAdmin
    ? doctor.branches
    : doctor.branches.filter((db) =>
        user?.branches.some((ub) => ub.branchId === db.branchId),
      );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">
              Dr. {doctor.user.firstName} {doctor.user.lastName}
            </h1>
            <Badge tone="teal">{doctor.licenseNumber}</Badge>
            <Badge tone={doctor.isActive ? 'emerald' : 'rose'}>
              {doctor.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {doctor.qualification} • {doctor.yearsExperience} years experience • Base fee $
            {doctor.consultationFee}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {headerAction}
          {canEditProfile && (
            <Button
              size="sm"
              leftIcon={<Edit3 className="h-4 w-4" />}
              onClick={() => setIsEditOpen(true)}
            >
              Edit profile
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Specializations & Biography" />
          <CardContent className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              {doctor.specializations.map((s) => (
                <Badge key={s.id} tone={s.isPrimary ? 'teal' : 'neutral'}>
                  <Award className="mr-1 h-3 w-3" />
                  {s.specialization.name}
                  {s.isPrimary ? ' (Primary)' : ''}
                </Badge>
              ))}
            </div>
            <p className="text-slate-600">{doctor.bio ?? 'No biography provided.'}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Assigned Branches"
            description="Practice locations and branch fee overrides."
            action={
              isAdmin && (
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => setIsAssignBranchOpen(true)}
                >
                  Assign branch
                </Button>
              )
            }
          />
          <CardContent>
            {doctor.branches.length === 0 ? (
              <EmptyState
                title="No branches assigned"
                description="Assign this doctor to one or more branches to configure clinic schedules."
              />
            ) : (
              <div className="space-y-2.5">
                {doctor.branches.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <p className="flex items-center gap-1.5 font-medium text-slate-900">
                        <Building2 className="h-4 w-4 text-teal-700" />
                        {b.branch.code} — {b.branch.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Room: {b.roomNumber ?? 'TBD'} • Fee: $
                        {b.consultationFee ?? doctor.consultationFee}
                      </p>
                    </div>
                    {isAdmin && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove ${b.branch.code}`}
                        onClick={() => removeBranchMutation.mutate(b.branchId)}
                      >
                        <Trash2 className="h-4 w-4 text-rose-600" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Weekly Schedules */}
      <Card>
        <CardHeader
          title="Weekly Branch Schedules"
          description="Branch-specific recurring clinic hours."
          action={
            canManageSchedules &&
            manageableBranches.length > 0 && (
              <Button
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setScheduleModalState({ open: true, schedule: null })}
              >
                Add schedule
              </Button>
            )
          }
        />
        <CardContent>
          {schedulesQuery.isLoading && <LoadingState message="Loading schedules..." />}
          {schedulesQuery.isError && (
            <ErrorState
              message={getApiErrorMessage(schedulesQuery.error)}
              onRetry={() => void schedulesQuery.refetch()}
            />
          )}
          {!schedulesQuery.isLoading &&
            !schedulesQuery.isError &&
            (schedulesQuery.data?.length ?? 0) === 0 && (
              <EmptyState
                title="No active schedules"
                description="Add a weekly branch schedule to open appointment slots."
              />
            )}
          {!schedulesQuery.isLoading &&
            !schedulesQuery.isError &&
            (schedulesQuery.data?.length ?? 0) > 0 && (
              <DataTable
                rowKey={(row) => row.id}
                data={schedulesQuery.data ?? []}
                columns={[
                  {
                    key: 'day',
                    header: 'Day',
                    render: (row) => (
                      <span className="font-medium text-slate-900">
                        {DAY_OF_WEEK_LABELS[row.dayOfWeek] ?? row.dayOfWeek}
                      </span>
                    ),
                  },
                  {
                    key: 'branch',
                    header: 'Branch',
                    render: (row) => `${row.branch.code} — ${row.branch.name}`,
                  },
                  {
                    key: 'hours',
                    header: 'Hours',
                    render: (row) => `${row.startTime} – ${row.endTime}`,
                  },
                  {
                    key: 'slot',
                    header: 'Slot Size',
                    render: (row) => `${row.slotDurationMinutes} min`,
                  },
                  {
                    key: 'room',
                    header: 'Room',
                    render: (row) => row.roomNumber ?? '—',
                  },
                  ...(canManageSchedules
                    ? [
                        {
                          key: 'actions',
                          header: 'Actions',
                          render: (row: DoctorScheduleRecord) => (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setScheduleModalState({ open: true, schedule: row })
                              }
                            >
                              Edit
                            </Button>
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            )}
        </CardContent>
      </Card>

      {/* Availability Checker */}
      <Card>
        <CardHeader
          title="Check Slot Availability"
          description="Live open slots computed against schedules and existing bookings."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Availability branch"
                value={availBranchId}
                onChange={(e) => setAvailBranchId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                {doctor.branches.map((b) => (
                  <option key={b.branchId} value={b.branchId}>
                    {b.branch.code} — {b.branch.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                aria-label="Availability date"
                value={availDate}
                onChange={(e) => setAvailDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              />
            </div>
          }
        />
        <CardContent>
          {!availBranchId ? (
            <EmptyState
              title="No branch selected"
              description="Assign a branch to check open appointment slots."
            />
          ) : availabilityQuery.isLoading ? (
            <LoadingState message="Calculating open slots..." />
          ) : availabilityQuery.isError ? (
            <ErrorState
              message={getApiErrorMessage(availabilityQuery.error)}
              onRetry={() => void availabilityQuery.refetch()}
            />
          ) : (availabilityQuery.data?.length ?? 0) === 0 ? (
            <EmptyState
              title="No open slots on this date"
              description="The doctor is either not scheduled at this branch on the selected day or fully booked."
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              {(availabilityQuery.data ?? []).map((slot) => (
                <div
                  key={slot.startAt}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-900"
                >
                  <Clock className="h-3.5 w-3.5 text-teal-700" />
                  {slot.startTime} – {slot.endTime}
                  {slot.roomNumber ? ` (Rm ${slot.roomNumber})` : ''}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Doctor Appointment History */}
      {canViewAppointments && (
        <Card>
          <CardHeader
            title="Doctor Appointment History"
            description="Appointments across all assigned branches."
            action={
              <select
                aria-label="Filter appointments by status"
                value={apptStatusFilter}
                onChange={(e) => {
                  setApptStatusFilter(e.target.value as AppointmentStatus | '');
                  setApptPage(1);
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All statuses</option>
                <option value="PENDING">PENDING</option>
                <option value="CONFIRMED">CONFIRMED</option>
                <option value="CHECKED_IN">CHECKED_IN</option>
                <option value="IN_CONSULTATION">IN_CONSULTATION</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            }
          />
          <CardContent>
            {appointmentsQuery.isLoading && <LoadingState message="Loading appointment history..." />}
            {appointmentsQuery.isError && (
              <ErrorState
                message={getApiErrorMessage(appointmentsQuery.error)}
                onRetry={() => void appointmentsQuery.refetch()}
              />
            )}
            {!appointmentsQuery.isLoading &&
              !appointmentsQuery.isError &&
              (appointmentsQuery.data?.data.length ?? 0) === 0 && (
                <EmptyState
                  icon={<Calendar className="h-6 w-6" />}
                  title="No appointments found"
                  description="No appointments match the selected filter."
                />
              )}
            {!appointmentsQuery.isLoading &&
              !appointmentsQuery.isError &&
              (appointmentsQuery.data?.data.length ?? 0) > 0 && (
                <div className="space-y-4">
                  <DataTable
                    rowKey={(row) => row.id}
                    data={appointmentsQuery.data?.data ?? []}
                    columns={[
                      {
                        key: 'number',
                        header: 'Appointment #',
                        render: (row) => (
                          <span className="font-medium text-slate-900">
                            {row.appointmentNumber}
                          </span>
                        ),
                      },
                      {
                        key: 'patient',
                        header: 'Patient',
                        render: (row) =>
                          `${row.patient.firstName} ${row.patient.lastName} (${row.patient.patientCode})`,
                      },
                      {
                        key: 'branch',
                        header: 'Branch',
                        render: (row) => `${row.branch.code} — ${row.branch.name}`,
                      },
                      {
                        key: 'time',
                        header: 'Scheduled (UTC)',
                        render: (row) => row.scheduledStartAt.slice(0, 16).replace('T', ' '),
                      },
                      {
                        key: 'status',
                        header: 'Status',
                        render: (row) => <Badge tone="teal">{row.status}</Badge>,
                      },
                    ]}
                  />

                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Page {appointmentsQuery.data?.meta?.page ?? 1} of{' '}
                      {Math.max(1, appointmentsQuery.data?.meta?.totalPages ?? 1)}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={apptPage <= 1}
                        onClick={() => setApptPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={apptPage >= (appointmentsQuery.data?.meta?.totalPages ?? 1)}
                        onClick={() => setApptPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </div>
              )}
          </CardContent>
        </Card>
      )}

      <DoctorFormModal
        open={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        doctor={doctor}
        onSuccess={() => setFeedback('Doctor profile updated successfully.')}
      />

      <AssignBranchModal
        open={isAssignBranchOpen}
        onClose={() => setIsAssignBranchOpen(false)}
        doctorId={doctor.id}
        onSuccess={() => setFeedback('Doctor assigned to branch successfully.')}
      />

      <ScheduleFormModal
        open={scheduleModalState.open}
        onClose={() => setScheduleModalState({ open: false, schedule: null })}
        doctorId={doctor.id}
        assignedBranches={manageableBranches}
        schedule={scheduleModalState.schedule}
        onSuccess={(mode) =>
          setFeedback(mode === 'create' ? 'Schedule created successfully.' : 'Schedule updated successfully.')
        }
      />
    </div>
  );
}
