import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CheckCircle2, Eye, Plus, RefreshCw, Search, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookAppointmentModal } from '@/components/appointments/BookAppointmentModal';
import { CancelAppointmentModal } from '@/components/appointments/CancelAppointmentModal';
import { RescheduleAppointmentModal } from '@/components/appointments/RescheduleAppointmentModal';
import { UpdateAppointmentStatusModal } from '@/components/appointments/UpdateAppointmentStatusModal';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { appointmentsService } from '@/services/appointments.service';
import { branchesService } from '@/services/branches.service';
import {
  ALLOWED_APPOINTMENT_TRANSITIONS,
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_TYPE_LABELS,
  type AppointmentRecord,
  type AppointmentType,
} from '@/types/appointment.types';
import type { AppointmentStatus } from '@/types/patient.types';

function getStatusTone(status: AppointmentStatus) {
  switch (status) {
    case 'CONFIRMED':
    case 'COMPLETED':
      return 'emerald' as const;
    case 'CHECKED_IN':
    case 'IN_CONSULTATION':
      return 'sky' as const;
    case 'PENDING':
      return 'amber' as const;
    case 'CANCELLED':
    case 'NO_SHOW':
      return 'rose' as const;
  }
}

export function AppointmentsDirectoryPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const canBook = user?.role === 'PATIENT' || user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN';
  const canConfirmOrUpdateStatus =
    user?.role === 'RECEPTIONIST' || user?.role === 'DOCTOR' || user?.role === 'ADMIN';
  const canReschedule =
    user?.role === 'PATIENT' || user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN';

  const basePath =
    user?.role === 'PATIENT'
      ? '/patient/appointments'
      : user?.role === 'DOCTOR'
        ? '/doctor/appointments'
        : '/receptionist/appointments';

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [branchId, setBranchId] = useState('');
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<AppointmentType | ''>('');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);

  const [isBookOpen, setIsBookOpen] = useState(false);
  const [rescheduling, setRescheduling] = useState<AppointmentRecord | null>(null);
  const [cancelling, setCancelling] = useState<AppointmentRecord | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<AppointmentRecord | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
  });

  const branchOptions = useMemo(() => {
    const all = branchesQuery.data ?? [];
    if ((user?.role === 'RECEPTIONIST' || user?.role === 'DOCTOR') && user.branches.length > 0) {
      const assigned = new Set(user.branches.map((b) => b.branchId));
      return all.filter((b) => assigned.has(b.id));
    }
    return all;
  }, [branchesQuery.data, user]);

  const appointmentsQuery = useQuery({
    queryKey: [
      'appointments',
      { appliedSearch, branchId, statusFilter, typeFilter, dateFilter, page },
    ],
    queryFn: () =>
      appointmentsService.list({
        ...(appliedSearch ? { search: appliedSearch } : {}),
        ...(branchId ? { branchId } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(typeFilter ? { type: typeFilter } : {}),
        ...(dateFilter ? { date: dateFilter } : {}),
        page,
        limit: 10,
      }),
  });

  const confirmMutation = useMutation({
    mutationFn: (appointmentId: string) => appointmentsService.confirm(appointmentId),
    onMutate: (appointmentId) => {
      setConfirmingId(appointmentId);
      setActionError(null);
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['appointments'] });
      setBanner(`Appointment ${updated.appointmentNumber} confirmed.`);
    },
    onError: (err) => {
      setActionError(getApiErrorMessage(err));
    },
    onSettled: () => {
      setConfirmingId(null);
    },
  });

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setPage(1);
  };

  const handleReset = () => {
    setSearchInput('');
    setAppliedSearch('');
    setBranchId('');
    setStatusFilter('');
    setTypeFilter('');
    setDateFilter('');
    setPage(1);
  };

  const appointments = appointmentsQuery.data?.data ?? [];
  const meta = appointmentsQuery.data?.meta;
  const totalPages = meta?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Appointments</h1>
          <p className="mt-1 text-sm text-slate-500">
            Schedule, confirm, reschedule, and track patient appointments across branches.
          </p>
        </div>

        {canBook && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setIsBookOpen(true)}>
            Book appointment
          </Button>
        )}
      </div>

      {banner && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold text-emerald-700 underline hover:text-emerald-900"
          >
            Dismiss
          </button>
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

      <Card>
        <CardHeader title="Filter Appointments" description="Filter by keyword, branch, status, type, or date." />
        <CardContent>
          <form onSubmit={handleApply} className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Search appointments"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Appointment #, patient, doctor..."
                className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by branch"
              value={branchId}
              onChange={(e) => {
                setBranchId(e.target.value);
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none md:col-span-2"
            >
              <option value="">All branches</option>
              {branchOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as AppointmentStatus | '');
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none md:col-span-2"
            >
              <option value="">All statuses</option>
              {Object.entries(APPOINTMENT_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by visit type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as AppointmentType | '');
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none md:col-span-2"
            >
              <option value="">All types</option>
              {Object.entries(APPOINTMENT_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none md:col-span-2"
            />

            <div className="flex items-center justify-end gap-2 md:col-span-1">
              <Button type="button" variant="outline" size="sm" onClick={handleReset}>
                Reset
              </Button>
              <Button type="submit" size="sm">
                Apply
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {appointmentsQuery.isLoading ? (
        <LoadingState message="Loading appointments..." />
      ) : appointmentsQuery.isError ? (
        <ErrorState
          title="Unable to load appointments"
          message={getApiErrorMessage(appointmentsQuery.error)}
          onRetry={() => void appointmentsQuery.refetch()}
        />
      ) : appointments.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="No appointments found"
          description="No appointments match your current filters."
          action={
            canBook ? (
              <Button onClick={() => setIsBookOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                Book appointment
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <CardHeader
            title={`Appointments (${meta?.total ?? appointments.length})`}
            description="View details or perform permitted status actions."
          />
          <CardContent className="space-y-4">
            <DataTable
              data={appointments}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'appointment',
                  header: 'Appointment',
                  render: (row) => (
                    <div>
                      <p className="font-semibold text-slate-900">{row.appointmentNumber}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(row.scheduledStartAt).toLocaleString()}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'patient',
                  header: 'Patient',
                  render: (row) => (
                    <div>
                      <p className="font-medium text-slate-800">
                        {row.patient.firstName} {row.patient.lastName}
                      </p>
                      <p className="text-xs text-slate-500">{row.patient.patientCode}</p>
                    </div>
                  ),
                },
                {
                  key: 'doctor',
                  header: 'Doctor & Branch',
                  render: (row) => (
                    <div>
                      <p className="font-medium text-slate-800">
                        Dr. {row.doctor.user.firstName} {row.doctor.user.lastName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {row.branch.name} ({row.branch.code})
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'type',
                  header: 'Type',
                  render: (row) => (
                    <Badge tone="neutral">{APPOINTMENT_TYPE_LABELS[row.type]}</Badge>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => (
                    <Badge tone={getStatusTone(row.status)}>
                      {APPOINTMENT_STATUS_LABELS[row.status]}
                    </Badge>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  render: (row) => {
                    const isTerminal =
                      row.status === 'COMPLETED' ||
                      row.status === 'CANCELLED' ||
                      row.status === 'NO_SHOW';
                    const hasTransitions = ALLOWED_APPOINTMENT_TRANSITIONS[row.status].length > 0;
                    return (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          to={`${basePath}/${row.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Link>
                        {canConfirmOrUpdateStatus && row.status === 'PENDING' && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isLoading={confirmingId === row.id}
                            leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            onClick={() => confirmMutation.mutate(row.id)}
                          >
                            Confirm
                          </Button>
                        )}
                        {canReschedule && !isTerminal && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                            onClick={() => setRescheduling(row)}
                          >
                            Reschedule
                          </Button>
                        )}
                        {canConfirmOrUpdateStatus && hasTransitions && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setUpdatingStatus(row)}
                          >
                            Status
                          </Button>
                        )}
                        {!isTerminal && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            leftIcon={<XCircle className="h-3.5 w-3.5" />}
                            onClick={() => setCancelling(row)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    );
                  },
                },
              ]}
            />

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm text-slate-600">
                <span>
                  Page {meta?.page ?? page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <BookAppointmentModal
        open={isBookOpen}
        onClose={() => setIsBookOpen(false)}
        onSuccess={(created) =>
          setBanner(`Appointment ${created.appointmentNumber} booked successfully.`)
        }
      />

      <RescheduleAppointmentModal
        open={Boolean(rescheduling)}
        appointment={rescheduling}
        onClose={() => setRescheduling(null)}
        onSuccess={(updated) =>
          setBanner(`Appointment ${updated.appointmentNumber} rescheduled successfully.`)
        }
      />

      <CancelAppointmentModal
        open={Boolean(cancelling)}
        appointment={cancelling}
        onClose={() => setCancelling(null)}
        onSuccess={(updated) =>
          setBanner(`Appointment ${updated.appointmentNumber} cancelled.`)
        }
      />

      <UpdateAppointmentStatusModal
        open={Boolean(updatingStatus)}
        appointment={updatingStatus}
        onClose={() => setUpdatingStatus(null)}
        onSuccess={(updated) =>
          setBanner(
            `Appointment ${updated.appointmentNumber} updated to ${APPOINTMENT_STATUS_LABELS[updated.status]}.`,
          )
        }
      />
    </div>
  );
}
