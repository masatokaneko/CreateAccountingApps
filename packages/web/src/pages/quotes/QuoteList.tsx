import { Anchor, Badge, Button, Group, Pagination, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineQuote } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  sent: 'blue',
  accepted: 'green',
  rejected: 'red',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  sent: '送付済',
  accepted: '承認済',
  rejected: '却下',
};

export function QuoteListPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['pipeline-quotes', { page, status }],
    queryFn: () =>
      api.getPaginated<PipelineQuote>('/pipeline/quotes', {
        page,
        per_page: perPage,
        ...(status ? { status } : {}),
      }),
  });

  const totalPages = data ? Math.ceil(data.meta.total / perPage) : 0;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>見積書一覧</Title>
        <Button onClick={() => navigate('/quotes/new')}>新規作成</Button>
      </Group>
      <Group>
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
            <Table.Th>タイトル</Table.Th>
            <Table.Th>リビジョン</Table.Th>
            <Table.Th>freee URL</Table.Th>
            <Table.Th>参考金額</Table.Th>
            <Table.Th>有効期限</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={6}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={6}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((q) => (
            <Table.Tr key={q.quoteId} onClick={() => navigate(`/quotes/${q.quoteId}`)} style={{ cursor: 'pointer' }}>
              <Table.Td>{q.title}</Table.Td>
              <Table.Td>Rev.{q.revision}</Table.Td>
              <Table.Td>
                {q.freeeUrl ? (
                  <Anchor href={q.freeeUrl} target="_blank" onClick={(e) => e.stopPropagation()} size="sm">
                    freeeで開く
                  </Anchor>
                ) : '-'}
              </Table.Td>
              <Table.Td style={{ textAlign: 'right' }}>
                {q.amount ? Number(q.amount).toLocaleString('ja-JP') : '-'}
              </Table.Td>
              <Table.Td>{q.validUntil || '-'}</Table.Td>
              <Table.Td>
                <Badge color={STATUS_COLORS[q.status] ?? 'gray'} size="sm">
                  {STATUS_LABELS[q.status] ?? q.status}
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
