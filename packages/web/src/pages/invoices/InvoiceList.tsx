import { Anchor, Badge, Button, Group, Pagination, Select, Stack, Table, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineInvoice } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  sent: 'blue',
  paid: 'green',
  voided: 'gray',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  sent: '発行済',
  paid: '入金済',
  voided: '無効',
};

export function InvoiceListPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['pipeline-invoices', { page, status }],
    queryFn: () =>
      api.getPaginated<PipelineInvoice>('/pipeline/invoices', {
        page,
        per_page: perPage,
        ...(status ? { status } : {}),
      }),
  });

  const totalPages = data ? Math.ceil(data.meta.total / perPage) : 0;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>請求書一覧</Title>
        <Button onClick={() => navigate('/invoices/new')}>新規作成</Button>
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
            <Table.Th>freee URL</Table.Th>
            <Table.Th>請求日</Table.Th>
            <Table.Th>支払期限</Table.Th>
            <Table.Th>金額</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={6}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={6}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((inv) => (
            <Table.Tr key={inv.pipelineInvoiceId} onClick={() => navigate(`/invoices/${inv.pipelineInvoiceId}`)} style={{ cursor: 'pointer' }}>
              <Table.Td>{inv.title}</Table.Td>
              <Table.Td>
                <Anchor href={inv.freeeUrl} target="_blank" onClick={(e) => e.stopPropagation()} size="sm">
                  freeeで開く
                </Anchor>
              </Table.Td>
              <Table.Td>{inv.invoiceDate || '-'}</Table.Td>
              <Table.Td>{inv.dueDate || '-'}</Table.Td>
              <Table.Td style={{ textAlign: 'right' }}>
                {inv.amount ? Number(inv.amount).toLocaleString('ja-JP') : '-'}
              </Table.Td>
              <Table.Td>
                <Badge color={STATUS_COLORS[inv.status] ?? 'gray'} size="sm">
                  {STATUS_LABELS[inv.status] ?? inv.status}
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
