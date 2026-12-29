import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Building2,
  CreditCard,
  DollarSign,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ErrorState, LoadingState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { getApiErrorMessage } from '@/services/api-client';
import { dashboardService } from '@/services/dashboard.service';
import { healthService } from '@/services/health.service';

export function AdminDashboardPage() {
  const { selectedBranchId } = useAuth();

  const healthQuery = useQuery({
    queryKey: ['system-health'],
    queryFn: () => healthService.check(),
  });

  const overviewQuery = useQuery({
    queryKey: ['admin-analytics-overview', selectedBranchId],
    queryFn: () => dashboardService.getAnalyticsOverview(selectedBranchId),
  });

  const dailyQuery = useQuery({
    queryKey: ['admin-analytics-daily', selectedBranchId],
    queryFn: () => dashboardService.getDailyAppointments(selectedBranchId),
  });

  const isLoading = healthQuery.isLoading || overviewQuery.isLoading || dailyQuery.isLoading;
  const firstError = overviewQuery.error ?? healthQuery.error ?? dailyQuery.error;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Executive Overview
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            System Administration
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Multi-branch oversight, revenue performance, staff access control, and system health.
          </p>
        </div>
        {healthQuery.data && (
          <Badge tone={healthQuery.data.status === 'ok' ? 'emerald' : 'amber'} dot>
            API: {healthQuery.data.status.toUpperCase()} • DB: {healthQuery.data.checks.database}
          </Badge>
        )}
      </div>

      {isLoading && <LoadingState message="Loading MediCore system analytics..." />}

      {!isLoading && firstError && (
        <ErrorState
          title="Could not load administration metrics"
          message={getApiErrorMessage(firstError)}
          onRetry={() => {
            void healthQuery.refetch();
            void overviewQuery.refetch();
            void dailyQuery.refetch();
          }}
        />
      )}

      {!isLoading && !firstError && overviewQuery.data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Patients"
              value={overviewQuery.data.totalPatients}
              hint="Centralized patient registry"
              accent="teal"
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              label="Total Appointments"
              value={overviewQuery.data.totalAppointments}
              hint="Across authorized branches"
              accent="sky"
              icon={<Activity className="h-5 w-5" />}
            />
            <StatCard
              label="Diagnostic Orders"
              value={overviewQuery.data.totalTestOrders}
              hint="Lab & imaging requests"
              accent="amber"
              icon={<Building2 className="h-5 w-5" />}
            />
            <StatCard
              label="Total Collected"
              value={`$${overviewQuery.data.financials.totalPaid}`}
              hint={`Outstanding: $${overviewQuery.data.financials.outstandingBalance}`}
              accent="emerald"
              icon={<DollarSign className="h-5 w-5" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader
                title="Daily Appointments"
                description="Completed vs total appointment volume across the active scope."
                action={
                  <Link
                    to="/admin/analytics"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    Full analytics
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />
              <CardContent>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyQuery.data ?? []} barGap={6}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="period"
                        stroke="#94a3b8"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="#94a3b8"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #e2e8f0',
                          boxShadow: '0 10px 24px rgba(15,23,42,0.08)',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="total" name="Total" fill="#0f7a74" radius={[6, 6, 0, 0]} />
                      <Bar
                        dataKey="completed"
                        name="Completed"
                        fill="#34d399"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                title="Quick Actions"
                description="Jump straight to core admin workflows."
              />
              <CardContent className="space-y-2.5">
                {[
                  {
                    to: '/admin/branches',
                    label: 'Manage Branches',
                    desc: 'Locations, hours & access control',
                    icon: <Building2 className="h-4 w-4 text-teal-700" />,
                  },
                  {
                    to: '/admin/staff',
                    label: 'Doctors & Schedules',
                    desc: 'Specializations & availability',
                    icon: <Users className="h-4 w-4 text-sky-700" />,
                  },
                  {
                    to: '/admin/billing',
                    label: 'Billing & Refunds',
                    desc: 'Invoices, payments & approvals',
                    icon: <CreditCard className="h-4 w-4 text-emerald-700" />,
                  },
                  {
                    to: '/admin/analytics',
                    label: 'Analytics Suite',
                    desc: 'Revenue, doctors & test trends',
                    icon: <BarChart3 className="h-4 w-4 text-amber-700" />,
                  },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="group flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 transition-all hover:border-teal-200 hover:bg-teal-50/40"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white shadow-xs ring-1 ring-slate-200/70">
                        {item.icon}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                        <p className="text-xs text-slate-500">{item.desc}</p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-teal-700" />
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
