import { FlaskConical, TestTube2 } from 'lucide-react';
import { EmptyState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';

export function LabTechnicianDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Laboratory Workbench</h1>
        <p className="mt-1 text-sm text-slate-500">
          Collect samples, update processing statuses, enter test results, and submit draft reports.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="Samples Pending Collection" value="—" icon={<TestTube2 className="h-5 w-5" />} />
        <StatCard label="Draft Reports" value="—" icon={<FlaskConical className="h-5 w-5" />} />
      </div>

      <Card>
        <CardHeader title="Assigned Diagnostic Orders" description="Track sample barcodes and enter lab findings." />
        <CardContent>
          <EmptyState
            title="Lab technician workbench ready"
            description="Diagnostic order items, sample collection forms, and PDF attachment uploaders will render here."
          />
        </CardContent>
      </Card>
    </div>
  );
}
