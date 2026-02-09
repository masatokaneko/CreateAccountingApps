import { AppShell, Burger, Group, NavLink, Text, ActionIcon } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { Outlet, useNavigate, useLocation } from 'react-router';
import { useAuth } from '../../hooks/useAuth';

const NAV_ITEMS = [
  { label: 'ダッシュボード', path: '/', group: 'メイン' },
  { label: '仕訳帳', path: '/journals', group: '会計' },
  { label: '勘定科目', path: '/accounts', group: '会計' },
  { label: '見積書', path: '/quotes', group: '販売' },
  { label: '受注', path: '/sales-orders', group: '販売' },
  { label: '請求書', path: '/invoices', group: '販売' },
  { label: '発注', path: '/purchase-orders', group: '購買' },
  { label: '経費精算', path: '/expense-claims', group: '購買' },
  { label: '残高試算表', path: '/reports/trial-balance', group: 'レポート' },
  { label: '損益計算書', path: '/reports/profit-loss', group: 'レポート' },
  { label: '貸借対照表', path: '/reports/balance-sheet', group: 'レポート' },
  { label: '総勘定元帳', path: '/reports/general-ledger', group: 'レポート' },
  { label: '税区分', path: '/settings/tax-classes', group: '設定' },
  { label: '通貨', path: '/settings/currencies', group: '設定' },
  { label: 'ユーザー', path: '/settings/users', group: '設定' },
];

export function Layout() {
  const [opened, { toggle }] = useDisclosure();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 240, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group>
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <Text size="lg" fw={700}>AI Accounting</Text>
          </Group>
          <Group>
            <Text size="sm" c="dimmed">{user?.username}</Text>
            <ActionIcon variant="subtle" onClick={logout} title="ログアウト">
              <Text size="xs">↗</Text>
            </ActionIcon>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        {(() => {
          let lastGroup = '';
          return NAV_ITEMS.map((item) => {
            const showGroup = item.group !== lastGroup;
            lastGroup = item.group;
            return (
              <div key={item.path}>
                {showGroup && (
                  <Text size="xs" fw={700} c="dimmed" mt="sm" mb={4} px="sm">
                    {item.group}
                  </Text>
                )}
                <NavLink
                  label={item.label}
                  active={location.pathname === item.path}
                  onClick={() => { navigate(item.path); toggle(); }}
                />
              </div>
            );
          });
        })()}
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
