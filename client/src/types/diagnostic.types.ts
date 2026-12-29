export type TestCategory =
  | 'HEMATOLOGY'
  | 'BIOCHEMISTRY'
  | 'MICROBIOLOGY'
  | 'IMMUNOLOGY'
  | 'RADIOLOGY'
  | 'PATHOLOGY'
  | 'CARDIOLOGY'
  | 'OTHER';

export type SampleType =
  | 'BLOOD'
  | 'URINE'
  | 'STOOL'
  | 'SALIVA'
  | 'SWAB'
  | 'TISSUE'
  | 'IMAGING'
  | 'NONE';

export type SampleStatus =
  | 'COLLECTED'
  | 'RECEIVED'
  | 'IN_TESTING'
  | 'REJECTED'
  | 'DISPOSED';

export type OrderPriority = 'ROUTINE' | 'URGENT' | 'STAT';

export type TestOrderStatus =
  | 'ORDERED'
  | 'SAMPLE_COLLECTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type TestOrderItemStatus =
  | 'PENDING'
  | 'SAMPLE_COLLECTED'
  | 'IN_ANALYSIS'
  | 'AWAITING_REVIEW'
  | 'COMPLETED'
  | 'CANCELLED';

export type AbnormalFlag = 'NORMAL' | 'LOW' | 'HIGH' | 'CRITICAL' | 'ABNORMAL';

export type DiagnosticReportStatus =
  | 'DRAFT'
  | 'SUBMITTED_FOR_REVIEW'
  | 'REVISION_REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'AMENDED';

export interface DiagnosticTestRecord {
  id: string;
  code: string;
  name: string;
  category: TestCategory;
  description: string | null;
  sampleType: SampleType;
  unitPrice: string;
  turnaroundHours: number;
  referenceRangeText: string | null;
  requiresFasting: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TestSampleRecord {
  id: string;
  testOrderId: string;
  testOrderItemId: string | null;
  sampleCode: string;
  sampleType: SampleType;
  status: SampleStatus;
  collectedAt: string;
  storageLocation: string | null;
  rejectionReason: string | null;
  notes: string | null;
}

export interface TestOrderItemRecord {
  id: string;
  testOrderId: string;
  diagnosticTestId: string;
  status: TestOrderItemStatus;
  unitPrice: string;
  performedById: string | null;
  resultValue: string | null;
  resultUnit: string | null;
  referenceRange: string | null;
  abnormalFlag: AbnormalFlag | null;
  technicianNotes: string | null;
  diagnosticTest: {
    id: string;
    code: string;
    name: string;
    category: TestCategory;
    sampleType: SampleType;
    turnaroundHours: number;
    requiresFasting: boolean;
  };
  performedBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
}

export interface TestOrderRecord {
  id: string;
  orderNumber: string;
  patientId: string;
  branchId: string;
  doctorId: string | null;
  priority: OrderPriority;
  status: TestOrderStatus;
  clinicalIndication: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  patient: {
    id: string;
    userId: string | null;
    patientCode: string;
    firstName: string;
    lastName: string;
  };
  branch: {
    id: string;
    code: string;
    name: string;
  };
  doctor: {
    id: string;
    userId: string;
    qualification: string;
    user: {
      firstName: string;
      lastName: string;
    };
  } | null;
  items: TestOrderItemRecord[];
  samples: TestSampleRecord[];
  reports: Array<{
    id: string;
    reportNumber: string;
    version: number;
    isLatest: boolean;
    status: DiagnosticReportStatus;
    publishedAt: string | null;
  }>;
}

export interface DiagnosticReportRecord {
  id: string;
  testOrderId: string;
  reportNumber: string;
  version: number;
  isLatest: boolean;
  status: DiagnosticReportStatus;
  summary: string | null;
  findings: string | null;
  interpretation: string | null;
  attachmentUrl: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  testOrder: {
    id: string;
    orderNumber: string;
    branchId: string;
    patientId: string;
    doctorId: string | null;
    patient: {
      id: string;
      userId: string | null;
      patientCode: string;
      firstName: string;
      lastName: string;
    };
    doctor: {
      id: string;
      userId: string;
      user: { firstName: string; lastName: string };
    } | null;
    branch: {
      id: string;
      code: string;
      name: string;
    };
    items: Array<{
      id: string;
      resultValue: string | null;
      resultUnit: string | null;
      referenceRange: string | null;
      abnormalFlag: AbnormalFlag | null;
      diagnosticTest: {
        id: string;
        code: string;
        name: string;
        category: TestCategory;
      };
    }>;
  };
  authoredBy: {
    id: string;
    firstName: string;
    lastName: string;
  };
  reviewedBy: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  reviews: Array<{
    id: string;
    action: string;
    comments: string | null;
    createdAt: string;
    reviewer: {
      id: string;
      firstName: string;
      lastName: string;
    };
  }>;
}
