import { useQuery } from '@tanstack/react-query';
import { Building2, Server, ShieldCheck } from 'lucide-react';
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
import { getApiErrorMessage } from '@/services/api-client';
import { healthService } from '@/services/health.service';

export function AdminDashboardPage() {
  const healthQuery = useQuery({
    queryKey: ['system-health'],
    queryFn: () => healthService.check(),
  });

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

      {healthQuery.isLoading && <LoadingState message="Checking backend API connectivity..." />}
      {healthQuery.isError && (
        <ErrorState
          title="Backend connection unavailable"
          message={getApiErrorMessage(healthQuery.error)}
          onRetry={() => void healthQuery.refetch()}
        />
      )}

      {healthQuery.data && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            label="Backend Service"
            value={healthQuery.data.service}
            hint={`Environment: ${healthQuery.data.environment}`}
            icon={<Server className="h-5 w-5" />}
          />
          <StatCard
            label="Database Status"
            value={healthQuery.data.checks.database}
            hint={`Uptime: ${healthQuery.data.uptimeSeconds}s`}
            icon={<ShieldCheck className="h-5 w-5" />}
          />
          <StatCard
            label="Multi-Branch Ready"
            value="Active"
            hint="Connect /api/v1/analytics/branches"
            icon={<Building2 className="h-5 w-5" />}
          />
        </div>
      )}

      <Card>
        <CardHeader
          title="Branch Analytics Overview"
          description="Recharts container configured for /api/v1/analytics endpoints."
        />
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip />
                <Bar dataKey="total" fill="#0f766e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
