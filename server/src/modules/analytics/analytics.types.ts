export interface AnalyticsFilterQuery {
  branchId?: string | undefined;
  fromDate?: Date | undefined;
  toDate?: Date | undefined;
}

export interface AnalyticsActorContext {
  userId: string;
  role: string;
}

export interface DailyAppointmentMetric {
  date: string;
  total: number;
  completed: number;
  cancelled: number;
  noShow: number;
}

export interface MonthlyAppointmentMetric {
  month: string;
  total: number;
  completed: number;
  cancelled: number;
  noShow: number;
}
