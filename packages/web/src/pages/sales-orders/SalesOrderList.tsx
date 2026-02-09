import { Badge, Group, Pagination, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { SalesOrder } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  confirmed: 'blue',
  shipped: 'cyan',
  completed: 'green',
  cancelled: 'red',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  confirmed: '確定',
  shipped: '出荷済',
  completed: '完了',
  cancelled: 'キャンセル',
};

export function SalesOrderListPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['sales-orders', { page, status, search }],
    queryFn: () =>
      api.getPaginated<SalesOrder>('/sales-orders', {
        page,
        per_page: perPage,
        ...(status ? { status } : {}),
        ...(search ? { customer_name: search } : {}),
      }),
  });

  const totalPages = data ? Math.ceil(data.meta.total / perPage) : 0;

  return (
    <Stack>
      <Title order={2}>受注一覧</Title>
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
            <Table.Th>納品日</Table.Th>
            <Table.Th>合計金額</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={6}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={6}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((o) => (
            <Table.Tr key={o.salesOrderId}>
              <Table.Td>{o.orderNumber}</Table.Td>
              <Table.Td>{o.customerName}</Table.Td>
              <Table.Td>{o.orderDate}</Table.Td>
              <Table.Td>{o.deliveryDate || '-'}</Table.Td>
              <Table.Td style={{ textAlign: 'right' }}>{Number(o.total).toLocaleString('ja-JP')}</Table.Td>
              <Table.Td><Badge color={STATUS_COLORS[o.status] ?? 'gray'} size="sm">{STATUS_LABELS[o.status] ?? o.status}</Badge></Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {totalPages > 1 && <Group justify="center"><Pagination value={page} onChange={setPage} total={totalPages} /></Group>}
    </Stack>
  );
}
