import { Badge, Group, Pagination, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { Quote } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  sent: 'blue',
  accepted: 'green',
  rejected: 'red',
  expired: 'gray',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  sent: '送付済',
  accepted: '承認済',
  rejected: '却下',
  expired: '期限切れ',
};

export function QuoteListPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['quotes', { page, status, search }],
    queryFn: () =>
      api.getPaginated<Quote>('/quotes', {
        page,
        per_page: perPage,
        ...(status ? { status } : {}),
        ...(search ? { customer_name: search } : {}),
      }),
  });

  const totalPages = data ? Math.ceil(data.meta.total / perPage) : 0;

  return (
    <Stack>
      <Title order={2}>見積書一覧</Title>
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
            <Table.Th>見積番号</Table.Th>
            <Table.Th>顧客名</Table.Th>
            <Table.Th>見積日</Table.Th>
            <Table.Th>有効期限</Table.Th>
            <Table.Th>合計金額</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={6}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={6}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((q) => (
            <Table.Tr key={q.quoteId}>
              <Table.Td>{q.quoteNumber}</Table.Td>
              <Table.Td>{q.customerName}</Table.Td>
              <Table.Td>{q.quoteDate}</Table.Td>
              <Table.Td>{q.validUntil || '-'}</Table.Td>
              <Table.Td style={{ textAlign: 'right' }}>{Number(q.total).toLocaleString('ja-JP')}</Table.Td>
              <Table.Td><Badge color={STATUS_COLORS[q.status] ?? 'gray'} size="sm">{STATUS_LABELS[q.status] ?? q.status}</Badge></Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {totalPages > 1 && <Group justify="center"><Pagination value={page} onChange={setPage} total={totalPages} /></Group>}
    </Stack>
  );
}
