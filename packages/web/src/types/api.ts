export type Journal = {
  journalId: string;
  journalDate: string;
  description: string | null;
  sourceType: string | null;
  sourceId: string | null;
  status: string;
  fiscalPeriod: string | null;
  createdBy: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type JournalLine = {
  lineId: string;
  journalId: string;
  accountId: string;
  lineNo: number;
  amount: string;
  currency: string;
  amountInCurrency: string | null;
  taxClassId: string | null;
  description: string | null;
  tags: string[];
  aiSuggested: boolean;
  aiConfidence: string | null;
  account_code: string;
  account_name: string;
  account_type: string;
  tax_code: string | null;
};

export type JournalWithLines = Journal & { lines: JournalLine[] };

export type Account = {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountType: string;
  normalBalance: string;
  parentAccountId: string | null;
  isActive: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  children?: Account[];
};

export type TaxClass = {
  taxClassId: string;
  taxCode: string;
  taxName: string;
  rate: string;
  taxType: string;
  calcMethod: string;
  rounding: string;
  isActive: boolean;
};

export type Currency = {
  currencyCode: string;
  currencyName: string;
  decimalPlaces: number;
};

export type User = {
  userId: string;
  username: string;
  email: string | null;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
};

export type TrialBalanceRow = {
  account_code: string;
  account_name: string;
  account_type: string;
  opening_balance: string;
  debit_total: string;
  credit_total: string;
  closing_balance: string;
};

export type TrialBalanceReport = {
  report_type: string;
  date_to: string;
  generated_at: string;
  accounts: TrialBalanceRow[];
  totals: {
    debit_total: string;
    credit_total: string;
    is_balanced: boolean;
  };
};

export type ProfitLossReport = {
  period: { from: string; to: string };
  revenue: Array<{ account_code: string; account_name: string; amount: string }>;
  expense: Array<{ account_code: string; account_name: string; amount: string }>;
  totals: { revenue: string; expense: string; net_income: string };
};

export type BalanceSheetReport = {
  date: string;
  assets: Array<{ account_code: string; account_name: string; amount: string }>;
  liabilities: Array<{ account_code: string; account_name: string; amount: string }>;
  equity: Array<{ account_code: string; account_name: string; amount: string }>;
  totals: { assets: string; liabilities: string; equity: string };
};

export type GLReport = {
  account_code: string;
  account_name: string;
  period: { from: string; to: string };
  opening_balance: string;
  lines: Array<{
    journal_id: string;
    journal_date: string;
    description: string;
    amount: string;
    balance: string;
  }>;
  closing_balance: string;
};

export type PaginatedResponse<T> = {
  data: T[];
  total: number;
};

export type AuthResponse = {
  user: { userId: string; username: string; email: string | null; role: string; isActive: boolean };
  access_token: string;
  refresh_token: string;
};

// Phase 2 types
export type Quote = {
  quoteId: string;
  quoteNumber: string;
  customerName: string;
  quoteDate: string;
  validUntil: string | null;
  status: string;
  subtotal: string;
  taxAmount: string;
  total: string;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SalesOrder = {
  salesOrderId: string;
  orderNumber: string;
  customerName: string;
  orderDate: string;
  deliveryDate: string | null;
  status: string;
  subtotal: string;
  taxAmount: string;
  total: string;
  quoteId: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Invoice = {
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  invoiceDate: string;
  dueDate: string;
  status: string;
  subtotal: string;
  taxAmount: string;
  total: string;
  paidAmount: string;
  salesOrderId: string | null;
  journalId: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PurchaseOrder = {
  poId: string;
  poNumber: string;
  supplierName: string;
  orderDate: string;
  expectedDate: string | null;
  status: string;
  subtotal: string;
  taxAmount: string;
  total: string;
  journalId: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ExpenseClaim = {
  claimId: string;
  claimNumber: string;
  claimantName: string;
  claimDate: string;
  status: string;
  totalAmount: string;
  journalId: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DashboardSummary = {
  date: string;
  cash_balance: string;
  accounts_receivable: string;
  accounts_payable: string;
  monthly_revenue: string;
  monthly_expense: string;
  monthly_profit: string;
};

export type MonthlyTrend = {
  period: string;
  revenue: string;
  expense: string;
  profit: string;
};
