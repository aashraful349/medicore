import { CalendarCheck, CreditCard, LayoutDashboard, ListOrdered, Stethoscope, Users } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';

export function ReceptionistLayout() {
  return (
    <DashboardShell
      role="RECEPTIONIST"
      accentLabel="Front Desk"
      profilePath="/receptionist/profile"
      navItems={[
        { label: 'Overview', to: '/receptionist/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
        { label: 'Patients', to: '/receptionist/patients', icon: <Users className="h-4 w-4" /> },
        { label: 'Doctors', to: '/receptionist/doctors', icon: <Stethoscope className="h-4 w-4" /> },
        { label: 'Appointments', to: '/receptionist/appointments', icon: <CalendarCheck className="h-4 w-4" /> },
        { label: 'Live Queue', to: '/receptionist/queues', icon: <ListOrdered className="h-4 w-4" /> },
        { label: 'Billing & Invoices', to: '/receptionist/billing', icon: <CreditCard className="h-4 w-4" /> },
      ]}
    />
  );
}
