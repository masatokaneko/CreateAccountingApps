import { Button, Group, Select, Stack, Table, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { Account, TaxClass } from '../../types/api';

type LineInput = {
  account_code: string;
  amount: string;
  tax_code: string;
  description: string;
};

export function JournalCreatePage() {
  const navigate = useNavigate();

  const { data: accounts } = useQuery({
    queryKey: ['accounts', 'flat'],
    queryFn: () => api.get<Account[]>('/accounts', { flat: true, is_active: true }),
  });

  const { data: taxClasses } = useQuery({
    queryKey: ['taxClasses'],
    queryFn: () => api.get<TaxClass[]>('/tax-classes'),
  });

  const accountOptions = (accounts ?? []).map((a) => ({
    value: a.accountCode,
    label: `${a.accountCode} ${a.accountName}`,
  }));

  const taxOptions = (taxClasses ?? []).map((t) => ({
    value: t.taxCode,
    label: `${t.taxCode} ${t.taxName}`,
  }));

  const form = useForm({
    initialValues: {
      journal_date: new Date().toISOString().slice(0, 10),
      description: '',
      lines: [
        { account_code: '', amount: '0', tax_code: '', description: '' },
        { account_code: '', amount: '0', tax_code: '', description: '' },
      ] as LineInput[],
    },
  });

  const mutation = useMutation({
    mutationFn: (values: typeof form.values) =>
      api.post('/journals', {
        journal_date: values.journal_date,
        description: values.description || undefined,
        lines: values.lines.map((l) => ({
          account_code: l.account_code,
          amount: l.amount,
          tax_code: l.tax_code || null,
          description: l.description || undefined,
        })),
      }),
    onSuccess: () => {
      notifications.show({ title: '成功', message: '仕訳を作成しました', color: 'green' });
      navigate('/journals');
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '作成失敗', color: 'red' });
    },
  });

  const addLine = () => {
    form.insertListItem('lines', { account_code: '', amount: '0', tax_code: '', description: '' });
  };

  const removeLine = (index: number) => {
    if (form.values.lines.length > 2) {
      form.removeListItem('lines', index);
    }
  };

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>新規仕訳</Title>
        <Button variant="subtle" onClick={() => navigate('/journals')}>キャンセル</Button>
      </Group>

      <form onSubmit={form.onSubmit((values) => mutation.mutate(values))}>
        <Stack>
          <Group>
            <TextInput label="日付" type="date" {...form.getInputProps('journal_date')} w={200} />
            <TextInput label="摘要" {...form.getInputProps('description')} style={{ flex: 1 }} />
          </Group>

          <Table withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>勘定科目</Table.Th>
                <Table.Th>金額 (+ 借方 / - 貸方)</Table.Th>
                <Table.Th>税区分</Table.Th>
                <Table.Th>摘要</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {form.values.lines.map((_, index) => (
                <Table.Tr key={index}>
                  <Table.Td>
                    <Select
                      data={accountOptions}
                      searchable
                      {...form.getInputProps(`lines.${index}.account_code`)}
                      w={250}
                    />
                  </Table.Td>
                  <Table.Td>
                    <TextInput {...form.getInputProps(`lines.${index}.amount`)} w={150} ta="right" />
                  </Table.Td>
                  <Table.Td>
                    <Select data={taxOptions} clearable searchable {...form.getInputProps(`lines.${index}.tax_code`)} w={200} />
                  </Table.Td>
                  <Table.Td>
                    <TextInput {...form.getInputProps(`lines.${index}.description`)} w={200} />
                  </Table.Td>
                  <Table.Td>
                    <Button variant="subtle" color="red" size="xs" onClick={() => removeLine(index)}>
                      ×
                    </Button>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>

          <Group>
            <Button variant="light" onClick={addLine}>行を追加</Button>
          </Group>

          <Group justify="flex-end">
            <Button type="submit" loading={mutation.isPending}>作成</Button>
          </Group>
        </Stack>
      </form>
    </Stack>
  );
}
