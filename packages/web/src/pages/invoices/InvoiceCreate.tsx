import { Button, Group, NumberInput, Select, Stack, Text, Textarea, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineOrder, PipelineInvoice } from '../../types/api';

type FormValues = {
  order_id: string;
  title: string;
  freee_url: string;
  freee_invoice_id: string;
  amount: number | '';
  invoice_date: string;
  due_date: string;
  notes: string;
};

export function InvoiceCreatePage() {
  const navigate = useNavigate();
  const today = new Date().toISOString().slice(0, 10);

  const { data: ordersData } = useQuery({
    queryKey: ['pipeline-orders-for-invoice'],
    queryFn: () => api.getPaginated<PipelineOrder>('/pipeline/orders', { per_page: 100 }),
  });

  const orderOptions = (ordersData?.data ?? [])
    .filter((o) => !['cancelled'].includes(o.status))
    .map((o) => ({
      value: o.orderId,
      label: `${o.orderNumber} - ${o.customerName}`,
    }));

  const form = useForm<FormValues>({
    initialValues: {
      order_id: '',
      title: '',
      freee_url: '',
      freee_invoice_id: '',
      amount: '',
      invoice_date: today,
      due_date: '',
      notes: '',
    },
    validate: {
      order_id: (v) => (v.trim().length === 0 ? '受注を選択してください' : null),
      title: (v) => (v.trim().length === 0 ? 'タイトルは必須です' : null),
      freee_url: (v) => {
        if (v.trim().length === 0) return 'freee URLは必須です';
        try { new URL(v); return null; } catch { return '有効なURLを入力してください'; }
      },
    },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      api.post<PipelineInvoice>('/pipeline/invoices', {
        order_id: values.order_id,
        title: values.title,
        freee_url: values.freee_url,
        freee_invoice_id: values.freee_invoice_id || undefined,
        amount: values.amount !== '' ? String(values.amount) : undefined,
        invoice_date: values.invoice_date || undefined,
        due_date: values.due_date || undefined,
        notes: values.notes || undefined,
      }),
    onSuccess: (data) => {
      notifications.show({ title: '成功', message: '請求書を作成しました', color: 'green' });
      navigate(`/invoices/${data.pipelineInvoiceId}`);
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
        <Title order={2}>新規請求書</Title>
        <Button variant="subtle" onClick={() => navigate('/invoices')}>キャンセル</Button>
      </Group>
      <Text size="sm" c="dimmed">freeeで請求書を作成後、URLを入力してリンクします。</Text>

      <form onSubmit={form.onSubmit((values) => mutation.mutate(values))}>
        <Stack gap="md">
          <Select
            label="受注"
            placeholder="受注を選択..."
            required
            searchable
            data={orderOptions}
            {...form.getInputProps('order_id')}
          />
          <TextInput label="タイトル" placeholder="例: 2026年3月分請求書" required {...form.getInputProps('title')} />
          <TextInput label="freee URL" placeholder="https://secure.freee.co.jp/..." required {...form.getInputProps('freee_url')} />
          <TextInput label="freee 請求書ID" placeholder="オプション" {...form.getInputProps('freee_invoice_id')} />
          <Group grow>
            <NumberInput label="金額" min={0} thousandSeparator="," {...form.getInputProps('amount')} />
            <TextInput label="請求日" type="date" {...form.getInputProps('invoice_date')} />
            <TextInput label="支払期限" type="date" {...form.getInputProps('due_date')} />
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
