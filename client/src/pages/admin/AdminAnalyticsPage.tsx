import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Activity, Building2, CalendarDays, DollarSign, FlaskConical, Users } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { FormInput, FormSelect } from '@/components/forms/FormFields';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import {
  analyticsFilterSchema,
  type AnalyticsFilterFormValues,
} from '@/schemas/analytics.schema';
import { analyticsService } from '@/services/analytics.service';
import { getApiErrorMessage } from '@/services/api-client';
import { branchesService } from '@/services/branches.service';
import type { AnalyticsFilterParams } from '@/types/analytics.types';

export function AdminAnalyticsPage() {
  const [appliedFilters, setAppliedFilters] = useState<AnalyticsFilterParams>({});
  const [granularity, setGranularity] = useState<'daily' | 'monthly'>('daily');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AnalyticsFilterFormValues>({
    resolver: zodResolver(analyticsFilterSchema),
    defaultValues: { branchId: '', fromDate: '', toDate: '' },
  });

  const branchesListQuery = useQuery({
    queryKey: ['branches-list'],
    queryFn: () => branchesService.list(),
  });

  const overviewQuery = useQuery({
    queryKey: ['analytics-overview', appliedFilters],
    queryFn: () => analyticsService.getOverview(appliedFilters),
  });

  const dailyQuery = useQuery({
    queryKey: ['analytics-daily', appliedFilters],
    queryFn: () => analyticsService.getDailyAppointments(appliedFilters),
    enabled: granularity === 'daily',
  });

  const monthlyQuery = useQuery({
    queryKey: ['analytics-monthly', appliedFilters],
    queryFn: () => analyticsService.getMonthlyAppointments(appliedFilters),
    enabled: granularity === 'monthly',
  });

  const revenueQuery = useQuery({
    queryKey: ['analytics-revenue', appliedFilters],
    queryFn: () => analyticsService.getRevenue(appliedFilters),
  });

  const diagnosticsQuery = useQuery({
    queryKey: ['analytics-diagnostics', appliedFilters],
    queryFn: () => analyticsService.getDiagnostics(appliedFilters),
  });

  const doctorsQuery = useQuery({
    queryKey: ['analytics-doctors', appliedFilters],
    queryFn: () => analyticsService.getDoctors(appliedFilters),
  });

  const branchPerfQuery = useQuery({
    queryKey: ['analytics-branches', appliedFilters],
    queryFn: () => analyticsService.getBranches(appliedFilters),
  });

  const onApplyFilters = (values: AnalyticsFilterFormValues) => {
    setAppliedFilters({
      ...(values.branchId ? { branchId: values.branchId } : {}),
      ...(values.fromDate ? { fromDate: values.fromDate } : {}),
      ...(values.toDate ? { toDate: values.toDate } : {}),
    });
  };

  const onResetFilters = () => {
    reset({ branchId: '', fromDate: '', toDate: '' });
    setAppliedFilters({});
  };

  const isLoading =
    overviewQuery.isLoading ||
    revenueQuery.isLoading ||
    diagnosticsQuery.isLoading ||
    doctorsQuery.isLoading ||
    branchPerfQuery.isLoading;

  const firstError =
    overviewQuery.error ??
    revenueQuery.error ??
    diagnosticsQuery.error ??
    doctorsQuery.error ??
    branchPerfQuery.error;

  const appointmentSeries =
    granularity === 'daily' ? dailyQuery.data ?? [] : monthlyQuery.data ?? [];

  const revenueMethodChartData = (revenueQuery.data?.collectionsByMethod ?? []).map((item) => ({
    method: item.method,
    amount: Number(item.totalAmount),
    count: item.count,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Analytics &amp; Insights</h1>
        <p className="mt-1 text-sm text-slate-500">
          Branch performance, appointment trends, revenue collections, and diagnostic statistics.
        </p>
      </div>

      <Card>
        <CardHeader title="Filter Analytics" description="Scope metrics by branch and date range." />
        <CardContent>
          <form
            onSubmit={handleSubmit(onApplyFilters)}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <FormSelect
              label="Branch"
              error={errors.branchId?.message}
              options={[
                { label: 'All branches', value: '' },
                ...(branchesListQuery.data ?? []).map((b) => ({
                  label: `${b.name} (${b.code})`,
                  value: b.id,
                })),
              ]}
              {...register('branchId')}
            />
            <FormInput
              label="From Date"
              type="date"
              error={errors.fromDate?.message}
              {...register('fromDate')}
            />
            <FormInput
              label="To Date"
              type="date"
              error={errors.toDate?.message}
              {...register('toDate')}
            />
            <div className="flex items-end gap-2">
              <Button type="button" variant="outline" onClick={onResetFilters}>
                Reset
              </Button>
              <Button type="submit">Apply filters</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {isLoading ? (
        <LoadingState message="Loading analytics data..." />
      ) : firstError ? (
        <ErrorState
          title="Unable to load analytics"
          message={getApiErrorMessage(firstError)}
          onRetry={() => {
            void overviewQuery.refetch();
            void revenueQuery.refetch();
            void diagnosticsQuery.refetch();
            void doctorsQuery.refetch();
            void branchPerfQuery.refetch();
            void dailyQuery.refetch();
            void monthlyQuery.refetch();
          }}
        />
      ) : (
        <>
          {overviewQuery.data && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Total Patients"
                value={overviewQuery.data.totalPatients}
                icon={<Users className="h-5 w-5" />}
              />
              <StatCard
                label="Total Appointments"
                value={overviewQuery.data.totalAppointments}
                icon={<CalendarDays className="h-5 w-5" />}
              />
              <StatCard
                label="Diagnostic Orders"
                value={overviewQuery.data.totalTestOrders}
                icon={<FlaskConical className="h-5 w-5" />}
              />
              <StatCard
                label="Total Collected"
                value={`$${overviewQuery.data.financials.totalPaid}`}
                hint={`Billed: $${overviewQuery.data.financials.totalBilled} · Due: $${overviewQuery.data.financials.outstandingBalance}`}
                icon={<DollarSign className="h-5 w-5" />}
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Appointment Volume"
                description="Completed vs total appointments over time."
                action={
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant={granularity === 'daily' ? 'primary' : 'outline'}
                      onClick={() => setGranularity('daily')}
                    >
                      Daily
                    </Button>
                    <Button
                      size="sm"
                      variant={granularity === 'monthly' ? 'primary' : 'outline'}
                      onClick={() => setGranularity('monthly')}
                    >
                      Monthly
                    </Button>
                  </div>
                }
              />
              <CardContent>
                {appointmentSeries.length === 0 ? (
                  <EmptyState
                    icon={<Activity className="h-6 w-6" />}
                    title="No appointment data"
                    description="No appointments matched the selected range."
                  />
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={appointmentSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="period" stroke="#64748b" fontSize={12} />
                        <YAxis stroke="#64748b" fontSize={12} />
                        <Tooltip />
                        <Bar dataKey="total" name="Total" fill="#0f766e" radius={[4, 4, 0, 0]} />
                        <Bar
                          dataKey="completed"
                          name="Completed"
                          fill="#10b981"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="cancelled"
                          name="Cancelled"
                          fill="#f43f5e"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                title="Revenue by Payment Method"
                description={
                  revenueQuery.data
                    ? `Net refunded: $${revenueQuery.data.totalRefunded} (${revenueQuery.data.refundsCount} refund(s))`
                    : 'Collections breakdown'
                }
              />
              <CardContent>
                {revenueMethodChartData.length === 0 ? (
                  <EmptyState
                    icon={<DollarSign className="h-6 w-6" />}
                    title="No payment data"
                    description="No succeeded payments found for this filter."
                  />
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={revenueMethodChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="method" stroke="#64748b" fontSize={12} />
                        <YAxis stroke="#64748b" fontSize={12} />
                        <Tooltip />
                        <Bar
                          dataKey="amount"
                          name="Collected ($)"
                          fill="#0284c7"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Branch Performance"
              description="Operational volume and billing totals across MediCore branches."
            />
            <CardContent>
              {(branchPerfQuery.data ?? []).length === 0 ? (
                <EmptyState
                  icon={<Building2 className="h-6 w-6" />}
                  title="No branch stats"
                  description="No branch metrics matched the current filter."
                />
              ) : (
                <DataTable
                  data={branchPerfQuery.data ?? []}
                  rowKey={(row) => row.branchId}
                  columns={[
                    {
                      key: 'branch',
                      header: 'Branch',
                      render: (row) => (
                        <div>
                          <p className="font-semibold text-slate-900">{row.branchName}</p>
                          <p className="text-xs text-slate-500">
                            {row.branchCode} · {row.city}
                          </p>
                        </div>
                      ),
                    },
                    { key: 'appts', header: 'Appointments', render: (row) => row.appointmentsCount },
                    { key: 'orders', header: 'Lab Orders', render: (row) => row.diagnosticOrdersCount },
                    { key: 'billed', header: 'Billed', render: (row) => `$${row.totalBilled}` },
                    {
                      key: 'collected',
                      header: 'Collected',
                      render: (row) => (
                        <span className="font-semibold text-emerald-700">${row.totalCollected}</span>
                      ),
                    },
                    {
                      key: 'due',
                      header: 'Outstanding',
                      render: (row) => (
                        <span className="font-medium text-amber-700">
                          ${row.outstandingBalance}
                        </span>
                      ),
                    },
                  ]}
                />
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Doctor Appointment Statistics" />
              <CardContent>
                {(doctorsQuery.data ?? []).length === 0 ? (
                  <p className="text-sm text-slate-500">No doctor appointment metrics available.</p>
                ) : (
                  <DataTable
                    data={doctorsQuery.data ?? []}
                    rowKey={(row) => row.doctorId}
                    columns={[
                      {
                        key: 'doctor',
                        header: 'Doctor',
                        render: (row) => (
                          <div>
                            <p className="font-semibold text-slate-900">{row.doctorName}</p>
                            <p className="text-xs text-slate-500">{row.qualification}</p>
                          </div>
                        ),
                      },
                      { key: 'total', header: 'Total', render: (row) => row.totalAppointments },
                      {
                        key: 'completed',
                        header: 'Completed',
                        render: (row) => <Badge tone="emerald">{row.completed}</Badge>,
                      },
                      {
                        key: 'cancelled',
                        header: 'Cancelled',
                        render: (row) => <Badge tone="rose">{row.cancelled}</Badge>,
                      },
                    ]}
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader title="Top Diagnostic Tests" />
              <CardContent>
                {(diagnosticsQuery.data?.topTests ?? []).length === 0 ? (
                  <p className="text-sm text-slate-500">No diagnostic test orders recorded.</p>
                ) : (
                  <DataTable
                    data={diagnosticsQuery.data?.topTests ?? []}
                    rowKey={(row) => row.diagnosticTestId}
                    columns={[
                      {
                        key: 'test',
                        header: 'Test',
                        render: (row) => (
                          <div>
                            <p className="font-semibold text-slate-900">{row.name}</p>
                            <p className="text-xs text-slate-500">
                              {row.code} · {row.category}
                            </p>
                          </div>
                        ),
                      },
                      { key: 'count', header: 'Orders', render: (row) => row.orderCount },
                      {
                        key: 'revenue',
                        header: 'Revenue',
                        render: (row) => (
                          <span className="font-semibold text-slate-900">${row.totalRevenue}</span>
                        ),
                      },
                    ]}
                  />
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
