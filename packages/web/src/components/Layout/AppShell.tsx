import {
  AppShell, Burger, Group, Text, ActionIcon, UnstyledButton,
  Stack, Box, Divider, ScrollArea, Tooltip,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { Outlet, useNavigate, useLocation } from 'react-router';
import { useAuth } from '../../hooks/useAuth';

type NavItem = { label: string; path: string; group: string };

const NAV_ITEMS: NavItem[] = [
  { label: 'ダッシュボード', path: '/', group: 'メイン' },
  { label: '案件ボード', path: '/pipeline', group: 'メイン' },
  { label: '仕訳帳', path: '/journals', group: '会計' },
  { label: '勘定科目', path: '/accounts', group: '会計' },
  { label: '案件', path: '/deals', group: '販売' },
  { label: '見積書', path: '/quotes', group: '販売' },
  { label: '受注', path: '/sales-orders', group: '販売' },
  { label: '契約', path: '/agreements', group: '販売' },
  { label: '請求書', path: '/invoices', group: '販売' },
  { label: 'ライセンスキー', path: '/license-keys', group: '販売' },
  { label: '購買フロー', path: '/procurement', group: '購買' },
  { label: '購買申請', path: '/purchase-requests', group: '購買' },
  { label: '発注', path: '/purchase-orders', group: '購買' },
  { label: '経費精算', path: '/expense-claims', group: '購買' },
  { label: '残高試算表', path: '/reports/trial-balance', group: 'レポート' },
  { label: '損益計算書', path: '/reports/profit-loss', group: 'レポート' },
  { label: '貸借対照表', path: '/reports/balance-sheet', group: 'レポート' },
  { label: '総勘定元帳', path: '/reports/general-ledger', group: 'レポート' },
  { label: '収益フロー', path: '/reports/revenue-flow', group: 'レポート' },
  { label: '税区分', path: '/settings/tax-classes', group: '設定' },
  { label: '通貨', path: '/settings/currencies', group: '設定' },
  { label: 'ユーザー', path: '/settings/users', group: '設定' },
];

const GROUP_COLORS: Record<string, string> = {
  'メイン': '#228be6',
  '会計': '#15aabf',
  '販売': '#40c057',
  '購買': '#fab005',
  'レポート': '#be4bdb',
  '設定': '#868e96',
};

function NavItemButton({
  item,
  active,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  onClick: () => void;
}) {
  const groupColor = GROUP_COLORS[item.group] ?? '#868e96';

  return (
    <UnstyledButton
      onClick={onClick}
      py={6}
      px="sm"
      style={{
        display: 'block',
        width: '100%',
        borderRadius: 6,
        backgroundColor: active ? 'var(--mantine-color-blue-0)' : undefined,
        borderLeft: active ? `3px solid ${groupColor}` : '3px solid transparent',
        transition: 'all 120ms ease',
      }}
      mod={{ hover: true }}
      styles={{
        root: {
          '&:hover': {
            backgroundColor: active ? undefined : 'var(--mantine-color-gray-0)',
          },
        },
      }}
    >
      <Text
        size="sm"
        fw={active ? 600 : 400}
        c={active ? 'blue.7' : 'gray.8'}
        lh={1.4}
      >
        {item.label}
      </Text>
    </UnstyledButton>
  );
}

function NavGroup({
  group,
  items,
  currentPath,
  onNavigate,
}: {
  group: string;
  items: NavItem[];
  currentPath: string;
  onNavigate: (path: string) => void;
}) {
  const color = GROUP_COLORS[group] ?? '#868e96';

  return (
    <Box mb={4}>
      <Group gap={6} px="sm" mb={2} mt={12}>
        <Box
          w={18}
          h={18}
          style={{
            borderRadius: 4,
            backgroundColor: color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Text size="10px" fw={700} c="white" lh={1}>
            {group.charAt(0)}
          </Text>
        </Box>
        <Text size="xs" fw={700} c="gray.5" tt="uppercase" lh={1}>
          {group}
        </Text>
      </Group>
      <Stack gap={1} pl={4}>
        {items.map((item) => (
          <NavItemButton
            key={item.path}
            item={item}
            active={item.path === '/' ? currentPath === '/' : currentPath.startsWith(item.path)}
            onClick={() => onNavigate(item.path)}
          />
        ))}
      </Stack>
    </Box>
  );
}

export function Layout() {
  const [opened, { toggle, close }] = useDisclosure();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();

  const groups: { group: string; items: NavItem[] }[] = [];
  for (const item of NAV_ITEMS) {
    const last = groups[groups.length - 1];
    if (last && last.group === item.group) {
      last.items.push(item);
    } else {
      groups.push({ group: item.group, items: [item] });
    }
  }

  const handleNavigate = (path: string) => {
    navigate(path);
    close();
  };

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 250, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
      styles={{
        navbar: {
          borderRight: '1px solid var(--mantine-color-gray-2)',
          backgroundColor: 'var(--mantine-color-gray-0)',
        },
      }}
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group gap="sm">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <Box
              w={32}
              h={32}
              style={{
                borderRadius: 8,
                background: 'linear-gradient(135deg, #228be6 0%, #15aabf 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text size="sm" fw={800} c="white" lh={1}>A</Text>
            </Box>
            <Text size="lg" fw={700} c="gray.8">AI Accounting</Text>
          </Group>
          <Group gap="sm">
            <Box
              px="sm"
              py={4}
              style={{
                borderRadius: 20,
                backgroundColor: 'var(--mantine-color-blue-0)',
              }}
            >
              <Text size="xs" fw={500} c="blue.7">{user?.username ?? 'Guest'}</Text>
            </Box>
            <Tooltip label="ログアウト" position="bottom">
              <ActionIcon variant="subtle" color="gray" onClick={logout} size="sm">
                <Text size="xs" lh={1}>&#x2197;</Text>
              </ActionIcon>
            </Tooltip>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar>
        <ScrollArea type="auto" offsetScrollbars px="xs" py="xs">
          {groups.map((g, i) => (
            <NavGroup
              key={g.group}
              group={g.group}
              items={g.items}
              currentPath={location.pathname}
              onNavigate={handleNavigate}
            />
          ))}
        </ScrollArea>
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
