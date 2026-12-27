export interface DashboardSummaryMetrics {
  bookedRevenue: number;
  invoicedRevenue: number;
  collectedRevenue: number;
  refundsTotal: number;
  outstandingBalances: number;
  expensesTotal: number;
  operatingProfit: number;
  todayRevenue: number;
  monthlyRevenue: number;
  todayAppointments: number;
  upcomingAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  noShowAppointments: number;
  newCustomers: number;
  returningCustomers: number;
}

export interface RevenueSeriesPoint {
  dateLabel: string;
  booked: number;
  collected: number;
  expenses: number;
}

export interface AppointmentStatusPoint {
  status: string;
  count: number;
}

export interface TodayScheduleItem {
  id: string;
  startsAt: string;
  customerName: string;
  employeeName: string;
  status: string;
  bookedTotal: number;
}

export interface RecentTransactionItem {
  id: string;
  invoiceNumber: string;
  customerName: string;
  amount: number;
  method: string;
  paidAt: string;
}

export interface TopServiceItem {
  serviceName: string;
  bookingsCount: number;
  revenue: number;
}

export interface EmployeePerformanceItem {
  employeeName: string;
  completedCount: number;
  revenue: number;
}

export interface LowStockAlertItem {
  id: string;
  name: string;
  sku: string | null;
  currentStock: number;
  lowStockThreshold: number;
  unit: string;
}

export interface DashboardData {
  metrics: DashboardSummaryMetrics;
  revenueSeries: RevenueSeriesPoint[];
  appointmentBreakdown: AppointmentStatusPoint[];
  todaySchedule: TodayScheduleItem[];
  recentTransactions: RecentTransactionItem[];
  topServices: TopServiceItem[];
  employeePerformance: EmployeePerformanceItem[];
  lowStockAlerts: LowStockAlertItem[];
  customerActivityCount: number;
}
