import { useQuery } from '@tanstack/react-query';
import { Eye, FlaskConical, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { CreateOrderModal } from '@/components/diagnostics/CreateOrderModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import { diagnosticsService } from '@/services/diagnostics.service';
import type { OrderPriority, TestOrderStatus } from '@/types/diagnostic.types';

export function DiagnosticOrdersPage() {
  const { user } = useAuth();
  const canCreateOrder =
    user?.role === 'DOCTOR' || user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN';

  const detailBasePath =
    user?.role === 'LAB_TECHNICIAN' ? '/laboratory/samples' : '/doctor/diagnostics';

  const [branchId, setBranchId] = useState('');
  const [statusFilter, setStatusFilter] = useState<TestOrderStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<OrderPriority | ''>('');
  const [page, setPage] = useState(1);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const branchesQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
  });

  const branchOptions = useMemo(() => {
    const all = branchesQuery.data ?? [];
    if (user?.role !== 'ADMIN' && user?.role !== 'PATIENT' && (user?.branches.length ?? 0) > 0) {
      const allowed = new Set(user!.branches.map((b) => b.branchId));
      return all.filter((b) => allowed.has(b.id));
    }
    return all;
  }, [branchesQuery.data, user]);

  const ordersQuery = useQuery({
    queryKey: ['diagnostic-orders', { branchId, statusFilter, priorityFilter, page }],
    queryFn: () =>
      diagnosticsService.listOrders({
        ...(branchId ? { branchId } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(priorityFilter ? { priority: priorityFilter } : {}),
        page,
        limit: 10,
      }),
  });

  const orders = ordersQuery.data?.data ?? [];
  const meta = ordersQuery.data?.meta;
  const totalPages = meta?.totalPages ?? 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Diagnostic Orders &amp; Samples</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track laboratory test orders, specimen collection, and result entry.
          </p>
        </div>

        {canCreateOrder && (
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setIsCreateOpen(true)}>
            New test order
          </Button>
        )}
      </div>

      {banner && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {banner}
        </div>
      )}

      <Card>
        <CardHeader title="Filter Orders" />
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              aria-label="Filter by branch"
              value={branchId}
              onChange={(e) => {
                setBranchId(e.target.value);
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
            >
              <option value="">All branches</option>
              {branchOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by order status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as TestOrderStatus | '');
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
            >
              <option value="">All statuses</option>
              <option value="ORDERED">Ordered</option>
              <option value="SAMPLE_COLLECTED">Sample Collected</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value as OrderPriority | '');
                setPage(1);
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
            >
              <option value="">All priorities</option>
              <option value="ROUTINE">Routine</option>
              <option value="URGENT">Urgent</option>
              <option value="STAT">STAT</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {ordersQuery.isLoading ? (
        <LoadingState message="Loading diagnostic orders..." />
      ) : ordersQuery.isError ? (
        <ErrorState
          title="Unable to load diagnostic orders"
          message={getApiErrorMessage(ordersQuery.error)}
          onRetry={() => void ordersQuery.refetch()}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<FlaskConical className="h-6 w-6" />}
          title="No diagnostic orders found"
          description="No test orders match your current filters."
          action={
            canCreateOrder ? (
              <Button onClick={() => setIsCreateOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
                New test order
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <CardHeader title={`Test Orders (${meta?.total ?? orders.length})`} />
          <CardContent className="space-y-4">
            <DataTable
              data={orders}
              rowKey={(row) => row.id}
              columns={[
                {
                  key: 'order',
                  header: 'Order',
                  render: (row) => (
                    <div>
                      <p className="font-semibold text-slate-900">{row.orderNumber}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(row.createdAt).toLocaleDateString()} · {row.items.length} test(s)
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
                  key: 'branch',
                  header: 'Branch',
                  render: (row) => (
                    <span className="text-xs font-medium text-slate-700">
                      {row.branch.name} ({row.branch.code})
                    </span>
                  ),
                },
                {
                  key: 'priority',
                  header: 'Priority',
                  render: (row) => (
                    <Badge tone={row.priority === 'ROUTINE' ? 'neutral' : 'rose'}>
                      {row.priority}
                    </Badge>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => (
                    <Badge
                      tone={
                        row.status === 'COMPLETED'
                          ? 'emerald'
                          : row.status === 'CANCELLED'
                            ? 'rose'
                            : 'sky'
                      }
                    >
                      {row.status}
                    </Badge>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  render: (row) => (
                    <Link
                      to={`${detailBasePath}/${row.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Open
                    </Link>
                  ),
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

      <CreateOrderModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={(created) => setBanner(`Diagnostic order ${created.orderNumber} created.`)}
      />
    </div>
  );
}
