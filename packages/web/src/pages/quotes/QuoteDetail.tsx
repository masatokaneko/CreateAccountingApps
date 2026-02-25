import {
  Anchor, Badge, Button, Card, Divider, Group, NumberInput, Stack, Text, Textarea, TextInput, Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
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

export function QuoteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: quote, isLoading } = useQuery({
    queryKey: ['pipeline-quote', id],
    queryFn: () => api.get<PipelineQuote>(`/pipeline/quotes/${id}`),
    enabled: !!id,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['pipeline-quote', id] });
    qc.invalidateQueries({ queryKey: ['pipeline-quotes'] });
  };

  // Edit form (only visible for draft status)
  const editForm = useForm({
    initialValues: {
      title: '',
      freee_url: '',
      freee_deal_id: '',
      amount: '' as number | '',
      valid_until: '',
      notes: '',
    },
  });

  // When quote data loads, populate the edit form
  const populateForm = (q: PipelineQuote) => {
    editForm.setValues({
      title: q.title,
      freee_url: q.freeeUrl,
      freee_deal_id: q.freeeDealId || '',
      amount: q.amount ? Number(q.amount) : '',
      valid_until: q.validUntil || '',
      notes: q.notes || '',
    });
  };

  // Populate form when quote loads
  useQuery({
    queryKey: ['pipeline-quote-form-sync', id, quote?.updatedAt],
    queryFn: () => { if (quote) populateForm(quote); return null; },
    enabled: !!quote,
  });

  const updateMut = useMutation({
    mutationFn: (values: typeof editForm.values) =>
      api.put<PipelineQuote>(`/pipeline/quotes/${id}`, {
        title: values.title,
        freee_url: values.freee_url,
        freee_deal_id: values.freee_deal_id || undefined,
        amount: values.amount !== '' ? String(values.amount) : undefined,
        valid_until: values.valid_until || undefined,
        notes: values.notes || undefined,
      }),
    onSuccess: () => {
      invalidate();
      notifications.show({ title: '成功', message: '見積書を更新しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '更新に失敗しました', color: 'red' });
    },
  });

  const sendMut = useMutation({
    mutationFn: () => api.post(`/pipeline/quotes/${id}/send`),
    onSuccess: () => {
      invalidate();
      notifications.show({ title: '成功', message: '見積書を送付しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '送付に失敗しました', color: 'red' });
    },
  });

  const acceptMut = useMutation({
    mutationFn: () => api.post(`/pipeline/quotes/${id}/accept`),
    onSuccess: () => {
      invalidate();
      notifications.show({ title: '成功', message: '見積書を承認しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '承認に失敗しました', color: 'red' });
    },
  });

  const rejectMut = useMutation({
    mutationFn: () => api.post(`/pipeline/quotes/${id}/reject`),
    onSuccess: () => {
      invalidate();
      notifications.show({ title: '成功', message: '見積書を却下しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '却下に失敗しました', color: 'red' });
    },
  });

  const reviseMut = useMutation({
    mutationFn: () => api.post<PipelineQuote>(`/pipeline/quotes/${id}/revise`),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['pipeline-quotes'] });
      notifications.show({ title: '成功', message: `リビジョン ${data.revision} を作成しました`, color: 'green' });
      navigate(`/quotes/${data.quoteId}`);
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '改訂に失敗しました', color: 'red' });
    },
  });

  const deleteMut = useMutation({
    mutationFn: () => api.del(`/pipeline/quotes/${id}`),
    onSuccess: () => {
      notifications.show({ title: '成功', message: '見積書を削除しました', color: 'green' });
      navigate('/quotes');
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '削除に失敗しました', color: 'red' });
    },
  });

  if (isLoading) return <Text>読み込み中...</Text>;
  if (!quote) return <Text>見積書が見つかりません</Text>;

  const isDraft = quote.status === 'draft';

  return (
    <Stack>
      {/* Header */}
      <Group justify="space-between">
        <Group>
          <Title order={2}>{quote.title}</Title>
          <Badge color={STATUS_COLORS[quote.status] ?? 'gray'} size="lg">
            {STATUS_LABELS[quote.status] ?? quote.status}
          </Badge>
          <Badge variant="outline" size="lg">Rev.{quote.revision}</Badge>
        </Group>
        <Group>
          {isDraft && (
            <>
              <Button variant="light" color="blue" onClick={() => sendMut.mutate()} loading={sendMut.isPending}>送付</Button>
              <Button variant="light" color="red" onClick={() => deleteMut.mutate()} loading={deleteMut.isPending}>削除</Button>
            </>
          )}
          {quote.status === 'sent' && (
            <>
              <Button variant="light" color="green" onClick={() => acceptMut.mutate()} loading={acceptMut.isPending}>承認</Button>
              <Button variant="light" color="red" onClick={() => rejectMut.mutate()} loading={rejectMut.isPending}>却下</Button>
            </>
          )}
          {(quote.status === 'sent' || quote.status === 'rejected') && (
            <Button variant="light" color="orange" onClick={() => reviseMut.mutate()} loading={reviseMut.isPending}>改訂</Button>
          )}
          <Button variant="subtle" onClick={() => navigate('/quotes')}>戻る</Button>
        </Group>
      </Group>

      {/* Info card (read-only view) */}
      <Card shadow="xs" padding="md" withBorder>
        <Stack gap="sm">
          <Group gap="xl" wrap="wrap">
            <div>
              <Text size="xs" c="dimmed">freee URL</Text>
              <Anchor href={quote.freeeUrl} target="_blank" size="sm" fw={500}>
                freeeで見積を開く
              </Anchor>
            </div>
            {quote.freeeDealId && (
              <div>
                <Text size="xs" c="dimmed">freee 取引ID</Text>
                <Text fw={500}>{quote.freeeDealId}</Text>
              </div>
            )}
            <div>
              <Text size="xs" c="dimmed">参考金額</Text>
              <Text fw={500}>{quote.amount ? `¥${Number(quote.amount).toLocaleString('ja-JP')}` : '-'}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">有効期限</Text>
              <Text fw={500}>{quote.validUntil || '-'}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">作成日</Text>
              <Text fw={500}>{new Date(quote.createdAt).toLocaleDateString('ja-JP')}</Text>
            </div>
          </Group>
          {quote.notes && (
            <>
              <Divider />
              <div>
                <Text size="xs" c="dimmed">備考</Text>
                <Text style={{ whiteSpace: 'pre-wrap' }}>{quote.notes}</Text>
              </div>
            </>
          )}
        </Stack>
      </Card>

      {/* Edit form (draft only) */}
      {isDraft && (
        <>
          <Title order={3}>編集</Title>
          <Card shadow="xs" padding="md" withBorder>
            <form onSubmit={editForm.onSubmit((values) => updateMut.mutate(values))}>
              <Stack gap="md">
                <TextInput label="タイトル" required {...editForm.getInputProps('title')} />
                <TextInput label="freee URL" required {...editForm.getInputProps('freee_url')} />
                <TextInput label="freee 取引ID" {...editForm.getInputProps('freee_deal_id')} />
                <Group grow>
                  <NumberInput label="参考金額" min={0} thousandSeparator="," {...editForm.getInputProps('amount')} />
                  <TextInput label="有効期限" type="date" {...editForm.getInputProps('valid_until')} />
                </Group>
                <Textarea label="備考" autosize minRows={2} {...editForm.getInputProps('notes')} />
                <Group justify="flex-end">
                  <Button type="submit" loading={updateMut.isPending}>保存</Button>
                </Group>
              </Stack>
            </form>
          </Card>
        </>
      )}
    </Stack>
  );
}
