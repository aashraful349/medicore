import { FlaskConical, LayoutDashboard, TestTube2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';

export function LabTechnicianLayout() {
  return (
    <DashboardShell
      role="LAB_TECHNICIAN"
      accentLabel="Laboratory Tech"
      profilePath="/laboratory/profile"
      navItems={[
        { label: 'Lab Workbench', to: '/laboratory/technician', icon: <LayoutDashboard className="h-4 w-4" /> },
        { label: 'Sample Queue', to: '/laboratory/samples', icon: <TestTube2 className="h-4 w-4" /> },
        { label: 'Draft Reports', to: '/laboratory/drafts', icon: <FlaskConical className="h-4 w-4" /> },
      ]}
    />
  );
}
