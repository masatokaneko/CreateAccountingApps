import { Card, Grid, Group, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Journal, Account } from '../types/api';

export function DashboardPage() {
  const { data: journals } = useQuery({
    queryKey: ['journals', 'recent'],
    queryFn: () => api.get<Journal[]>('/journals', { per_page: 5 }),
  });

  const { data: accounts } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => api.get<Account[]>('/accounts', { flat: true }),
  });

  return (
    <Stack>
      <Title order={2}>ダッシュボード</Title>
      <Grid>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card shadow="xs" padding="lg" radius="md" withBorder>
            <Text size="sm" c="dimmed">仕訳数</Text>
            <Text size="xl" fw={700}>{journals?.length ?? '-'}</Text>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card shadow="xs" padding="lg" radius="md" withBorder>
            <Text size="sm" c="dimmed">勘定科目数</Text>
            <Text size="xl" fw={700}>{accounts?.length ?? '-'}</Text>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Card shadow="xs" padding="lg" radius="md" withBorder>
            <Text size="sm" c="dimmed">本日</Text>
            <Text size="xl" fw={700}>{new Date().toLocaleDateString('ja-JP')}</Text>
          </Card>
        </Grid.Col>
      </Grid>

      <Title order={3} mt="md">最近の仕訳</Title>
      {(journals ?? []).map((j) => (
        <Card key={j.journalId} shadow="xs" padding="sm" radius="md" withBorder>
          <Group justify="space-between">
            <div>
              <Text size="sm" fw={500}>{j.journalDate} — {j.description || '(説明なし)'}</Text>
              <Text size="xs" c="dimmed">ID: {j.journalId.slice(0, 8)}...</Text>
            </div>
            <Text
              size="xs"
              c={j.status === 'confirmed' ? 'green' : j.status === 'draft' ? 'yellow' : 'red'}
              fw={600}
            >
              {j.status}
            </Text>
          </Group>
        </Card>
      ))}
    </Stack>
  );
}
