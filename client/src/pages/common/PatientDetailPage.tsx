import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { ErrorState } from '@/components/common/StateViews';
import { PatientDetailView } from '@/components/patients/PatientDetailView';
import { Button } from '@/components/ui/Button';

export function PatientDetailPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();

  if (!patientId) {
    return <ErrorState message="Patient ID is missing from the URL." />;
  }

  return (
    <PatientDetailView
      patientId={patientId}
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
