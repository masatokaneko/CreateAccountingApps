import { Routes, Route, Navigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { Layout } from '../components/Layout/AppShell';
import { LoginPage } from '../pages/auth/Login';
import { DashboardPage } from '../pages/Dashboard';
import { JournalListPage } from '../pages/journals/JournalList';
import { JournalDetailPage } from '../pages/journals/JournalDetail';
import { JournalCreatePage } from '../pages/journals/JournalCreate';
import { AccountListPage } from '../pages/accounts/AccountList';
import { TrialBalancePage } from '../pages/reports/TrialBalance';
import { ProfitLossPage } from '../pages/reports/ProfitLoss';
import { BalanceSheetPage } from '../pages/reports/BalanceSheet';
import { GeneralLedgerPage } from '../pages/reports/GeneralLedger';
import { RevenueFlowPage } from '../pages/reports/RevenueFlow';
import { TaxClassesPage } from '../pages/settings/TaxClasses';
import { CurrenciesPage } from '../pages/settings/Currencies';
import { UsersPage } from '../pages/settings/Users';
import { DealListPage } from '../pages/deals/DealList';
import { DealCreatePage } from '../pages/deals/DealCreate';
import { DealDetailPage } from '../pages/deals/DealDetail';
import { QuoteListPage } from '../pages/quotes/QuoteList';
import { QuoteCreatePage } from '../pages/quotes/QuoteCreate';
import { QuoteDetailPage } from '../pages/quotes/QuoteDetail';
import { SalesOrderListPage } from '../pages/sales-orders/SalesOrderList';
import { SalesOrderCreatePage } from '../pages/sales-orders/SalesOrderCreate';
import { SalesOrderDetailPage } from '../pages/sales-orders/SalesOrderDetail';
import { InvoiceListPage } from '../pages/invoices/InvoiceList';
import { InvoiceCreatePage } from '../pages/invoices/InvoiceCreate';
import { InvoiceDetailPage } from '../pages/invoices/InvoiceDetail';
import { AgreementListPage } from '../pages/agreements/AgreementList';
import { AgreementCreatePage } from '../pages/agreements/AgreementCreate';
import { AgreementDetailPage } from '../pages/agreements/AgreementDetail';
import { LicenseKeyListPage } from '../pages/license-keys/LicenseKeyList';
import { LicenseKeyDetailPage } from '../pages/license-keys/LicenseKeyDetail';
import { PurchaseRequestListPage } from '../pages/purchase-requests/PurchaseRequestList';
import { PurchaseRequestCreatePage } from '../pages/purchase-requests/PurchaseRequestCreate';
import { PurchaseRequestDetailPage } from '../pages/purchase-requests/PurchaseRequestDetail';
import { PurchaseRequestEditPage } from '../pages/purchase-requests/PurchaseRequestEdit';
import { PurchaseOrderListPage } from '../pages/purchase-orders/PurchaseOrderList';
import { PurchaseOrderDetailPage } from '../pages/purchase-orders/PurchaseOrderDetail';
import { ExpenseClaimListPage } from '../pages/expense-claims/ExpenseClaimList';
import { PipelineBoardPage } from '../pages/pipeline/PipelineBoard';
import { ProcurementFlowPage } from '../pages/procurement/ProcurementFlow';
import { Center, Loader } from '@mantine/core';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <Center h="100vh"><Loader /></Center>;
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function Router() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/pipeline" element={<PipelineBoardPage />} />
        <Route path="/journals" element={<JournalListPage />} />
        <Route path="/journals/new" element={<JournalCreatePage />} />
        <Route path="/journals/:id" element={<JournalDetailPage />} />
        <Route path="/accounts" element={<AccountListPage />} />
        <Route path="/reports/trial-balance" element={<TrialBalancePage />} />
        <Route path="/reports/profit-loss" element={<ProfitLossPage />} />
        <Route path="/reports/balance-sheet" element={<BalanceSheetPage />} />
        <Route path="/reports/general-ledger" element={<GeneralLedgerPage />} />
        <Route path="/reports/revenue-flow" element={<RevenueFlowPage />} />
        {/* Document Pipeline: Deals */}
        <Route path="/deals" element={<DealListPage />} />
        <Route path="/deals/new" element={<DealCreatePage />} />
        <Route path="/deals/:id" element={<DealDetailPage />} />
        {/* Document Pipeline: Quotes (freee link) */}
        <Route path="/quotes" element={<QuoteListPage />} />
        <Route path="/quotes/new" element={<QuoteCreatePage />} />
        <Route path="/quotes/:id" element={<QuoteDetailPage />} />
        {/* Document Pipeline: Orders (Google Drive/Box link) */}
        <Route path="/sales-orders" element={<SalesOrderListPage />} />
        <Route path="/sales-orders/new" element={<SalesOrderCreatePage />} />
        <Route path="/sales-orders/:id" element={<SalesOrderDetailPage />} />
        {/* Document Pipeline: Agreements (Google Drive/Box link) */}
        <Route path="/agreements" element={<AgreementListPage />} />
        <Route path="/agreements/new" element={<AgreementCreatePage />} />
        <Route path="/agreements/:id" element={<AgreementDetailPage />} />
        {/* Document Pipeline: Invoices (freee link) */}
        <Route path="/invoices" element={<InvoiceListPage />} />
        <Route path="/invoices/new" element={<InvoiceCreatePage />} />
        <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
        {/* Document Pipeline: License Keys */}
        <Route path="/license-keys" element={<LicenseKeyListPage />} />
        <Route path="/license-keys/:id" element={<LicenseKeyDetailPage />} />
        {/* Purchase */}
        <Route path="/procurement" element={<ProcurementFlowPage />} />
        <Route path="/purchase-requests" element={<PurchaseRequestListPage />} />
        <Route path="/purchase-requests/new" element={<PurchaseRequestCreatePage />} />
        <Route path="/purchase-requests/:id" element={<PurchaseRequestDetailPage />} />
        <Route path="/purchase-requests/:id/edit" element={<PurchaseRequestEditPage />} />
        <Route path="/purchase-orders" element={<PurchaseOrderListPage />} />
        <Route path="/purchase-orders/:id" element={<PurchaseOrderDetailPage />} />
        <Route path="/expense-claims" element={<ExpenseClaimListPage />} />
        {/* Settings */}
        <Route path="/settings/tax-classes" element={<TaxClassesPage />} />
        <Route path="/settings/currencies" element={<CurrenciesPage />} />
        <Route path="/settings/users" element={<UsersPage />} />
      </Route>
    </Routes>
  );
}
