import { CheckSquare, FileCheck2, LayoutDashboard } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';

export function LabReviewerLayout() {
  return (
    <DashboardShell
      role="LAB_REVIEWER"
      accentLabel="Report Review"
      profilePath="/laboratory/reviewer-profile"
      navItems={[
        { label: 'Review Queue', to: '/laboratory/reviewer', icon: <LayoutDashboard className="h-4 w-4" /> },
        { label: 'Pending Approvals', to: '/laboratory/approvals', icon: <CheckSquare className="h-4 w-4" /> },
        { label: 'Published Reports', to: '/laboratory/published', icon: <FileCheck2 className="h-4 w-4" /> },
      ]}
    />
  );
}
