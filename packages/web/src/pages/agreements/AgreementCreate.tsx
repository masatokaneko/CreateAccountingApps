import { Button, Checkbox, Group, Select, Stack, Textarea, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api } from '../../lib/api';
import type { PipelineAgreement } from '../../types/api';

type FormValues = {
  agreement_number: string;
  title: string;
  customer_name: string;
  version: string;
  effective_date: string;
  expiry_date: string;
  auto_renew: boolean;
  document_url: string;
  document_source: string;
  notes: string;
};

export function AgreementCreatePage() {
  const navigate = useNavigate();

  const form = useForm<FormValues>({
    initialValues: {
      agreement_number: '',
      title: '',
      customer_name: '',
      version: '1.0',
      effective_date: new Date().toISOString().slice(0, 10),
      expiry_date: '',
      auto_renew: false,
      document_url: '',
      document_source: 'google_drive',
      notes: '',
    },
    validate: {
      agreement_number: (v) => (v.trim().length === 0 ? '契約番号は必須です' : null),
      title: (v) => (v.trim().length === 0 ? 'タイトルは必須です' : null),
      customer_name: (v) => (v.trim().length === 0 ? '顧客名は必須です' : null),
      version: (v) => (v.trim().length === 0 ? 'バージョンは必須です' : null),
      effective_date: (v) => (v.trim().length === 0 ? '発効日は必須です' : null),
      document_url: (v) => {
        if (v.trim().length === 0) return 'ドキュメントURLは必須です';
        try { new URL(v); return null; } catch { return '有効なURLを入力してください'; }
      },
      document_source: (v) => (v.trim().length === 0 ? 'ソースは必須です' : null),
    },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      api.post<PipelineAgreement>('/pipeline/agreements', {
        agreement_number: values.agreement_number,
        title: values.title,
        customer_name: values.customer_name,
        version: values.version,
        effective_date: values.effective_date,
        expiry_date: values.expiry_date || undefined,
        auto_renew: values.auto_renew,
        document_url: values.document_url,
        document_source: values.document_source,
        notes: values.notes || undefined,
      }),
    onSuccess: (data) => {
      notifications.show({ title: '成功', message: '契約を作成しました', color: 'green' });
      navigate(`/agreements/${data.agreementId}`);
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
        <Title order={2}>新規契約</Title>
        <Button variant="subtle" onClick={() => navigate('/agreements')}>キャンセル</Button>
      </Group>

      <form onSubmit={form.onSubmit((values) => mutation.mutate(values))}>
        <Stack gap="md">
          <Group grow>
            <TextInput label="契約番号" placeholder="例: AGR-2026-001" required {...form.getInputProps('agreement_number')} />
            <TextInput label="タイトル" placeholder="例: 年間保守契約" required {...form.getInputProps('title')} />
          </Group>
          <Group grow>
            <TextInput label="顧客名" required {...form.getInputProps('customer_name')} />
            <TextInput label="バージョン" required {...form.getInputProps('version')} />
          </Group>
          <TextInput label="ドキュメントURL" placeholder="https://drive.google.com/..." required {...form.getInputProps('document_url')} />
          <Select
            label="ドキュメントソース"
            required
            data={[
              { value: 'google_drive', label: 'Google Drive' },
              { value: 'box', label: 'Box' },
            ]}
            {...form.getInputProps('document_source')}
          />
          <Group grow>
            <TextInput label="発効日" type="date" required {...form.getInputProps('effective_date')} />
            <TextInput label="期限日" type="date" {...form.getInputProps('expiry_date')} />
          </Group>
          <Checkbox label="自動更新" {...form.getInputProps('auto_renew', { type: 'checkbox' })} />
          <Textarea label="備考" autosize minRows={2} {...form.getInputProps('notes')} />
          <Group justify="flex-end">
            <Button type="submit" loading={mutation.isPending}>作成</Button>
          </Group>
        </Stack>
      </form>
    </Stack>
  );
}
