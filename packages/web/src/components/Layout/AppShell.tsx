import { AppShell, Burger, Group, NavLink, Text, ActionIcon } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { Outlet, useNavigate, useLocation } from 'react-router';
import { useAuth } from '../../hooks/useAuth';

const NAV_ITEMS = [
  { label: 'ダッシュボード', path: '/' },
  { label: '仕訳帳', path: '/journals' },
  { label: '勘定科目', path: '/accounts' },
  { label: '残高試算表', path: '/reports/trial-balance' },
  { label: '損益計算書', path: '/reports/profit-loss' },
  { label: '貸借対照表', path: '/reports/balance-sheet' },
  { label: '総勘定元帳', path: '/reports/general-ledger' },
  { label: '税区分', path: '/settings/tax-classes' },
  { label: '通貨', path: '/settings/currencies' },
  { label: 'ユーザー', path: '/settings/users' },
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
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            label={item.label}
            active={location.pathname === item.path}
            onClick={() => { navigate(item.path); toggle(); }}
          />
        ))}
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
