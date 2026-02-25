import { Anchor, Badge, Button, Group, Pagination, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineAgreement } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  sent: 'blue',
  signed: 'green',
  terminated: 'red',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  sent: '送付済',
  signed: '締結済',
  terminated: '解約',
};

export function AgreementListPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['pipeline-agreements', { page, status, search }],
    queryFn: () =>
      api.getPaginated<PipelineAgreement>('/pipeline/agreements', {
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
        <Title order={2}>契約一覧</Title>
        <Button onClick={() => navigate('/agreements/new')}>新規作成</Button>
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
            <Table.Th>契約番号</Table.Th>
            <Table.Th>タイトル</Table.Th>
            <Table.Th>顧客名</Table.Th>
            <Table.Th>バージョン</Table.Th>
            <Table.Th>ドキュメント</Table.Th>
            <Table.Th>発効日</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={7}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={7}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((a) => (
            <Table.Tr key={a.agreementId} onClick={() => navigate(`/agreements/${a.agreementId}`)} style={{ cursor: 'pointer' }}>
              <Table.Td>{a.agreementNumber}</Table.Td>
              <Table.Td>{a.title}</Table.Td>
              <Table.Td>{a.customerName}</Table.Td>
              <Table.Td>{a.version}</Table.Td>
              <Table.Td>
                <Anchor href={a.documentUrl} target="_blank" onClick={(e) => e.stopPropagation()} size="sm">
                  {a.documentSource === 'google_drive' ? 'Google Drive' : a.documentSource === 'box' ? 'Box' : a.documentSource}
                </Anchor>
              </Table.Td>
              <Table.Td>{a.effectiveDate}</Table.Td>
              <Table.Td>
                <Badge color={STATUS_COLORS[a.status] ?? 'gray'} size="sm">
                  {STATUS_LABELS[a.status] ?? a.status}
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
