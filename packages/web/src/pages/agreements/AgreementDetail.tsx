import {
  Anchor, Badge, Button, Card, Checkbox, Divider, Group, Modal, Select, Stack, Text, Textarea, TextInput, Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineAgreement } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  draft: 'yellow',
  sent: 'blue',
  signed: 'green',
  terminated: 'red',
};

const STATUS_LABELS: Record<string, string> = {
  draft: '下書き',
  sent: '送付済',
  signed: '締結済',
  terminated: '解約',
};

export function AgreementDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [signOpened, { open: openSign, close: closeSign }] = useDisclosure(false);

  const signForm = useForm({
    initialValues: { signed_by: '' },
    validate: {
      signed_by: (v) => (v.trim().length === 0 ? '署名者は必須です' : null),
    },
  });

  const { data: agreement, isLoading } = useQuery({
    queryKey: ['pipeline-agreement', id],
    queryFn: () => api.get<PipelineAgreement>(`/pipeline/agreements/${id}`),
    enabled: !!id,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['pipeline-agreement', id] });
    qc.invalidateQueries({ queryKey: ['pipeline-agreements'] });
  };

  const editForm = useForm({
    initialValues: {
      title: '',
      customer_name: '',
      version: '',
      document_url: '',
      document_source: '',
      effective_date: '',
      expiry_date: '',
      auto_renew: false,
      notes: '',
    },
  });

  useQuery({
    queryKey: ['pipeline-agreement-form-sync', id, agreement?.updatedAt],
    queryFn: () => {
      if (agreement) {
        editForm.setValues({
          title: agreement.title,
          customer_name: agreement.customerName,
          version: agreement.version,
          document_url: agreement.documentUrl,
          document_source: agreement.documentSource,
          effective_date: agreement.effectiveDate,
          expiry_date: agreement.expiryDate || '',
          auto_renew: agreement.autoRenew,
          notes: agreement.notes || '',
        });
      }
      return null;
    },
    enabled: !!agreement,
  });

  const updateMut = useMutation({
    mutationFn: (values: typeof editForm.values) =>
      api.put<PipelineAgreement>(`/pipeline/agreements/${id}`, {
        title: values.title,
        customer_name: values.customer_name,
        version: values.version,
        document_url: values.document_url,
        document_source: values.document_source,
        effective_date: values.effective_date,
        expiry_date: values.expiry_date || undefined,
        auto_renew: values.auto_renew,
        notes: values.notes || undefined,
      }),
    onSuccess: () => {
      invalidate();
      notifications.show({ title: '成功', message: '契約を更新しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '更新に失敗しました', color: 'red' });
    },
  });

  const sendMut = useMutation({
    mutationFn: () => api.post(`/pipeline/agreements/${id}/send`),
    onSuccess: () => { invalidate(); notifications.show({ title: '成功', message: '契約を送付しました', color: 'green' }); },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '送付に失敗しました', color: 'red' }); },
  });

  const signMut = useMutation({
    mutationFn: (signedBy: string) => api.post(`/pipeline/agreements/${id}/sign`, { signed_by: signedBy }),
    onSuccess: () => {
      closeSign();
      invalidate();
      notifications.show({ title: '成功', message: '契約を締結しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '締結に失敗しました', color: 'red' });
    },
  });

  const terminateMut = useMutation({
    mutationFn: () => api.post(`/pipeline/agreements/${id}/terminate`),
    onSuccess: () => { invalidate(); notifications.show({ title: '成功', message: '契約を解約しました', color: 'green' }); },
    onError: (err) => { notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '解約に失敗しました', color: 'red' }); },
  });

  const deleteMut = useMutation({
    mutationFn: () => api.del(`/pipeline/agreements/${id}`),
    onSuccess: () => {
      notifications.show({ title: '成功', message: '契約を削除しました', color: 'green' });
      navigate('/agreements');
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '削除に失敗しました', color: 'red' });
    },
  });

  if (isLoading) return <Text>読み込み中...</Text>;
  if (!agreement) return <Text>契約が見つかりません</Text>;

  const isDraft = agreement.status === 'draft';

  return (
    <Stack>
      <Group justify="space-between">
        <Group>
          <Title order={2}>{agreement.agreementNumber}</Title>
          <Badge color={STATUS_COLORS[agreement.status] ?? 'gray'} size="lg">
            {STATUS_LABELS[agreement.status] ?? agreement.status}
          </Badge>
        </Group>
        <Group>
          {isDraft && (
            <>
              <Button variant="light" color="blue" onClick={() => sendMut.mutate()} loading={sendMut.isPending}>送付</Button>
              <Button variant="light" color="red" onClick={() => deleteMut.mutate()} loading={deleteMut.isPending}>削除</Button>
            </>
          )}
          {agreement.status === 'sent' && (
            <Button variant="light" color="green" onClick={openSign}>締結</Button>
          )}
          {agreement.status === 'signed' && (
            <Button variant="light" color="red" onClick={() => terminateMut.mutate()} loading={terminateMut.isPending}>解約</Button>
          )}
          <Button variant="subtle" onClick={() => navigate('/agreements')}>戻る</Button>
        </Group>
      </Group>

      <Card shadow="xs" padding="md" withBorder>
        <Stack gap="sm">
          <Group gap="xl" wrap="wrap">
            <div>
              <Text size="xs" c="dimmed">タイトル</Text>
              <Text fw={500}>{agreement.title}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">顧客名</Text>
              <Text fw={500}>{agreement.customerName}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">バージョン</Text>
              <Text fw={500}>{agreement.version}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">ドキュメント</Text>
              <Anchor href={agreement.documentUrl} target="_blank" size="sm" fw={500}>
                {agreement.documentSource === 'google_drive' ? 'Google Drive' : agreement.documentSource === 'box' ? 'Box' : agreement.documentSource}で開く
              </Anchor>
            </div>
            <div>
              <Text size="xs" c="dimmed">発効日</Text>
              <Text fw={500}>{agreement.effectiveDate}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">期限日</Text>
              <Text fw={500}>{agreement.expiryDate || '-'}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">自動更新</Text>
              <Text fw={500}>{agreement.autoRenew ? 'あり' : 'なし'}</Text>
            </div>
            {agreement.signedAt && (
              <div>
                <Text size="xs" c="dimmed">締結日</Text>
                <Text fw={500}>{new Date(agreement.signedAt).toLocaleString('ja-JP')}</Text>
              </div>
            )}
            {agreement.signedBy && (
              <div>
                <Text size="xs" c="dimmed">署名者</Text>
                <Text fw={500}>{agreement.signedBy}</Text>
              </div>
            )}
          </Group>
          {agreement.notes && (
            <>
              <Divider />
              <div>
                <Text size="xs" c="dimmed">備考</Text>
                <Text style={{ whiteSpace: 'pre-wrap' }}>{agreement.notes}</Text>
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
                <Group grow>
                  <TextInput label="タイトル" required {...editForm.getInputProps('title')} />
                  <TextInput label="顧客名" required {...editForm.getInputProps('customer_name')} />
                </Group>
                <TextInput label="バージョン" required {...editForm.getInputProps('version')} />
                <TextInput label="ドキュメントURL" required {...editForm.getInputProps('document_url')} />
                <Select
                  label="ドキュメントソース"
                  required
                  data={[
                    { value: 'google_drive', label: 'Google Drive' },
                    { value: 'box', label: 'Box' },
                  ]}
                  {...editForm.getInputProps('document_source')}
                />
                <Group grow>
                  <TextInput label="発効日" type="date" required {...editForm.getInputProps('effective_date')} />
                  <TextInput label="期限日" type="date" {...editForm.getInputProps('expiry_date')} />
                </Group>
                <Checkbox label="自動更新" {...editForm.getInputProps('auto_renew', { type: 'checkbox' })} />
                <Textarea label="備考" autosize minRows={2} {...editForm.getInputProps('notes')} />
                <Group justify="flex-end">
                  <Button type="submit" loading={updateMut.isPending}>保存</Button>
                </Group>
              </Stack>
            </form>
          </Card>
        </>
      )}

      <Modal opened={signOpened} onClose={closeSign} title="契約を締結">
        <form onSubmit={signForm.onSubmit((values) => signMut.mutate(values.signed_by))}>
          <Stack>
            <TextInput
              label="署名者"
              placeholder="例: 代表取締役 山田太郎"
              required
              {...signForm.getInputProps('signed_by')}
            />
            <Group justify="flex-end">
              <Button variant="subtle" onClick={closeSign}>キャンセル</Button>
              <Button type="submit" color="green" loading={signMut.isPending}>締結する</Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
