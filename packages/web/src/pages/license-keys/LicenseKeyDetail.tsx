import {
  Badge, Button, Card, Divider, Group, Modal, Stack, Text, Textarea, Title,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineLicenseKey } from '../../types/api';

const STATUS_COLORS: Record<string, string> = {
  issued: 'yellow',
  active: 'green',
  revoked: 'red',
};

const STATUS_LABELS: Record<string, string> = {
  issued: '発行済',
  active: '有効',
  revoked: '失効',
};

const TYPE_LABELS: Record<string, string> = {
  perpetual: '永久ライセンス',
  subscription: 'サブスクリプション',
  trial: 'トライアル',
  oem: 'OEM',
};

export function LicenseKeyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [revokeOpened, { open: openRevoke, close: closeRevoke }] = useDisclosure(false);

  const revokeForm = useForm({
    initialValues: { revoke_reason: '' },
    validate: {
      revoke_reason: (v) => (v.trim().length === 0 ? '失効理由は必須です' : null),
    },
  });

  const { data: key, isLoading } = useQuery({
    queryKey: ['pipeline-license', id],
    queryFn: () => api.get<PipelineLicenseKey>(`/pipeline/licenses/${id}`),
    enabled: !!id,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['pipeline-license', id] });
    qc.invalidateQueries({ queryKey: ['pipeline-licenses'] });
  };

  const activateMut = useMutation({
    mutationFn: () => api.post(`/pipeline/licenses/${id}/activate`),
    onSuccess: () => {
      invalidate();
      notifications.show({ title: '成功', message: 'ライセンスを有効化しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '有効化に失敗しました', color: 'red' });
    },
  });

  const revokeMut = useMutation({
    mutationFn: (reason: string) => api.post(`/pipeline/licenses/${id}/revoke`, { revoke_reason: reason }),
    onSuccess: () => {
      closeRevoke();
      invalidate();
      notifications.show({ title: '成功', message: 'ライセンスを失効しました', color: 'green' });
    },
    onError: (err) => {
      notifications.show({ title: 'エラー', message: err instanceof Error ? err.message : '失効に失敗しました', color: 'red' });
    },
  });

  if (isLoading) return <Text>読み込み中...</Text>;
  if (!key) return <Text>ライセンスキーが見つかりません</Text>;

  return (
    <Stack>
      <Group justify="space-between">
        <Group>
          <Title order={2}>ライセンスキー詳細</Title>
          <Badge color={STATUS_COLORS[key.status] ?? 'gray'} size="lg">
            {STATUS_LABELS[key.status] ?? key.status}
          </Badge>
        </Group>
        <Group>
          {key.status === 'issued' && (
            <Button variant="light" color="green" onClick={() => activateMut.mutate()} loading={activateMut.isPending}>
              有効化
            </Button>
          )}
          {(key.status === 'issued' || key.status === 'active') && (
            <Button variant="light" color="red" onClick={openRevoke}>
              失効
            </Button>
          )}
          <Button variant="subtle" onClick={() => navigate('/license-keys')}>戻る</Button>
        </Group>
      </Group>

      <Card shadow="xs" padding="md" withBorder>
        <Stack gap="sm">
          <div>
            <Text size="xs" c="dimmed">キー値</Text>
            <Text fw={500} ff="monospace" size="lg">{key.keyValue}</Text>
          </div>
          <Divider />
          <Group gap="xl" wrap="wrap">
            <div>
              <Text size="xs" c="dimmed">製品名</Text>
              <Text fw={500}>{key.productName}</Text>
            </div>
            {key.productCode && (
              <div>
                <Text size="xs" c="dimmed">製品コード</Text>
                <Text fw={500}>{key.productCode}</Text>
              </div>
            )}
            <div>
              <Text size="xs" c="dimmed">ライセンス種別</Text>
              <Text fw={500}>{TYPE_LABELS[key.licenseType] ?? key.licenseType}</Text>
            </div>
            <div>
              <Text size="xs" c="dimmed">発行日</Text>
              <Text fw={500}>{new Date(key.issuedAt).toLocaleString('ja-JP')}</Text>
            </div>
            {key.expiresAt && (
              <div>
                <Text size="xs" c="dimmed">有効期限</Text>
                <Text fw={500}>{new Date(key.expiresAt).toLocaleString('ja-JP')}</Text>
              </div>
            )}
            {key.activatedAt && (
              <div>
                <Text size="xs" c="dimmed">有効化日</Text>
                <Text fw={500}>{new Date(key.activatedAt).toLocaleString('ja-JP')}</Text>
              </div>
            )}
            {key.revokedAt && (
              <div>
                <Text size="xs" c="dimmed">失効日</Text>
                <Text fw={500} c="red">{new Date(key.revokedAt).toLocaleString('ja-JP')}</Text>
              </div>
            )}
          </Group>
          {key.revokeReason && (
            <>
              <Divider />
              <div>
                <Text size="xs" c="dimmed">失効理由</Text>
                <Text style={{ whiteSpace: 'pre-wrap' }}>{key.revokeReason}</Text>
              </div>
            </>
          )}
        </Stack>
      </Card>

      <Modal opened={revokeOpened} onClose={closeRevoke} title="ライセンスを失効">
        <form onSubmit={revokeForm.onSubmit((values) => revokeMut.mutate(values.revoke_reason))}>
          <Stack>
            <Textarea
              label="失効理由"
              required
              autosize
              minRows={2}
              {...revokeForm.getInputProps('revoke_reason')}
            />
            <Group justify="flex-end">
              <Button variant="subtle" onClick={closeRevoke}>キャンセル</Button>
              <Button type="submit" color="red" loading={revokeMut.isPending}>失効する</Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
