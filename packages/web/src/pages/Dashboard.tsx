import { Card, Grid, Group, Stack, Text, Title, Table } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { DashboardSummary, MonthlyTrend, Journal } from '../types/api';

function formatAmount(value: string | number): string {
  return Number(value).toLocaleString('ja-JP');
}

export function DashboardPage() {
  const { data: summary } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => api.get<DashboardSummary>('/dashboard/summary'),
  });

  const { data: trend } = useQuery({
    queryKey: ['dashboard', 'monthly-trend'],
    queryFn: () => api.get<MonthlyTrend[]>('/dashboard/monthly-trend', { months: 6 }),
  });

  const { data: journals } = useQuery({
    queryKey: ['journals', 'recent'],
    queryFn: () => api.get<Journal[]>('/journals', { per_page: 5 }),
  });

  return (
    <Stack>
      <Title order={2}>ダッシュボード</Title>

      <Grid>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card shadow="xs" padding="lg" radius="md" withBorder>
            <Text size="sm" c="dimmed">現預金残高</Text>
            <Text size="xl" fw={700}>{summary ? `¥${formatAmount(summary.cash_balance)}` : '-'}</Text>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card shadow="xs" padding="lg" radius="md" withBorder>
            <Text size="sm" c="dimmed">売掛金</Text>
            <Text size="xl" fw={700}>{summary ? `¥${formatAmount(summary.accounts_receivable)}` : '-'}</Text>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card shadow="xs" padding="lg" radius="md" withBorder>
            <Text size="sm" c="dimmed">買掛金</Text>
            <Text size="xl" fw={700}>{summary ? `¥${formatAmount(summary.accounts_payable)}` : '-'}</Text>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card shadow="xs" padding="lg" radius="md" withBorder>
            <Text size="sm" c="dimmed">当月売上</Text>
            <Text size="xl" fw={700} c="blue">{summary ? `¥${formatAmount(summary.monthly_revenue)}` : '-'}</Text>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card shadow="xs" padding="lg" radius="md" withBorder>
            <Text size="sm" c="dimmed">当月費用</Text>
            <Text size="xl" fw={700} c="orange">{summary ? `¥${formatAmount(summary.monthly_expense)}` : '-'}</Text>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card shadow="xs" padding="lg" radius="md" withBorder>
            <Text size="sm" c="dimmed">当月利益</Text>
            <Text size="xl" fw={700} c={summary && Number(summary.monthly_profit) >= 0 ? 'green' : 'red'}>
              {summary ? `¥${formatAmount(summary.monthly_profit)}` : '-'}
            </Text>
          </Card>
        </Grid.Col>
      </Grid>

      {trend && trend.length > 0 && (
        <>
          <Title order={3} mt="md">月次推移</Title>
          <Table striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>月</Table.Th>
                <Table.Th style={{ textAlign: 'right' }}>売上</Table.Th>
                <Table.Th style={{ textAlign: 'right' }}>費用</Table.Th>
                <Table.Th style={{ textAlign: 'right' }}>利益</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {trend.map((t) => (
                <Table.Tr key={t.period}>
                  <Table.Td>{t.period}</Table.Td>
                  <Table.Td style={{ textAlign: 'right' }}>¥{formatAmount(t.revenue)}</Table.Td>
                  <Table.Td style={{ textAlign: 'right' }}>¥{formatAmount(t.expense)}</Table.Td>
                  <Table.Td style={{ textAlign: 'right', color: Number(t.profit) >= 0 ? 'green' : 'red' }}>
                    ¥{formatAmount(t.profit)}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </>
      )}

      <Title order={3} mt="md">最近の仕訳</Title>
      {(journals ?? []).map((j) => (
        <Card key={j.journalId} shadow="xs" padding="sm" radius="md" withBorder>
          <Group justify="space-between">
            <div>
              <Text size="sm" fw={500}>{j.journalDate} — {j.description || '(説明なし)'}</Text>
              <Text size="xs" c="dimmed">ID: {j.journalId.slice(0, 8)}...</Text>
            </div>
            <Text size="xs" c={j.status === 'confirmed' ? 'green' : j.status === 'draft' ? 'yellow' : 'red'} fw={600}>
              {j.status}
            </Text>
          </Group>
        </Card>
      ))}
    </Stack>
  );
}
