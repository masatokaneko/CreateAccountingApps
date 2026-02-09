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
import { TaxClassesPage } from '../pages/settings/TaxClasses';
import { CurrenciesPage } from '../pages/settings/Currencies';
import { UsersPage } from '../pages/settings/Users';
import { QuoteListPage } from '../pages/quotes/QuoteList';
import { SalesOrderListPage } from '../pages/sales-orders/SalesOrderList';
import { InvoiceListPage } from '../pages/invoices/InvoiceList';
import { PurchaseOrderListPage } from '../pages/purchase-orders/PurchaseOrderList';
import { ExpenseClaimListPage } from '../pages/expense-claims/ExpenseClaimList';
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
        <Route path="/journals" element={<JournalListPage />} />
        <Route path="/journals/new" element={<JournalCreatePage />} />
        <Route path="/journals/:id" element={<JournalDetailPage />} />
        <Route path="/accounts" element={<AccountListPage />} />
        <Route path="/reports/trial-balance" element={<TrialBalancePage />} />
        <Route path="/reports/profit-loss" element={<ProfitLossPage />} />
        <Route path="/reports/balance-sheet" element={<BalanceSheetPage />} />
        <Route path="/reports/general-ledger" element={<GeneralLedgerPage />} />
        <Route path="/quotes" element={<QuoteListPage />} />
        <Route path="/sales-orders" element={<SalesOrderListPage />} />
        <Route path="/invoices" element={<InvoiceListPage />} />
        <Route path="/purchase-orders" element={<PurchaseOrderListPage />} />
        <Route path="/expense-claims" element={<ExpenseClaimListPage />} />
        <Route path="/settings/tax-classes" element={<TaxClassesPage />} />
        <Route path="/settings/currencies" element={<CurrenciesPage />} />
        <Route path="/settings/users" element={<UsersPage />} />
      </Route>
    </Routes>
  );
}
