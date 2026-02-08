import { Badge, Button, Card, Group, Modal, Stack, Switch, Table, TextInput, Title, Select } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../lib/api';
import type { Account } from '../../types/api';

export function AccountListPage() {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState('');

  const { data: accounts, isLoading } = useQuery({
    queryKey: ['accounts', 'flat', search],
    queryFn: () => api.get<Account[]>('/accounts', { flat: true, ...(search ? { search } : {}) }),
  });

  const form = useForm({
    initialValues: {
      account_code: '',
      account_name: '',
      account_type: 'asset',
    },
  });

  const createMut = useMutation({
    mutationFn: (values: typeof form.values) => api.post('/accounts', values),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts'] });
      notifications.show({ title: '成功', message: '勘定科目を作成しました', color: 'green' });
      setShowCreate(false);
      form.reset();
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '作成失敗', color: 'red' });
    },
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      active ? api.post(`/accounts/${id}/activate`) : api.post(`/accounts/${id}/deactivate`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['accounts'] }),
  });

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>勘定科目</Title>
        <Button onClick={() => setShowCreate(true)}>新規作成</Button>
      </Group>

      <TextInput
        placeholder="検索..."
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
        w={300}
      />

      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>コード</Table.Th>
            <Table.Th>名称</Table.Th>
            <Table.Th>種別</Table.Th>
            <Table.Th>有効</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={4}>読み込み中...</Table.Td></Table.Tr>}
          {accounts?.map((a) => (
            <Table.Tr key={a.accountId}>
              <Table.Td>{a.accountCode}</Table.Td>
              <Table.Td>{a.accountName}</Table.Td>
              <Table.Td><Badge size="sm" variant="light">{a.accountType}</Badge></Table.Td>
              <Table.Td>
                <Switch
                  checked={a.isActive}
                  onChange={() => toggleMut.mutate({ id: a.accountId, active: !a.isActive })}
                  size="sm"
                />
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      <Modal opened={showCreate} onClose={() => setShowCreate(false)} title="勘定科目の新規作成">
        <form onSubmit={form.onSubmit((v) => createMut.mutate(v))}>
          <Stack>
            <TextInput label="勘定科目コード" required {...form.getInputProps('account_code')} />
            <TextInput label="勘定科目名" required {...form.getInputProps('account_name')} />
            <Select
              label="種別"
              data={[
                { value: 'asset', label: '資産' },
                { value: 'liability', label: '負債' },
                { value: 'equity', label: '純資産' },
                { value: 'revenue', label: '収益' },
                { value: 'expense', label: '費用' },
              ]}
              {...form.getInputProps('account_type')}
            />
            <Button type="submit" loading={createMut.isPending}>作成</Button>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
