import { CalendarCheck, CreditCard, ListOrdered, Users } from 'lucide-react';
import { EmptyState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';

export function ReceptionistDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Front Desk Operations</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage patient registration, branch appointments, live queues, and front-desk billing.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Branch Check-ins" value="—" icon={<Users className="h-5 w-5" />} />
        <StatCard label="Today's Appointments" value="—" icon={<CalendarCheck className="h-5 w-5" />} />
        <StatCard label="Waiting in Queue" value="—" icon={<ListOrdered className="h-5 w-5" />} />
        <StatCard label="Pending Invoices" value="—" icon={<CreditCard className="h-5 w-5" />} />
      </div>

      <Card>
        <CardHeader
          title="Active Branch Queue"
          description="Real-time branch queue board powered by Socket.IO."
        />
        <CardContent>
          <EmptyState
            title="Queue board ready"
            description="Receptionist queue controls, patient registration forms, and invoice checkout views will connect here."
          />
        </CardContent>
      </Card>
    </div>
  );
}
