import { Calendar, FileText, Receipt } from 'lucide-react';
import { EmptyState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';

export function PatientDashboardPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Welcome back, {user?.firstName ?? 'Patient'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Centralized overview of your appointments, live queue tokens, lab reports, and invoices.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Upcoming Appointments"
          value="—"
          hint="Connected to /api/v1/appointments"
          icon={<Calendar className="h-5 w-5" />}
        />
        <StatCard
          label="Published Reports"
          value="—"
          hint="Connected to /api/v1/diagnostics/reports"
          icon={<FileText className="h-5 w-5" />}
        />
        <StatCard
          label="Outstanding Balance"
          value="—"
          hint="Connected to /api/v1/billing/invoices"
          icon={<Receipt className="h-5 w-5" />}
        />
      </div>

      <Card>
        <CardHeader
          title="Recent Activity"
          description="Your upcoming appointments and recently published diagnostic reports will appear here."
        />
        <CardContent>
          <EmptyState
            title="Patient workspace ready"
            description="Connect patient feature modules to display live appointments, queue positions, and downloadable lab reports."
          />
        </CardContent>
      </Card>
    </div>
  );
}
