import { useQuery } from '@tanstack/react-query';
import { Activity, Building2, DollarSign, Users } from 'lucide-react';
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
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">System Administration</h1>
          <p className="mt-1 text-sm text-slate-500">
            Multi-branch oversight, analytics, staff access control, and audit monitoring.
          </p>
        </div>
        {healthQuery.data && (
          <Badge tone={healthQuery.data.status === 'ok' ? 'emerald' : 'amber'}>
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Patients"
              value={overviewQuery.data.totalPatients}
              icon={<Users className="h-5 w-5" />}
            />
            <StatCard
              label="Total Appointments"
              value={overviewQuery.data.totalAppointments}
              icon={<Activity className="h-5 w-5" />}
            />
            <StatCard
              label="Diagnostic Orders"
              value={overviewQuery.data.totalTestOrders}
              icon={<Building2 className="h-5 w-5" />}
            />
            <StatCard
              label="Total Collected"
              value={`$${overviewQuery.data.financials.totalPaid}`}
              hint={`Outstanding: $${overviewQuery.data.financials.outstandingBalance}`}
              icon={<DollarSign className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader
              title="Daily Appointments"
              description="Aggregated appointment volume from /api/v1/analytics/appointments/daily."
            />
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyQuery.data ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="period" stroke="#64748b" fontSize={12} />
                    <YAxis stroke="#64748b" fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="total" name="Total" fill="#0f766e" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
