import { BarChart3, Building2, CreditCard, LayoutDashboard, ShieldCheck, Users } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';

export function AdminLayout() {
  return (
    <DashboardShell
      role="ADMIN"
      accentLabel="Administration"
      profilePath="/admin/profile"
      navItems={[
        { label: 'Overview', to: '/admin/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
        { label: 'Branches', to: '/admin/branches', icon: <Building2 className="h-4 w-4" /> },
        { label: 'Patients', to: '/admin/patients', icon: <Users className="h-4 w-4" /> },
        { label: 'Staff & Doctors', to: '/admin/staff', icon: <Users className="h-4 w-4" /> },
        { label: 'Billing', to: '/admin/billing', icon: <CreditCard className="h-4 w-4" /> },
        { label: 'Analytics', to: '/admin/analytics', icon: <BarChart3 className="h-4 w-4" /> },
        { label: 'Audit Logs', to: '/admin/audit-logs', icon: <ShieldCheck className="h-4 w-4" /> },
      ]}
    />
  );
}
