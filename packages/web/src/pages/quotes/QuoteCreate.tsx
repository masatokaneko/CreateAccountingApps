import { Button, Group, NumberInput, Select, Stack, Textarea, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineDeal, PipelineQuote } from '../../types/api';

type FormValues = {
  deal_id: string;
  title: string;
  freee_url: string;
  freee_deal_id: string;
  amount: number | '';
  valid_until: string;
  notes: string;
};

export function QuoteCreatePage() {
  const navigate = useNavigate();

  const { data: dealsData } = useQuery({
    queryKey: ['pipeline-deals-select'],
    queryFn: () => api.getPaginated<PipelineDeal>('/pipeline/deals', { per_page: 100 }),
  });

  const dealOptions = (dealsData?.data ?? []).map((d) => ({
    value: d.dealId,
    label: `${d.dealNumber} - ${d.title}`,
  }));

  const form = useForm<FormValues>({
    initialValues: {
      deal_id: '',
      title: '',
      freee_url: '',
      freee_deal_id: '',
      amount: '',
      valid_until: '',
      notes: '',
    },
    validate: {
      deal_id: (v) => (v.trim().length === 0 ? '案件を選択してください' : null),
      title: (v) => (v.trim().length === 0 ? 'タイトルは必須です' : null),
      freee_url: (v) => {
        if (v.trim().length === 0) return 'freee URLは必須です';
        try { new URL(v); return null; } catch { return '有効なURLを入力してください'; }
      },
    },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      api.post<PipelineQuote>('/pipeline/quotes', {
        deal_id: values.deal_id,
        title: values.title,
        freee_url: values.freee_url,
        freee_deal_id: values.freee_deal_id || undefined,
        amount: values.amount !== '' ? String(values.amount) : undefined,
        valid_until: values.valid_until || undefined,
        notes: values.notes || undefined,
      }),
    onSuccess: (data) => {
      notifications.show({ title: '成功', message: '見積書を作成しました', color: 'green' });
      navigate(`/quotes/${data.quoteId}`);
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
        <Title order={2}>新規見積書</Title>
        <Button variant="subtle" onClick={() => navigate('/quotes')}>キャンセル</Button>
      </Group>

      <form onSubmit={form.onSubmit((values) => mutation.mutate(values))}>
        <Stack gap="md">
          <Select
            label="案件"
            placeholder="案件を選択..."
            required
            searchable
            data={dealOptions}
            {...form.getInputProps('deal_id')}
          />
          <TextInput
            label="タイトル"
            placeholder="例: 2026年度ライセンス見積"
            required
            {...form.getInputProps('title')}
          />
          <TextInput
            label="freee URL"
            placeholder="https://secure.freee.co.jp/..."
            required
            {...form.getInputProps('freee_url')}
          />
          <TextInput
            label="freee 取引ID"
            placeholder="オプション"
            {...form.getInputProps('freee_deal_id')}
          />
          <Group grow>
            <NumberInput
              label="参考金額"
              placeholder="0"
              min={0}
              thousandSeparator=","
              {...form.getInputProps('amount')}
            />
            <TextInput
              label="有効期限"
              type="date"
              {...form.getInputProps('valid_until')}
            />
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
