import {
  Anchor, Badge, Button, Card, Divider, Group, NumberInput, Stack, Text, Textarea, TextInput, Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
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

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: invoice, isLoading } = useQuery({
    queryKey: ['pipeline-invoice', id],
    queryFn: () => api.get<PipelineInvoice>(`/pipeline/invoices/${id}`),
    enabled: !!id,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['pipeline-invoice', id] });
    qc.invalidateQueries({ queryKey: ['pipeline-invoices'] });
  };

  const editForm = useForm({
    initialValues: {
      title: '',
      freee_url: '',
      freee_invoice_id: '',
      amount: '' as number | '',
      invoice_date: '',
      due_date: '',
      notes: '',
    },
  });

  useQuery({
    queryKey: ['pipeline-invoice-form-sync', id, invoice?.updatedAt],
    queryFn: () => {
      if (invoice) {
        editForm.setValues({
          title: invoice.title,
          freee_url: invoice.freeeUrl,
          freee_invoice_id: invoice.freeeInvoiceId || '',
          amount: invoice.amount ? Number(invoice.amount) : '',
          invoice_date: invoice.invoiceDate || '',
          due_date: invoice.dueDate || '',
          notes: invoice.notes || '',
        });
      }
      return null;
    },
    enabled: !!invoice,
  });

  const updateMut = useMutation({
    mutationFn: (values: typeof editForm.values) =>
      api.put<PipelineInvoice>(`/pipeline/invoices/${id}`, {
        title: values.title,
        freee_url: values.freee_url,
        freee_invoice_id: values.freee_invoice_id || undefined,
        amount: values.amount !== '' ? String(values.amount) : undefined,
        invoice_date: values.invoice_date || undefined,
        due_date: values.due_date || undefined,
        notes: values.notes || undefined,
      }),
    onSuccess: () => {
      invalidate();
      notifications.show({ title: '成功', message: '請求書を更新しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '更新に失敗しました', color: 'red' });
    },
  });

  const sendMut = useMutation({
    mutationFn: () => api.post(`/pipeline/invoices/${id}/send`),
    onSuccess: () => { invalidate(); notifications.show({ title: '成功', message: '請求書を発行しました', color: 'green' }); },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '発行に失敗しました', color: 'red' }); },
  });

  const payMut = useMutation({
    mutationFn: () => api.post(`/pipeline/invoices/${id}/pay`),
    onSuccess: () => { invalidate(); notifications.show({ title: '成功', message: '入金を記録しました', color: 'green' }); },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '入金記録に失敗しました', color: 'red' }); },
  });

  const voidMut = useMutation({
    mutationFn: () => api.post(`/pipeline/invoices/${id}/void`),
    onSuccess: () => { invalidate(); notifications.show({ title: '成功', message: '請求書を無効にしました', color: 'green' }); },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '無効化に失敗しました', color: 'red' }); },
  });

  const deleteMut = useMutation({
    mutationFn: () => api.del(`/pipeline/invoices/${id}`),
    onSuccess: () => {
      notifications.show({ title: '成功', message: '請求書を削除しました', color: 'green' });
      navigate('/invoices');
    },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '削除に失敗しました', color: 'red' }); },
  });

  if (isLoading) return <Text>読み込み中...</Text>;
  if (!invoice) return <Text>請求書が見つかりません</Text>;

  const isDraft = invoice.status === 'draft';

  return (
    <Stack>
      <Group justify="space-between">
        <Group>
          <Title order={2}>{invoice.title}</Title>
          <Badge color={STATUS_COLORS[invoice.status] ?? 'gray'} size="lg">
            {STATUS_LABELS[invoice.status] ?? invoice.status}
          </Badge>
        </Group>
        <Group>
          {isDraft && (
            <>
              <Button variant="light" color="blue" onClick={() => sendMut.mutate()} loading={sendMut.isPending}>発行</Button>
              <Button variant="light" color="red" onClick={() => deleteMut.mutate()} loading={deleteMut.isPending}>削除</Button>
            </>
          )}
          {invoice.status === 'sent' && (
            <>
              <Button variant="light" color="green" onClick={() => payMut.mutate()} loading={payMut.isPending}>入金記録</Button>
              <Button variant="light" color="red" onClick={() => voidMut.mutate()} loading={voidMut.isPending}>無効化</Button>
            </>
          )}
          <Button variant="subtle" onClick={() => navigate('/invoices')}>戻る</Button>
        </Group>
      </Group>

      <Card shadow="xs" padding="md" withBorder>
        <Stack gap="sm">
          <Group gap="xl" wrap="wrap">
            <div>
              <Text size="xs" c="dimmed">freee URL</Text>
              <Anchor href={invoice.freeeUrl} target="_blank" size="sm" fw={500}>
                freeeで請求書を開く
              </Anchor>
            </div>
            {invoice.freeeInvoiceId && (
              <div>
                <Text size="xs" c="dimmed">freee 請求書ID</Text>
                <Text fw={500}>{invoice.freeeInvoiceId}</Text>
              </div>
            )}
            <div>
              <Text size="xs" c="dimmed">金額</Text>
              <Text fw={500}>{invoice.amount ? `¥${Number(invoice.amount).toLocaleString('ja-JP')}` : '-'}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">請求日</Text>
              <Text fw={500}>{invoice.invoiceDate || '-'}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">支払期限</Text>
              <Text fw={500}>{invoice.dueDate || '-'}</Text>
            </div>
          </Group>
          {invoice.notes && (
            <>
              <Divider />
              <div>
                <Text size="xs" c="dimmed">備考</Text>
                <Text style={{ whiteSpace: 'pre-wrap' }}>{invoice.notes}</Text>
              </div>
            </>
          )}
        </Stack>
      </Card>

      {isDraft && (
        <>
          <Title order={3}>編集</Title>
          <Card shadow="xs" padding="md" withBorder>
            <form onSubmit={editForm.onSubmit((values) => updateMut.mutate(values))}>
              <Stack gap="md">
                <TextInput label="タイトル" required {...editForm.getInputProps('title')} />
                <TextInput label="freee URL" required {...editForm.getInputProps('freee_url')} />
                <TextInput label="freee 請求書ID" {...editForm.getInputProps('freee_invoice_id')} />
                <Group grow>
                  <NumberInput label="金額" min={0} thousandSeparator="," {...editForm.getInputProps('amount')} />
                  <TextInput label="請求日" type="date" {...editForm.getInputProps('invoice_date')} />
                  <TextInput label="支払期限" type="date" {...editForm.getInputProps('due_date')} />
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
