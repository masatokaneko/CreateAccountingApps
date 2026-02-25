import { Badge, Button, Group, Pagination, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineDeal } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  open: 'blue',
  qualified: 'cyan',
  proposed: 'orange',
  won: 'green',
  lost: 'red',
  cancelled: 'gray',
};

const STATUS_LABELS: Record<string, string> = {
  open: 'オープン',
  qualified: '見込み',
  proposed: '提案中',
  won: '受注',
  lost: '失注',
  cancelled: 'キャンセル',
};

export function DealListPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['pipeline-deals', { page, status, search }],
    queryFn: () =>
      api.getPaginated<PipelineDeal>('/pipeline/deals', {
        page,
        per_page: perPage,
        ...(status ? { status } : {}),
        ...(search ? { customer_name: search } : {}),
      }),
  });

  const totalPages = data ? Math.ceil(data.meta.total / perPage) : 0;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>案件一覧</Title>
        <Button onClick={() => navigate('/deals/new')}>新規作成</Button>
      </Group>
      <Group>
        <TextInput placeholder="顧客名で検索..." value={search} onChange={(e) => { setSearch(e.currentTarget.value); setPage(1); }} w={250} />
        <Select
          placeholder="ステータス"
          clearable
          data={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))}
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          w={150}
        />
      </Group>

      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>案件番号</Table.Th>
            <Table.Th>タイトル</Table.Th>
            <Table.Th>顧客名</Table.Th>
            <Table.Th>見込金額</Table.Th>
            <Table.Th>クローズ予定日</Table.Th>
            <Table.Th>担当</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={7}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={7}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((d) => (
            <Table.Tr key={d.dealId} onClick={() => navigate(`/deals/${d.dealId}`)} style={{ cursor: 'pointer' }}>
              <Table.Td>{d.dealNumber}</Table.Td>
              <Table.Td>{d.title}</Table.Td>
              <Table.Td>{d.customerName}</Table.Td>
              <Table.Td style={{ textAlign: 'right' }}>
                {d.expectedAmount ? Number(d.expectedAmount).toLocaleString('ja-JP') : '-'}
              </Table.Td>
              <Table.Td>{d.expectedCloseDate || '-'}</Table.Td>
              <Table.Td>{d.assignedTo || '-'}</Table.Td>
              <Table.Td>
                <Badge color={STATUS_COLORS[d.status] ?? 'gray'} size="sm">
                  {STATUS_LABELS[d.status] ?? d.status}
                </Badge>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {totalPages > 1 && <Group justify="center"><Pagination value={page} onChange={setPage} total={totalPages} /></Group>}
    </Stack>
  );
}
