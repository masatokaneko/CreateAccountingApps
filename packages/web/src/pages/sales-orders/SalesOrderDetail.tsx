import {
  Anchor, Badge, Button, Card, Divider, Group, NumberInput, Stack, Text, Textarea, TextInput, Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineOrder } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  confirmed: 'blue',
  fulfilled: 'cyan',
  completed: 'green',
  cancelled: 'red',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  confirmed: '確認済',
  fulfilled: '納品済',
  completed: '完了',
  cancelled: 'キャンセル',
};

export function SalesOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: order, isLoading } = useQuery({
    queryKey: ['pipeline-order', id],
    queryFn: () => api.get<PipelineOrder>(`/pipeline/orders/${id}`),
    enabled: !!id,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['pipeline-order', id] });
    qc.invalidateQueries({ queryKey: ['pipeline-orders'] });
  };

  const editForm = useForm({
    initialValues: {
      document_url: '',
      document_source: '',
      amount: '' as number | '',
      payment_terms: '',
      notes: '',
    },
  });

  useQuery({
    queryKey: ['pipeline-order-form-sync', id, order?.updatedAt],
    queryFn: () => {
      if (order) {
        editForm.setValues({
          document_url: order.documentUrl,
          document_source: order.documentSource,
          amount: order.amount ? Number(order.amount) : '',
          payment_terms: order.paymentTerms || '',
          notes: order.notes || '',
        });
      }
      return null;
    },
    enabled: !!order,
  });

  const updateMut = useMutation({
    mutationFn: (values: typeof editForm.values) =>
      api.put<PipelineOrder>(`/pipeline/orders/${id}`, {
        document_url: values.document_url,
        document_source: values.document_source,
        amount: values.amount !== '' ? String(values.amount) : undefined,
        payment_terms: values.payment_terms || undefined,
        notes: values.notes || undefined,
      }),
    onSuccess: () => {
      invalidate();
      notifications.show({ title: '成功', message: '受注を更新しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '更新に失敗しました', color: 'red' });
    },
  });

  const confirmMut = useMutation({
    mutationFn: () => api.post(`/pipeline/orders/${id}/confirm`, {}),
    onSuccess: () => { invalidate(); notifications.show({ title: '成功', message: '受注を確認しました', color: 'green' }); },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '確認に失敗しました', color: 'red' }); },
  });

  const fulfillMut = useMutation({
    mutationFn: () => api.post(`/pipeline/orders/${id}/fulfill`),
    onSuccess: () => { invalidate(); notifications.show({ title: '成功', message: '納品完了しました', color: 'green' }); },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '納品処理に失敗しました', color: 'red' }); },
  });

  const completeMut = useMutation({
    mutationFn: () => api.post(`/pipeline/orders/${id}/complete`),
    onSuccess: () => { invalidate(); notifications.show({ title: '成功', message: '受注を完了しました', color: 'green' }); },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '完了処理に失敗しました', color: 'red' }); },
  });

  const cancelMut = useMutation({
    mutationFn: () => api.post(`/pipeline/orders/${id}/cancel`, { reason: 'Cancelled by user' }),
    onSuccess: () => { invalidate(); notifications.show({ title: '成功', message: '受注をキャンセルしました', color: 'green' }); },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : 'キャンセルに失敗しました', color: 'red' }); },
  });

  const deleteMut = useMutation({
    mutationFn: () => api.del(`/pipeline/orders/${id}`),
    onSuccess: () => {
      notifications.show({ title: '成功', message: '受注を削除しました', color: 'green' });
      navigate('/sales-orders');
    },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '削除に失敗しました', color: 'red' }); },
  });

  if (isLoading) return <Text>読み込み中...</Text>;
  if (!order) return <Text>受注が見つかりません</Text>;

  const isDraft = order.status === 'draft';

  return (
    <Stack>
      <Group justify="space-between">
        <Group>
          <Title order={2}>{order.orderNumber}</Title>
          <Badge color={STATUS_COLORS[order.status] ?? 'gray'} size="lg">
            {STATUS_LABELS[order.status] ?? order.status}
          </Badge>
        </Group>
        <Group>
          {isDraft && (
            <>
              <Button variant="light" color="blue" onClick={() => confirmMut.mutate()} loading={confirmMut.isPending}>確認</Button>
              <Button variant="light" color="red" onClick={() => deleteMut.mutate()} loading={deleteMut.isPending}>削除</Button>
            </>
          )}
          {order.status === 'confirmed' && (
            <>
              <Button variant="light" color="cyan" onClick={() => fulfillMut.mutate()} loading={fulfillMut.isPending}>納品完了</Button>
              <Button variant="light" color="red" onClick={() => cancelMut.mutate()} loading={cancelMut.isPending}>キャンセル</Button>
            </>
          )}
          {order.status === 'fulfilled' && (
            <Button variant="light" color="green" onClick={() => completeMut.mutate()} loading={completeMut.isPending}>完了</Button>
          )}
          <Button variant="subtle" onClick={() => navigate('/sales-orders')}>戻る</Button>
        </Group>
      </Group>

      <Card shadow="xs" padding="md" withBorder>
        <Stack gap="sm">
          <Group gap="xl" wrap="wrap">
            <div>
              <Text size="xs" c="dimmed">顧客名</Text>
              <Text fw={500}>{order.customerName}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">受注日</Text>
              <Text fw={500}>{order.orderDate}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">ドキュメント</Text>
              <Anchor href={order.documentUrl} target="_blank" size="sm" fw={500}>
                {order.documentSource === 'google_drive' ? 'Google Drive' : order.documentSource === 'box' ? 'Box' : order.documentSource}で開く
              </Anchor>
            </div>
            <div>
              <Text size="xs" c="dimmed">参考金額</Text>
              <Text fw={500}>{order.amount ? `¥${Number(order.amount).toLocaleString('ja-JP')}` : '-'}</Text>
            </div>
            {order.paymentTerms && (
              <div>
                <Text size="xs" c="dimmed">支払条件</Text>
                <Text fw={500}>{order.paymentTerms}</Text>
              </div>
            )}
          </Group>
          {order.notes && (
            <>
              <Divider />
              <div>
                <Text size="xs" c="dimmed">備考</Text>
                <Text style={{ whiteSpace: 'pre-wrap' }}>{order.notes}</Text>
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
                <TextInput label="ドキュメントURL" required {...editForm.getInputProps('document_url')} />
                <TextInput label="ドキュメントソース" placeholder="google_drive / box" required {...editForm.getInputProps('document_source')} />
                <Group grow>
                  <NumberInput label="参考金額" min={0} thousandSeparator="," {...editForm.getInputProps('amount')} />
                  <TextInput label="支払条件" {...editForm.getInputProps('payment_terms')} />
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
