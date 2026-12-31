export const PAYMENT_METHOD_OPTIONS = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "wallet", label: "Wallet" },
  { value: "online", label: "Online" },
] as const;

export interface ReportFilters {
  employeeId?: string;
  categoryId?: string;
  paymentMethod?: string;
}

export interface FinancialReportData {
  summary: {
    bookedRevenue: number;
    invoicedRevenue: number;
    collectedRevenue: number;
    refundsTotal: number;
    outstandingBalances: number;
    expensesTotal: number;
    operatingProfit: number;
    profitMarginPct: number;
    avgTicket: number;
    totalAppointments: number;
    completedAppointments: number;
    cancelledAppointments: number;
    noShowAppointments: number;
    cancellationRatePct: number;
    newCustomers: number;
    returningCustomers: number;
  };
  paymentReconciliation: Array<{
    method: string;
    txCount: number;
    total: number;
    sharePct: number;
  }>;
  expenseByCategory: Array<{
    category: string;
    txCount: number;
    total: number;
    sharePct: number;
  }>;
  appointmentBreakdown: Array<{
    status: string;
    count: number;
  }>;
  topServices: Array<{
    serviceName: string;
    categoryName: string;
    bookingsCount: number;
    revenue: number;
    sharePct: number;
  }>;
  employeePerformance: Array<{
    employeeId: string;
    employeeName: string;
    completedCount: number;
    totalCount: number;
    revenue: number;
    avgTicket: number;
    commissions: number;
  }>;
  dailyRows: Array<{
    day: string;
    booked: number;
    collected: number;
    refunds: number;
    expenses: number;
    operatingProfit: number;
  }>;
  comparison: {
    prevLabel: string;
    prevCollectedRevenue: number;
    prevBookedRevenue: number;
    prevOperatingProfit: number;
    prevAvgTicket: number;
    prevTotalAppointments: number;
    collectedDeltaPct: number | null;
    bookedDeltaPct: number | null;
    profitDeltaPct: number | null;
    avgTicketDeltaPct: number | null;
    appointmentsDeltaPct: number | null;
  };
  hourlyDemand: Array<{
    hour: number;
    label: string;
    bookings: number;
    revenue: number;
  }>;
  weekdayDemand: Array<{
    dow: number;
    label: string;
    bookings: number;
    revenue: number;
  }>;
  categoryBreakdown: Array<{
    categoryName: string;
    bookingsCount: number;
    revenue: number;
    avgPrice: number;
    sharePct: number;
  }>;
  topCustomers: Array<{
    customerId: string;
    customerName: string;
    phone: string | null;
    visitsCount: number;
    totalSpent: number;
    avgSpend: number;
    lastVisit: string;
  }>;
  lostRevenue: number;
  insights: Array<{
    id: string;
    title: string;
    detail: string;
    tone: "neutral" | "accent" | "warning";
  }>;
  filterOptions: {
    employees: Array<{ id: string; fullName: string }>;
    categories: Array<{ id: string; name: string }>;
  };
}
