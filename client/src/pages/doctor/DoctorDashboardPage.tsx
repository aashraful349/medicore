import { CalendarClock, ClipboardList, Stethoscope } from 'lucide-react';
import { EmptyState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';

export function DoctorDashboardPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Clinical Console — Dr. {user?.lastName ?? 'Physician'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Review your branch schedule, call patients from your queue, and order diagnostics.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Patients Waiting" value="—" icon={<Stethoscope className="h-5 w-5" />} />
        <StatCard label="Scheduled Today" value="—" icon={<CalendarClock className="h-5 w-5" />} />
        <StatCard label="Lab Results Ready" value="—" icon={<ClipboardList className="h-5 w-5" />} />
      </div>

      <Card>
        <CardHeader title="Consultation Queue" description="Patients checked in for your active branch." />
        <CardContent>
          <EmptyState
            title="Clinical workspace ready"
            description="Doctor queue controls, consultation notes, and diagnostic order workflows will render here."
          />
        </CardContent>
      </Card>
    </div>
  );
}
