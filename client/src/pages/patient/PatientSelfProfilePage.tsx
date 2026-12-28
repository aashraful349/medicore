import { EmptyState } from '@/components/common/StateViews';
import { PatientDetailView } from '@/components/patients/PatientDetailView';
import { useAuth } from '@/hooks/useAuth';

export function PatientSelfProfilePage() {
  const { user } = useAuth();

  if (!user?.patientId) {
    return (
      <EmptyState
        title="No patient profile linked"
        description="Your account does not have an associated patient profile yet."
      />
    );
  }

  return <PatientDetailView patientId={user.patientId} />;
}
