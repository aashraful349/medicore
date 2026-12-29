export interface AnalyticsFilterParams {
  branchId?: string;
  fromDate?: string;
  toDate?: string;
}

export interface AnalyticsOverviewResponse {
  totalPatients: number;
  totalAppointments: number;
  appointmentsByStatus: Array<{ status: string; count: number }>;
  totalTestOrders: number;
  financials: {
    invoiceCount: number;
    totalBilled: string;
    totalPaid: string;
    totalRefunded: string;
    outstandingBalance: string;
    succeededPaymentsCount: number;
    succeededPaymentsTotal: string;
  };
}

export interface AppointmentPeriodStat {
  period: string;
  total: number;
  completed: number;
  cancelled: number;
  noShow: number;
}

export interface RevenueAnalyticsResponse {
  invoicesCount: number;
  grossSubtotal: string;
  totalDiscounts: string;
  totalTax: string;
  totalBilled: string;
  totalCollected: string;
  totalRefunded: string;
  refundsCount: number;
  outstandingInvoicesCount: number;
  outstandingBalanceTotal: string;
  collectionsByMethod: Array<{
    method: string;
    count: number;
    totalAmount: string;
  }>;
}

export interface DiagnosticsAnalyticsResponse {
  ordersByStatus: Array<{ status: string; count: number }>;
  reportsByStatus: Array<{ status: string; count: number }>;
  topTests: Array<{
    diagnosticTestId: string;
    code: string;
    name: string;
    category: string;
    orderCount: number;
    totalRevenue: string;
  }>;
}

export interface DoctorAnalyticsStat {
  doctorId: string;
  doctorName: string;
  qualification: string;
  totalAppointments: number;
  completed: number;
  cancelled: number;
  noShow: number;
}

export interface BranchAnalyticsStat {
  branchId: string;
  branchCode: string;
  branchName: string;
  city: string;
  appointmentsCount: number;
  diagnosticOrdersCount: number;
  invoicesCount: number;
  totalBilled: string;
  totalCollected: string;
  outstandingBalance: string;
}
