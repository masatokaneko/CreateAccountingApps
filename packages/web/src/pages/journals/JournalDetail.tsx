import { Badge, Button, Card, Group, Stack, Table, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { api } from '../../lib/api';
import type { JournalWithLines } from '../../types/api';

export function JournalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: journal, isLoading } = useQuery({
    queryKey: ['journal', id],
    queryFn: () => api.get<JournalWithLines>(`/journals/${id}`),
    enabled: !!id,
  });

  const confirmMut = useMutation({
    mutationFn: () => api.post(`/journals/${id}/confirm`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['journal', id] });
      notifications.show({ title: '成功', message: '仕訳を確定しました', color: 'green' });
    },
  });

  const reverseMut = useMutation({
    mutationFn: () => api.post(`/journals/${id}/reverse`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['journal', id] });
      notifications.show({ title: '成功', message: '仕訳を取消しました', color: 'green' });
    },
  });

  const deleteMut = useMutation({
    mutationFn: () => api.del(`/journals/${id}`),
    onSuccess: () => {
      notifications.show({ title: '成功', message: '仕訳を削除しました', color: 'green' });
      navigate('/journals');
    },
  });

  if (isLoading) return <Text>読み込み中...</Text>;
  if (!journal) return <Text>仕訳が見つかりません</Text>;

  const fmt = (v: string) => Number(v).toLocaleString('ja-JP');

  return (
    <Stack>
      <Group justify="space-between">
        <Group>
          <Title order={2}>仕訳詳細</Title>
          <Badge color={journal.status === 'confirmed' ? 'green' : journal.status === 'draft' ? 'yellow' : 'red'}>
            {journal.status}
          </Badge>
        </Group>
        <Group>
          {journal.status === 'draft' && (
            <>
              <Button variant="light" onClick={() => confirmMut.mutate()} loading={confirmMut.isPending}>
                確定
              </Button>
              <Button variant="light" color="red" onClick={() => deleteMut.mutate()} loading={deleteMut.isPending}>
                削除
              </Button>
            </>
          )}
          {journal.status === 'confirmed' && (
            <Button variant="light" color="orange" onClick={() => reverseMut.mutate()} loading={reverseMut.isPending}>
              取消（逆仕訳）
            </Button>
          )}
          <Button variant="subtle" onClick={() => navigate('/journals')}>戻る</Button>
        </Group>
      </Group>

      <Card shadow="xs" padding="md" withBorder>
        <Group gap="xl">
          <div>
            <Text size="xs" c="dimmed">日付</Text>
            <Text fw={500}>{journal.journalDate}</Text>
          </div>
          <div>
            <Text size="xs" c="dimmed">摘要</Text>
            <Text fw={500}>{journal.description || '-'}</Text>
          </div>
          <div>
            <Text size="xs" c="dimmed">会計期間</Text>
            <Text fw={500}>{journal.fiscalPeriod || '-'}</Text>
          </div>
          <div>
            <Text size="xs" c="dimmed">ソースタイプ</Text>
            <Text fw={500}>{journal.sourceType || '-'}</Text>
          </div>
        </Group>
      </Card>

      <Title order={3}>仕訳明細</Title>
      <Table striped withTableBorder>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>勘定科目</Table.Th>
            <Table.Th>科目名</Table.Th>
            <Table.Th ta="right">金額</Table.Th>
            <Table.Th>貸借</Table.Th>
            <Table.Th>税区分</Table.Th>
            <Table.Th>摘要</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {journal.lines.map((line) => {
            const num = Number(line.amount);
            return (
              <Table.Tr key={line.lineId}>
                <Table.Td>{line.account_code}</Table.Td>
                <Table.Td>{line.account_name}</Table.Td>
                <Table.Td ta="right" c={num < 0 ? 'red' : undefined}>
                  {fmt(String(Math.abs(num)))}
                </Table.Td>
                <Table.Td>{num >= 0 ? '借方' : '貸方'}</Table.Td>
                <Table.Td>{line.tax_code || '-'}</Table.Td>
                <Table.Td>{line.description || '-'}</Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}
