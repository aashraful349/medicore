import { Calendar, FileText, LayoutDashboard, ListOrdered, Receipt, Stethoscope, UserCheck } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';

export function PatientLayout() {
  return (
    <DashboardShell
      role="PATIENT"
      accentLabel="Patient Portal"
      profilePath="/patient/profile"
      navItems={[
        { label: 'Overview', to: '/patient/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
        { label: 'Medical Profile', to: '/patient/medical-profile', icon: <UserCheck className="h-4 w-4" /> },
        { label: 'Find Doctors', to: '/patient/doctors', icon: <Stethoscope className="h-4 w-4" /> },
        { label: 'Appointments', to: '/patient/appointments', icon: <Calendar className="h-4 w-4" /> },
        { label: 'Queue Status', to: '/patient/queue', icon: <ListOrdered className="h-4 w-4" /> },
        { label: 'Lab Reports', to: '/patient/reports', icon: <FileText className="h-4 w-4" /> },
        { label: 'Billing & Receipts', to: '/patient/billing', icon: <Receipt className="h-4 w-4" /> },
      ]}
    />
  );
}
