import { Button, Group, NumberInput, Stack, Textarea, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineDeal } from '../../types/api';

type FormValues = {
  deal_number: string;
  title: string;
  customer_name: string;
  customer_contact: string;
  customer_email: string;
  expected_amount: number | '';
  expected_close_date: string;
  assigned_to: string;
  notes: string;
};

export function DealCreatePage() {
  const navigate = useNavigate();

  const form = useForm<FormValues>({
    initialValues: {
      deal_number: '',
      title: '',
      customer_name: '',
      customer_contact: '',
      customer_email: '',
      expected_amount: '',
      expected_close_date: '',
      assigned_to: '',
      notes: '',
    },
    validate: {
      deal_number: (v) => (v.trim().length === 0 ? '案件番号は必須です' : null),
      title: (v) => (v.trim().length === 0 ? 'タイトルは必須です' : null),
      customer_name: (v) => (v.trim().length === 0 ? '顧客名は必須です' : null),
    },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      api.post<PipelineDeal>('/pipeline/deals', {
        deal_number: values.deal_number,
        title: values.title,
        customer_name: values.customer_name,
        customer_contact: values.customer_contact || undefined,
        customer_email: values.customer_email || undefined,
        expected_amount: values.expected_amount !== '' ? String(values.expected_amount) : undefined,
        expected_close_date: values.expected_close_date || undefined,
        assigned_to: values.assigned_to || undefined,
        notes: values.notes || undefined,
      }),
    onSuccess: (data) => {
      notifications.show({ title: '成功', message: '案件を作成しました', color: 'green' });
      navigate(`/deals/${data.dealId}`);
    },
    onError: (err) => {
      notifications.show({
        title: 'エラー',
        message: err instanceof Error ? err.message : '作成に失敗しました',
        color: 'red',
      });
    },
  });

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>新規案件</Title>
        <Button variant="subtle" onClick={() => navigate('/deals')}>キャンセル</Button>
      </Group>

      <form onSubmit={form.onSubmit((values) => mutation.mutate(values))}>
        <Stack gap="md">
          <Group grow>
            <TextInput label="案件番号" placeholder="例: DEAL-2026-001" required {...form.getInputProps('deal_number')} />
            <TextInput label="タイトル" placeholder="例: 新規ライセンス導入" required {...form.getInputProps('title')} />
          </Group>
          <Group grow>
            <TextInput label="顧客名" placeholder="例: 株式会社サンプル" required {...form.getInputProps('customer_name')} />
            <TextInput label="担当者" placeholder="例: 田中太郎" {...form.getInputProps('customer_contact')} />
          </Group>
          <Group grow>
            <TextInput label="顧客メール" type="email" {...form.getInputProps('customer_email')} />
            <TextInput label="営業担当" {...form.getInputProps('assigned_to')} />
          </Group>
          <Group grow>
            <NumberInput label="見込金額" min={0} thousandSeparator="," {...form.getInputProps('expected_amount')} />
            <TextInput label="クローズ予定日" type="date" {...form.getInputProps('expected_close_date')} />
          </Group>
          <Textarea label="備考" autosize minRows={2} {...form.getInputProps('notes')} />
          <Group justify="flex-end">
            <Button type="submit" loading={mutation.isPending}>作成</Button>
          </Group>
        </Stack>
      </form>
    </Stack>
  );
}
