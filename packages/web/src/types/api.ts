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
  dueDate: string | null;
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

export type PurchaseRequest = {
  purchaseRequestId: string;
  requestNumber: string;
  title: string;
  requesterName: string;
  paymentMethod: string;
  supplierName: string;
  estimatedAmount: string;
  currency: string;
  category: string | null;
  description: string | null;
  status: string;
  approvedAt: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApprovalStep = {
  stepId: string;
  requestId: string;
  stepOrder: number;
  approverName: string;
  status: string;
  comment: string | null;
  decidedAt: string | null;
  createdAt: string;
};

export type PurchaseOrder = {
  poId: string;
  poNumber: string;
  requestId: string | null;
  supplierName: string;
  orderDate: string;
  expectedDate: string | null;
  paymentMethod: string;
  status: string;
  subtotal: string;
  taxAmount: string;
  total: string;
  accrualJournalId: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PurchasePayment = {
  paymentId: string;
  poId: string;
  paymentDate: string;
  amount: string;
  paymentMethod: string;
  paymentJournalId: string | null;
  bankTransactionId: string | null;
  status: string;
  notes: string | null;
  metadata: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
};

export type RecurringSchedule = {
  scheduleId: string;
  scheduleName: string;
  templateRequest: Record<string, unknown>;
  templateLines: unknown[];
  frequency: string;
  nextDate: string | null;
  isActive: boolean;
  lastGeneratedAt: string | null;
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

// Revenue Flow types
export type PipelineStage =
  | 'quote_draft' | 'quote_sent' | 'quote_accepted'
  | 'quote_rejected' | 'quote_expired'
  | 'order_draft' | 'ordered' | 'fulfilled'
  | 'invoice_draft' | 'invoiced' | 'paid'
  | 'cancelled';

export type InputMode = 'human' | 'ai_suggested' | 'mixed';

export type RevenueFlowItem = {
  flow_id: string;
  flow_source: 'sales_order' | 'orphan_quote';
  pipeline_stage: PipelineStage;
  input_mode: InputMode;
  quote_id: string | null;
  quote_number: string | null;
  quote_status: string | null;
  quote_date: string | null;
  quote_valid_until: string | null;
  quote_total: string | null;
  sales_order_id: string | null;
  order_number: string | null;
  sales_order_status: string | null;
  order_date: string | null;
  delivery_date: string | null;
  customer_name: string;
  subtotal: string;
  tax_amount: string;
  total: string;
  invoice_id: string | null;
  invoice_number: string | null;
  invoice_status: string | null;
  invoice_date: string | null;
  due_date: string | null;
  invoice_total: string | null;
  invoice_journal_id: string | null;
  journal_status: string | null;
  journal_date: string | null;
  ai_line_count: number | null;
  human_line_count: number | null;
  total_line_count: number | null;
  avg_ai_confidence: string | null;
  human_review_status: 'pending' | 'approved' | 'needs_revision' | 'not_applicable';
  journal_creation_status: 'none' | 'exists';
  created_at: string;
  updated_at: string;
};

export type RevenueFlowSummary = Record<PipelineStage, number>;

// Line item types for quotes, sales orders, invoices
export type QuoteLine = {
  lineId: string;
  quoteId: string;
  itemDescription: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  taxClassId: string | null;
  sortOrder: number;
};

export type SalesOrderLine = {
  lineId: string;
  salesOrderId: string;
  itemDescription: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  taxClassId: string | null;
  sortOrder: number;
};

export type InvoiceLine = {
  lineId: string;
  invoiceId: string;
  itemDescription: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  taxClassId: string | null;
  accountCode: string;
  sortOrder: number;
};

export type QuoteWithLines = Quote & { lines: QuoteLine[] };
export type SalesOrderWithLines = SalesOrder & { lines: SalesOrderLine[] };
export type InvoiceWithLines = Invoice & { lines: InvoiceLine[] };

// ============================================================
// Document Pipeline types
// ============================================================

export type PipelineDeal = {
  dealId: string;
  dealNumber: string;
  title: string;
  customerName: string;
  customerContact: string | null;
  customerEmail: string | null;
  status: string;
  expectedAmount: string | null;
  expectedCloseDate: string | null;
  assignedTo: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PipelineQuote = {
  quoteId: string;
  dealId: string;
  revision: number;
  status: string;
  title: string;
  freeeUrl: string;
  freeeDealId: string | null;
  amount: string | null;
  validUntil: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PipelineOrder = {
  orderId: string;
  orderNumber: string;
  dealId: string;
  quoteId: string;
  agreementId: string | null;
  status: string;
  customerName: string;
  orderDate: string;
  amount: string | null;
  documentUrl: string;
  documentSource: string;
  paymentTerms: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PipelineLicenseKey = {
  licenseKeyId: string;
  orderId: string;
  keyValue: string;
  productName: string;
  productCode: string | null;
  licenseType: string;
  status: string;
  issuedAt: string;
  expiresAt: string | null;
  activatedAt: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  metadata: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PipelineAgreement = {
  agreementId: string;
  agreementNumber: string;
  title: string;
  customerName: string;
  version: string;
  status: string;
  effectiveDate: string;
  expiryDate: string | null;
  autoRenew: boolean;
  documentUrl: string;
  documentSource: string;
  signedAt: string | null;
  signedBy: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PipelineInvoice = {
  pipelineInvoiceId: string;
  orderId: string;
  status: string;
  title: string;
  freeeUrl: string;
  freeeInvoiceId: string | null;
  amount: string | null;
  invoiceDate: string | null;
  dueDate: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};
