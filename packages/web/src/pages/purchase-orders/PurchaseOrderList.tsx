import { Badge, Group, Pagination, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { PurchaseOrder } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  ordered: 'blue',
  received: 'cyan',
  completed: 'green',
  cancelled: 'red',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  ordered: '発注済',
  received: '検収済',
  completed: '完了',
  cancelled: 'キャンセル',
};

export function PurchaseOrderListPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['purchase-orders', { page, status, search }],
    queryFn: () =>
      api.getPaginated<PurchaseOrder>('/purchase-orders', {
        page,
        per_page: perPage,
        ...(status ? { status } : {}),
        ...(search ? { supplier_name: search } : {}),
      }),
  });

  const totalPages = data ? Math.ceil(data.meta.total / perPage) : 0;

  return (
    <Stack>
      <Title order={2}>発注一覧</Title>
      <Group>
        <TextInput placeholder="仕入先名で検索..." value={search} onChange={(e) => { setSearch(e.currentTarget.value); setPage(1); }} w={250} />
        <Select placeholder="ステータス" clearable data={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))} value={status} onChange={(v) => { setStatus(v); setPage(1); }} w={150} />
      </Group>

      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>発注番号</Table.Th>
            <Table.Th>仕入先名</Table.Th>
            <Table.Th>発注日</Table.Th>
            <Table.Th>納品予定日</Table.Th>
            <Table.Th>合計金額</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={6}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={6}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((po) => (
            <Table.Tr key={po.poId}>
              <Table.Td>{po.poNumber}</Table.Td>
              <Table.Td>{po.supplierName}</Table.Td>
              <Table.Td>{po.orderDate}</Table.Td>
              <Table.Td>{po.expectedDate || '-'}</Table.Td>
              <Table.Td style={{ textAlign: 'right' }}>{Number(po.total).toLocaleString('ja-JP')}</Table.Td>
              <Table.Td><Badge color={STATUS_COLORS[po.status] ?? 'gray'} size="sm">{STATUS_LABELS[po.status] ?? po.status}</Badge></Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {totalPages > 1 && <Group justify="center"><Pagination value={page} onChange={setPage} total={totalPages} /></Group>}
    </Stack>
  );
}
