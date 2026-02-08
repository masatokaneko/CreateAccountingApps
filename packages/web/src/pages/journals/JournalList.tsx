import { ActionIcon, Badge, Button, Group, Pagination, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { Journal } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  confirmed: 'green',
  reversed: 'red',
  deleted: 'gray',
};

export function JournalListPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['journals', { page, status, search }],
    queryFn: () =>
      api.getPaginated<Journal>('/journals', {
        page,
        per_page: perPage,
        ...(status ? { status } : {}),
        ...(search ? { search } : {}),
      }),
  });

  const totalPages = data ? Math.ceil(data.meta.total / perPage) : 0;

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>仕訳帳</Title>
        <Button onClick={() => navigate('/journals/new')}>新規仕訳</Button>
      </Group>

      <Group>
        <TextInput
          placeholder="検索..."
          value={search}
          onChange={(e) => { setSearch(e.currentTarget.value); setPage(1); }}
          w={250}
        />
        <Select
          placeholder="ステータス"
          clearable
          data={[
            { value: 'draft', label: '下書き' },
            { value: 'confirmed', label: '確定' },
            { value: 'reversed', label: '取消済' },
          ]}
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          w={150}
        />
      </Group>

      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>日付</Table.Th>
            <Table.Th>摘要</Table.Th>
            <Table.Th>ステータス</Table.Th>
            <Table.Th>会計期間</Table.Th>
            <Table.Th>作成日</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && (
            <Table.Tr><Table.Td colSpan={6}>読み込み中...</Table.Td></Table.Tr>
          )}
          {data?.data.map((j) => (
            <Table.Tr key={j.journalId} style={{ cursor: 'pointer' }} onClick={() => navigate(`/journals/${j.journalId}`)}>
              <Table.Td>{j.journalDate}</Table.Td>
              <Table.Td>{j.description || '-'}</Table.Td>
              <Table.Td>
                <Badge color={STATUS_COLORS[j.status] ?? 'gray'} size="sm">{j.status}</Badge>
              </Table.Td>
              <Table.Td>{j.fiscalPeriod || '-'}</Table.Td>
              <Table.Td>{new Date(j.createdAt).toLocaleDateString('ja-JP')}</Table.Td>
              <Table.Td>
                <ActionIcon variant="subtle" size="sm" onClick={(e) => { e.stopPropagation(); navigate(`/journals/${j.journalId}`); }}>
                  →
                </ActionIcon>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {totalPages > 1 && (
        <Group justify="center">
          <Pagination value={page} onChange={setPage} total={totalPages} />
        </Group>
      )}
    </Stack>
  );
}
