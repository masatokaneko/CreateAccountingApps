import { Button, Group, NumberInput, Select, Stack, Text, Textarea, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineQuote, PipelineOrder } from '../../types/api';

type FormValues = {
  quote_id: string;
  order_number: string;
  order_date: string;
  document_url: string;
  document_source: string;
  amount: number | '';
  payment_terms: string;
  notes: string;
};

export function SalesOrderCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedQuoteId = searchParams.get('quote_id') || '';
  const today = new Date().toISOString().slice(0, 10);

  const { data: quotesData } = useQuery({
    queryKey: ['pipeline-quotes-accepted'],
    queryFn: () => api.getPaginated<PipelineQuote>('/pipeline/quotes', { per_page: 100, status: 'accepted' }),
  });

  const quoteOptions = (quotesData?.data ?? []).map((q) => ({
    value: q.quoteId,
    label: `${q.title} (Rev.${q.revision})`,
  }));

  const form = useForm<FormValues>({
    initialValues: {
      quote_id: preselectedQuoteId,
      order_number: '',
      order_date: today,
      document_url: '',
      document_source: 'google_drive',
      amount: '',
      payment_terms: '',
      notes: '',
    },
    validate: {
      quote_id: (v) => (v.trim().length === 0 ? '承認済見積を選択してください' : null),
      order_number: (v) => (v.trim().length === 0 ? '受注番号は必須です' : null),
      document_url: (v) => {
        if (v.trim().length === 0) return 'ドキュメントURLは必須です';
        try { new URL(v); return null; } catch { return '有効なURLを入力してください'; }
      },
      document_source: (v) => (v.trim().length === 0 ? 'ソースは必須です' : null),
    },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      api.post<PipelineOrder>('/pipeline/orders/from-quote', {
        quote_id: values.quote_id,
        order_number: values.order_number,
        order_date: values.order_date,
        document_url: values.document_url,
        document_source: values.document_source,
        amount: values.amount !== '' ? String(values.amount) : undefined,
        payment_terms: values.payment_terms || undefined,
        notes: values.notes || undefined,
      }),
    onSuccess: (data) => {
      notifications.show({ title: '成功', message: '受注を作成しました', color: 'green' });
      navigate(`/sales-orders/${data.orderId}`);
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
        <Title order={2}>見積から受注作成</Title>
        <Button variant="subtle" onClick={() => navigate('/sales-orders')}>キャンセル</Button>
      </Group>
      <Text size="sm" c="dimmed">承認済の見積書を選択して受注を作成します。ドキュメントはGoogle DriveまたはBoxにアップロードしてURLを入力してください。</Text>

      <form onSubmit={form.onSubmit((values) => mutation.mutate(values))}>
        <Stack gap="md">
          <Select
            label="承認済見積"
            placeholder="見積を選択..."
            required
            searchable
            data={quoteOptions}
            {...form.getInputProps('quote_id')}
          />
          <Group grow>
            <TextInput label="受注番号" placeholder="例: ORD-2026-001" required {...form.getInputProps('order_number')} />
            <TextInput label="受注日" type="date" required {...form.getInputProps('order_date')} />
          </Group>
          <TextInput label="ドキュメントURL" placeholder="https://drive.google.com/..." required {...form.getInputProps('document_url')} />
          <Select
            label="ドキュメントソース"
            required
            data={[
              { value: 'google_drive', label: 'Google Drive' },
              { value: 'box', label: 'Box' },
              { value: 'local', label: 'ローカル' },
            ]}
            {...form.getInputProps('document_source')}
          />
          <Group grow>
            <NumberInput label="参考金額" min={0} thousandSeparator="," {...form.getInputProps('amount')} />
            <TextInput label="支払条件" placeholder="例: Net 30" {...form.getInputProps('payment_terms')} />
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
