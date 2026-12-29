import { CalendarClock, CalendarDays, ClipboardList, LayoutDashboard, Stethoscope, Users } from 'lucide-react';
import { DashboardShell } from '@/components/layout/DashboardShell';

export function DoctorLayout() {
  return (
    <DashboardShell
      role="DOCTOR"
      accentLabel="Clinical Console"
      profilePath="/doctor/profile"
      navItems={[
        { label: 'Overview', to: '/doctor/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
        { label: 'My Schedule', to: '/doctor/schedule', icon: <CalendarClock className="h-4 w-4" /> },
        { label: 'Appointments', to: '/doctor/appointments', icon: <CalendarDays className="h-4 w-4" /> },
        { label: 'Patient Queue', to: '/doctor/queue', icon: <Stethoscope className="h-4 w-4" /> },
        { label: 'Patients', to: '/doctor/patients', icon: <Users className="h-4 w-4" /> },
        { label: 'Diagnostic Orders', to: '/doctor/diagnostics', icon: <ClipboardList className="h-4 w-4" /> },
      ]}
    />
  );
}
