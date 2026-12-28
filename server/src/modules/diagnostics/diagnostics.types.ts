import type {
  AbnormalFlag,
  DiagnosticReportStatus,
  OrderPriority,
  SampleStatus,
  SampleType,
  TestCategory,
  TestOrderStatus,
} from '@prisma/client';

export interface CreateDiagnosticTestInput {
  code: string;
  name: string;
  category: TestCategory;
  description?: string | undefined;
  sampleType: SampleType;
  unitPrice: string;
  turnaroundHours: number;
  referenceRangeText?: string | undefined;
  requiresFasting?: boolean | undefined;
}

export interface UpdateDiagnosticTestInput {
  name?: string | undefined;
  category?: TestCategory | undefined;
  description?: string | null | undefined;
  sampleType?: SampleType | undefined;
  unitPrice?: string | undefined;
  turnaroundHours?: number | undefined;
  referenceRangeText?: string | null | undefined;
  requiresFasting?: boolean | undefined;
  isActive?: boolean | undefined;
}

export interface ListDiagnosticTestsQuery {
  search?: string | undefined;
  category?: TestCategory | undefined;
  sampleType?: SampleType | undefined;
  includeInactive?: boolean | undefined;
  page: number;
  limit: number;
}

export interface CreateTestOrderInput {
  patientId: string;
  branchId: string;
  doctorId?: string | undefined;
  consultationId?: string | undefined;
  priority?: OrderPriority | undefined;
  clinicalIndication?: string | undefined;
  notes?: string | undefined;
  diagnosticTestIds: string[];
}

export interface ListTestOrdersQuery {
  patientId?: string | undefined;
  branchId?: string | undefined;
  doctorId?: string | undefined;
  status?: TestOrderStatus | undefined;
  priority?: OrderPriority | undefined;
  page: number;
  limit: number;
}

export interface CollectSampleInput {
  testOrderItemId?: string | undefined;
  sampleType: SampleType;
  storageLocation?: string | undefined;
  notes?: string | undefined;
}

export interface UpdateSampleStatusInput {
  status: SampleStatus;
  rejectionReason?: string | undefined;
  storageLocation?: string | undefined;
  notes?: string | undefined;
}

export interface AssignOrderItemTechnicianInput {
  technicianUserId: string;
}

export interface EnterTestResultInput {
  resultValue: string;
  resultUnit?: string | undefined;
  referenceRange?: string | undefined;
  abnormalFlag?: AbnormalFlag | undefined;
  technicianNotes?: string | undefined;
}

export interface CreateReportInput {
  testOrderId: string;
  summary?: string | undefined;
  findings?: string | undefined;
  interpretation?: string | undefined;
}

export interface UpdateReportInput {
  summary?: string | undefined;
  findings?: string | undefined;
  interpretation?: string | undefined;
}

export interface ReviewReportInput {
  decision: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED';
  reviewComments: string;
}

export interface ListReportsQuery {
  patientId?: string | undefined;
  branchId?: string | undefined;
  status?: DiagnosticReportStatus | undefined;
  publishedOnly?: boolean | undefined;
  page: number;
  limit: number;
}

export interface DiagnosticActorContext {
  userId: string;
  role: string;
}
