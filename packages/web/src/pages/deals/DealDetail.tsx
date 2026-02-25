import {
  Badge, Button, Card, Divider, Group, NumberInput, Stack, Text, Textarea, TextInput, Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineDeal } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  open: 'blue',
  qualified: 'cyan',
  proposed: 'orange',
  won: 'green',
  lost: 'red',
  cancelled: 'gray',
};

const STATUS_LABELS: Record<string, string> = {
  open: 'オープン',
  qualified: '見込み',
  proposed: '提案中',
  won: '受注',
  lost: '失注',
  cancelled: 'キャンセル',
};

type TransitionAction = { action: string; label: string; color: string };

const TRANSITIONS: Record<string, TransitionAction[]> = {
  open: [
    { action: 'qualify', label: '見込みに進める', color: 'cyan' },
    { action: 'cancel', label: 'キャンセル', color: 'red' },
  ],
  qualified: [
    { action: 'propose', label: '提案する', color: 'orange' },
    { action: 'lose', label: '失注', color: 'red' },
  ],
  proposed: [
    { action: 'win', label: '受注', color: 'green' },
    { action: 'lose', label: '失注', color: 'red' },
  ],
};

export function DealDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: deal, isLoading } = useQuery({
    queryKey: ['pipeline-deal', id],
    queryFn: () => api.get<PipelineDeal>(`/pipeline/deals/${id}`),
    enabled: !!id,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['pipeline-deal', id] });
    qc.invalidateQueries({ queryKey: ['pipeline-deals'] });
  };

  const editForm = useForm({
    initialValues: {
      title: '',
      customer_name: '',
      customer_contact: '',
      customer_email: '',
      expected_amount: '' as number | '',
      expected_close_date: '',
      assigned_to: '',
      notes: '',
    },
  });

  useQuery({
    queryKey: ['pipeline-deal-form-sync', id, deal?.updatedAt],
    queryFn: () => {
      if (deal) {
        editForm.setValues({
          title: deal.title,
          customer_name: deal.customerName,
          customer_contact: deal.customerContact || '',
          customer_email: deal.customerEmail || '',
          expected_amount: deal.expectedAmount ? Number(deal.expectedAmount) : '',
          expected_close_date: deal.expectedCloseDate || '',
          assigned_to: deal.assignedTo || '',
          notes: deal.notes || '',
        });
      }
      return null;
    },
    enabled: !!deal,
  });

  const updateMut = useMutation({
    mutationFn: (values: typeof editForm.values) =>
      api.put<PipelineDeal>(`/pipeline/deals/${id}`, {
        title: values.title,
        customer_name: values.customer_name,
        customer_contact: values.customer_contact || undefined,
        customer_email: values.customer_email || undefined,
        expected_amount: values.expected_amount !== '' ? String(values.expected_amount) : undefined,
        expected_close_date: values.expected_close_date || undefined,
        assigned_to: values.assigned_to || undefined,
        notes: values.notes || undefined,
      }),
    onSuccess: () => {
      invalidate();
      notifications.show({ title: '成功', message: '案件を更新しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '更新に失敗しました', color: 'red' });
    },
  });

  const transitionMut = useMutation({
    mutationFn: (action: string) => api.post(`/pipeline/deals/${id}/${action}`),
    onSuccess: () => {
      invalidate();
      notifications.show({ title: '成功', message: 'ステータスを更新しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : 'ステータス更新に失敗しました', color: 'red' });
    },
  });

  const deleteMut = useMutation({
    mutationFn: () => api.del(`/pipeline/deals/${id}`),
    onSuccess: () => {
      notifications.show({ title: '成功', message: '案件を削除しました', color: 'green' });
      navigate('/deals');
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '削除に失敗しました', color: 'red' });
    },
  });

  if (isLoading) return <Text>読み込み中...</Text>;
  if (!deal) return <Text>案件が見つかりません</Text>;

  const transitions = TRANSITIONS[deal.status] ?? [];
  const isEditable = deal.status === 'open' || deal.status === 'qualified' || deal.status === 'proposed';

  return (
    <Stack>
      <Group justify="space-between">
        <Group>
          <Title order={2}>{deal.dealNumber}</Title>
          <Badge color={STATUS_COLORS[deal.status] ?? 'gray'} size="lg">
            {STATUS_LABELS[deal.status] ?? deal.status}
          </Badge>
        </Group>
        <Group>
          {transitions.map((t) => (
            <Button
              key={t.action}
              variant="light"
              color={t.color}
              onClick={() => transitionMut.mutate(t.action)}
              loading={transitionMut.isPending}
            >
              {t.label}
            </Button>
          ))}
          {deal.status === 'open' && (
            <Button variant="light" color="red" onClick={() => deleteMut.mutate()} loading={deleteMut.isPending}>
              削除
            </Button>
          )}
          <Button variant="subtle" onClick={() => navigate('/deals')}>戻る</Button>
        </Group>
      </Group>

      <Card shadow="xs" padding="md" withBorder>
        <Stack gap="sm">
          <Group gap="xl" wrap="wrap">
            <div>
              <Text size="xs" c="dimmed">タイトル</Text>
              <Text fw={500}>{deal.title}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">顧客名</Text>
              <Text fw={500}>{deal.customerName}</Text>
            </div>
            {deal.customerContact && (
              <div>
                <Text size="xs" c="dimmed">担当者</Text>
                <Text fw={500}>{deal.customerContact}</Text>
              </div>
            )}
            {deal.customerEmail && (
              <div>
                <Text size="xs" c="dimmed">メール</Text>
                <Text fw={500}>{deal.customerEmail}</Text>
              </div>
            )}
            <div>
              <Text size="xs" c="dimmed">見込金額</Text>
              <Text fw={500}>{deal.expectedAmount ? `¥${Number(deal.expectedAmount).toLocaleString('ja-JP')}` : '-'}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">クローズ予定日</Text>
              <Text fw={500}>{deal.expectedCloseDate || '-'}</Text>
            </div>
            {deal.assignedTo && (
              <div>
                <Text size="xs" c="dimmed">営業担当</Text>
                <Text fw={500}>{deal.assignedTo}</Text>
              </div>
            )}
          </Group>
          {deal.notes && (
            <>
              <Divider />
              <div>
                <Text size="xs" c="dimmed">備考</Text>
                <Text style={{ whiteSpace: 'pre-wrap' }}>{deal.notes}</Text>
              </div>
            </>
          )}
        </Stack>
      </Card>

      {isEditable && (
        <>
          <Title order={3}>編集</Title>
          <Card shadow="xs" padding="md" withBorder>
            <form onSubmit={editForm.onSubmit((values) => updateMut.mutate(values))}>
              <Stack gap="md">
                <Group grow>
                  <TextInput label="タイトル" required {...editForm.getInputProps('title')} />
                  <TextInput label="顧客名" required {...editForm.getInputProps('customer_name')} />
                </Group>
                <Group grow>
                  <TextInput label="担当者" {...editForm.getInputProps('customer_contact')} />
                  <TextInput label="顧客メール" type="email" {...editForm.getInputProps('customer_email')} />
                </Group>
                <Group grow>
                  <NumberInput label="見込金額" min={0} thousandSeparator="," {...editForm.getInputProps('expected_amount')} />
                  <TextInput label="クローズ予定日" type="date" {...editForm.getInputProps('expected_close_date')} />
                </Group>
                <TextInput label="営業担当" {...editForm.getInputProps('assigned_to')} />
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
