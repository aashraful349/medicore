import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorState } from '@/components/common/StateViews';
import { DoctorDetailView } from '@/components/doctors/DoctorDetailView';
import { Button } from '@/components/ui/Button';

export function DoctorDetailPage() {
  const { doctorId } = useParams<{ doctorId: string }>();
  const navigate = useNavigate();

  if (!doctorId) {
    return <ErrorState message="Doctor ID is missing from the URL." />;
  }

  return (
    <DoctorDetailView
      doctorId={doctorId}
      headerAction={
        <Button
          variant="outline"
          size="sm"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={() => navigate(-1)}
        >
          Back
        </Button>
      }
    />
  );
}
