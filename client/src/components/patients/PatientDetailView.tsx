import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  Calendar,
  Edit3,
  Mail,
  MapPin,
  Phone,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { PatientFormModal } from '@/components/patients/PatientFormModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import { patientsService } from '@/services/patients.service';
import {
  BLOOD_GROUP_LABELS,
  type AppointmentStatus,
  type PatientRecord,
} from '@/types/patient.types';

const APPOINTMENT_STATUS_TONES: Record<
  AppointmentStatus,
  'neutral' | 'teal' | 'emerald' | 'amber' | 'rose' | 'sky'
> = {
  PENDING: 'amber',
  CONFIRMED: 'sky',
  CHECKED_IN: 'teal',
  IN_CONSULTATION: 'teal',
  COMPLETED: 'emerald',
  CANCELLED: 'rose',
  NO_SHOW: 'neutral',
};

export interface PatientDetailViewProps {
  patientId: string;
  headerAction?: React.ReactNode;
}

export function PatientDetailView({ patientId, headerAction }: PatientDetailViewProps) {
  const { user } = useAuth();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | ''>('');
  const [branchFilter, setBranchFilter] = useState<string>('');
  const [apptPage, setApptPage] = useState(1);

  const canEdit =
    user?.role === 'RECEPTIONIST' ||
    user?.role === 'ADMIN' ||
    (user?.role === 'PATIENT' && user.patientId === patientId);

  const canViewAppointments =
    user?.role === 'RECEPTIONIST' ||
    user?.role === 'DOCTOR' ||
    user?.role === 'ADMIN' ||
    (user?.role === 'PATIENT' && user.patientId === patientId);

  const patientQuery = useQuery({
    queryKey: ['patient', patientId],
    queryFn: () => patientsService.getById(patientId),
    enabled: Boolean(patientId),
  });

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
    enabled: canViewAppointments,
  });

  const appointmentsQuery = useQuery({
    queryKey: ['patient-appointments', patientId, statusFilter, branchFilter, apptPage],
    queryFn: () =>
      patientsService.getAppointments(patientId, {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(branchFilter ? { branchId: branchFilter } : {}),
        page: apptPage,
        limit: 10,
      }),
    enabled: Boolean(patientId) && canViewAppointments,
  });

  if (patientQuery.isLoading) {
    return <LoadingState message="Loading centralized patient profile..." />;
  }

  if (patientQuery.isError || !patientQuery.data) {
    return (
      <ErrorState
        title="Could not load patient profile"
        message={getApiErrorMessage(patientQuery.error)}
        onRetry={() => void patientQuery.refetch()}
      />
    );
  }

  const patient = patientQuery.data;

  const handleUpdated = (_saved: PatientRecord) => {
    setFeedbackMessage('Patient profile updated successfully.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900">
              {patient.firstName} {patient.lastName}
            </h1>
            <Badge tone="teal">{patient.patientCode}</Badge>
            <Badge tone={patient.isActive ? 'emerald' : 'rose'}>
              {patient.isActive ? 'Active' : 'Inactive'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Centralized MediCore patient record accessible across authorized branches.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {headerAction}
          {canEdit && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Edit3 className="h-4 w-4" />}
              onClick={() => setIsEditOpen(true)}
            >
              Edit profile
            </Button>
          )}
        </div>
      </div>

      {feedbackMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {feedbackMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Demographics & Contact" />
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-500">
                <User className="h-4 w-4" /> Gender / DOB
              </span>
              <span className="font-medium text-slate-900">
                {patient.gender} • {patient.dateOfBirth.slice(0, 10)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Blood Group</span>
              <Badge tone="sky">
                {patient.bloodGroup ? BLOOD_GROUP_LABELS[patient.bloodGroup] : 'Not recorded'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-500">
                <Phone className="h-4 w-4" /> Phone
              </span>
              <span className="font-medium text-slate-900">{patient.phone}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-500">
                <Mail className="h-4 w-4" /> Email
              </span>
              <span className="font-medium text-slate-900">{patient.email ?? '—'}</span>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="flex items-center gap-1.5 text-slate-500">
                <MapPin className="h-4 w-4 shrink-0" /> Address
              </span>
              <span className="text-right text-slate-900">{patient.address ?? '—'}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Clinical Alerts & Branch" />
          <CardContent className="space-y-3 text-sm">
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" /> Allergies
              </p>
              <p className="mt-1 text-slate-800">{patient.allergies ?? 'None reported'}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Chronic Conditions
              </p>
              <p className="mt-1 text-slate-800">{patient.chronicConditions ?? 'None reported'}</p>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="flex items-center gap-1.5 text-slate-500">
                <Building2 className="h-4 w-4" /> Home Branch
              </span>
              <span className="font-medium text-slate-900">
                {patient.registeredBranch
                  ? `${patient.registeredBranch.code} — ${patient.registeredBranch.name}`
                  : 'Centralized'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Emergency Contact" />
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Contact Name</span>
              <span className="font-medium text-slate-900">
                {patient.emergencyContactName ?? 'Not provided'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Contact Phone</span>
              <span className="font-medium text-slate-900">
                {patient.emergencyContactPhone ?? 'Not provided'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-500">
                <Calendar className="h-4 w-4" /> Registered
              </span>
              <span className="text-slate-700">{patient.createdAt.slice(0, 10)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {canViewAppointments && (
        <Card>
          <CardHeader
            title="Appointment History (All Branches)"
            description="Cross-branch appointment history for this centralized patient."
            action={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by branch"
                  value={branchFilter}
                  onChange={(e) => {
                    setBranchFilter(e.target.value);
                    setApptPage(1);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="">All branches</option>
                  {(branchesQuery.data ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by appointment status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as AppointmentStatus | '');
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
                  <option value="NO_SHOW">NO_SHOW</option>
                </select>
              </div>
            }
          />
          <CardContent>
            {appointmentsQuery.isLoading && (
              <LoadingState message="Loading appointment history..." />
            )}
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
                  title="No appointments found"
                  description="No appointments match the current branch or status filters."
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
                        key: 'date',
                        header: 'Scheduled (UTC)',
                        render: (row) => row.scheduledStartAt.slice(0, 16).replace('T', ' '),
                      },
                      {
                        key: 'branch',
                        header: 'Branch',
                        render: (row) => `${row.branch.code} — ${row.branch.name}`,
                      },
                      {
                        key: 'doctor',
                        header: 'Doctor',
                        render: (row) =>
                          `Dr. ${row.doctor.user.firstName} ${row.doctor.user.lastName}`,
                      },
                      {
                        key: 'status',
                        header: 'Status',
                        render: (row) => (
                          <Badge tone={APPOINTMENT_STATUS_TONES[row.status]}>
                            {row.status}
                          </Badge>
                        ),
                      },
                    ]}
                  />

                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Page {appointmentsQuery.data?.meta?.page ?? 1} of{' '}
                      {Math.max(1, appointmentsQuery.data?.meta?.totalPages ?? 1)} (
                      {appointmentsQuery.data?.meta?.total ?? 0} total)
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
                        disabled={
                          apptPage >= (appointmentsQuery.data?.meta?.totalPages ?? 1)
                        }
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

      <PatientFormModal
        open={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        patient={patient}
        onSuccess={handleUpdated}
      />
    </div>
  );
}
