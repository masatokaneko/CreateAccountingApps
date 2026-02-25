import { Anchor, Badge, Button, Group, Pagination, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineOrder } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  confirmed: 'blue',
  fulfilled: 'cyan',
  completed: 'green',
  cancelled: 'red',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  confirmed: '確認済',
  fulfilled: '納品済',
  completed: '完了',
  cancelled: 'キャンセル',
};

export function SalesOrderListPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['pipeline-orders', { page, status, search }],
    queryFn: () =>
      api.getPaginated<PipelineOrder>('/pipeline/orders', {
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
        <Title order={2}>受注一覧</Title>
      </Group>
      <Group>
        <TextInput placeholder="顧客名で検索..." value={search} onChange={(e) => { setSearch(e.currentTarget.value); setPage(1); }} w={250} />
        <Select placeholder="ステータス" clearable data={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))} value={status} onChange={(v) => { setStatus(v); setPage(1); }} w={150} />
      </Group>

      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>受注番号</Table.Th>
            <Table.Th>顧客名</Table.Th>
            <Table.Th>受注日</Table.Th>
            <Table.Th>ドキュメント</Table.Th>
            <Table.Th>参考金額</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={6}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={6}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((o) => (
            <Table.Tr key={o.orderId} onClick={() => navigate(`/sales-orders/${o.orderId}`)} style={{ cursor: 'pointer' }}>
              <Table.Td>{o.orderNumber}</Table.Td>
              <Table.Td>{o.customerName}</Table.Td>
              <Table.Td>{o.orderDate}</Table.Td>
              <Table.Td>
                <Anchor href={o.documentUrl} target="_blank" onClick={(e) => e.stopPropagation()} size="sm">
                  {o.documentSource === 'google_drive' ? 'Google Drive' : o.documentSource === 'box' ? 'Box' : o.documentSource}
                </Anchor>
              </Table.Td>
              <Table.Td style={{ textAlign: 'right' }}>
                {o.amount ? Number(o.amount).toLocaleString('ja-JP') : '-'}
              </Table.Td>
              <Table.Td><Badge color={STATUS_COLORS[o.status] ?? 'gray'} size="sm">{STATUS_LABELS[o.status] ?? o.status}</Badge></Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {totalPages > 1 && <Group justify="center"><Pagination value={page} onChange={setPage} total={totalPages} /></Group>}
    </Stack>
  );
}
