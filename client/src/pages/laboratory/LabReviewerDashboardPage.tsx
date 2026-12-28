import { CheckSquare, FileCheck2 } from 'lucide-react';
import { EmptyState } from '@/components/common/StateViews';
import { StatCard } from '@/components/common/StatCard';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';

export function LabReviewerDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Diagnostic Report Review</h1>
        <p className="mt-1 text-sm text-slate-500">
          Evaluate submitted lab reports, request revisions, approve, and publish to patients.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="Awaiting Review" value="—" icon={<CheckSquare className="h-5 w-5" />} />
        <StatCard label="Published Today" value="—" icon={<FileCheck2 className="h-5 w-5" />} />
      </div>

      <Card>
        <CardHeader title="Pending Report Approvals" description="Reports submitted by laboratory technicians." />
        <CardContent>
          <EmptyState
            title="Report review queue ready"
            description="Submitted diagnostic reports with reviewer approval/rejection controls will render here."
          />
        </CardContent>
      </Card>
    </div>
  );
}
