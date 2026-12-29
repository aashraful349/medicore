import { EmptyState } from '@/components/common/StateViews';
import { DoctorDetailView } from '@/components/doctors/DoctorDetailView';
import { useAuth } from '@/hooks/useAuth';

export function DoctorSelfSchedulePage() {
  const { user } = useAuth();

  if (!user?.doctorId) {
    return (
      <EmptyState
        title="No doctor profile linked"
        description="Contact an administrator to link your user account to a doctor profile."
      />
    );
  }

  return <DoctorDetailView doctorId={user.doctorId} />;
}
