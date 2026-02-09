import { Badge, Group, Pagination, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { Invoice } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  issued: 'blue',
  paid: 'green',
  partially_paid: 'cyan',
  overdue: 'red',
  cancelled: 'gray',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  issued: '発行済',
  paid: '入金済',
  partially_paid: '一部入金',
  overdue: '延滞',
  cancelled: 'キャンセル',
};

export function InvoiceListPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['invoices', { page, status, search }],
    queryFn: () =>
      api.getPaginated<Invoice>('/invoices', {
        page,
        per_page: perPage,
        ...(status ? { status } : {}),
        ...(search ? { customer_name: search } : {}),
      }),
  });

  const totalPages = data ? Math.ceil(data.meta.total / perPage) : 0;

  return (
    <Stack>
      <Title order={2}>請求書一覧</Title>
      <Group>
        <TextInput placeholder="顧客名で検索..." value={search} onChange={(e) => { setSearch(e.currentTarget.value); setPage(1); }} w={250} />
        <Select placeholder="ステータス" clearable data={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))} value={status} onChange={(v) => { setStatus(v); setPage(1); }} w={150} />
      </Group>

      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>請求番号</Table.Th>
            <Table.Th>顧客名</Table.Th>
            <Table.Th>請求日</Table.Th>
            <Table.Th>支払期限</Table.Th>
            <Table.Th>請求額</Table.Th>
            <Table.Th>入金額</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={7}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={7}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((inv) => (
            <Table.Tr key={inv.invoiceId}>
              <Table.Td>{inv.invoiceNumber}</Table.Td>
              <Table.Td>{inv.customerName}</Table.Td>
              <Table.Td>{inv.invoiceDate}</Table.Td>
              <Table.Td>{inv.dueDate}</Table.Td>
              <Table.Td style={{ textAlign: 'right' }}>{Number(inv.total).toLocaleString('ja-JP')}</Table.Td>
              <Table.Td style={{ textAlign: 'right' }}>{Number(inv.paidAmount).toLocaleString('ja-JP')}</Table.Td>
              <Table.Td><Badge color={STATUS_COLORS[inv.status] ?? 'gray'} size="sm">{STATUS_LABELS[inv.status] ?? inv.status}</Badge></Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {totalPages > 1 && <Group justify="center"><Pagination value={page} onChange={setPage} total={totalPages} /></Group>}
    </Stack>
  );
}
