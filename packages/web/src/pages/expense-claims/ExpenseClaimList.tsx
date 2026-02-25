import { Badge, Group, Pagination, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { ExpenseClaim } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  submitted: 'blue',
  approved: 'green',
  rejected: 'red',
  paid: 'teal',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  submitted: '申請中',
  approved: '承認済',
  rejected: '却下',
  paid: '精算済',
};

export function ExpenseClaimListPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['expense-claims', { page, status, search }],
    queryFn: () =>
      api.getPaginated<ExpenseClaim>('/expense-claims', {
        page,
        per_page: perPage,
        ...(status ? { status } : {}),
        ...(search ? { claimant_name: search } : {}),
      }),
  });

  const totalPages = data ? Math.ceil(data.meta.total / perPage) : 0;

  return (
    <Stack>
      <Title order={2}>経費精算一覧</Title>
      <Group>
        <TextInput placeholder="申請者名で検索..." value={search} onChange={(e) => { setSearch(e.currentTarget.value); setPage(1); }} w={250} />
        <Select placeholder="ステータス" clearable data={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))} value={status} onChange={(v) => { setStatus(v); setPage(1); }} w={150} />
      </Group>

      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>精算番号</Table.Th>
            <Table.Th>申請者</Table.Th>
            <Table.Th>申請日</Table.Th>
            <Table.Th>合計金額</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={5}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={5}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((ec) => (
            <Table.Tr key={ec.claimId}>
              <Table.Td>{ec.claimNumber}</Table.Td>
              <Table.Td>{ec.claimantName}</Table.Td>
              <Table.Td>{ec.claimDate}</Table.Td>
              <Table.Td style={{ textAlign: 'right' }}>{Number(ec.totalAmount).toLocaleString('ja-JP')}</Table.Td>
              <Table.Td><Badge color={STATUS_COLORS[ec.status] ?? 'gray'} size="sm">{STATUS_LABELS[ec.status] ?? ec.status}</Badge></Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {totalPages > 1 && <Group justify="center"><Pagination value={page} onChange={setPage} total={totalPages} /></Group>}
    </Stack>
  );
}
