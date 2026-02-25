import { Badge, Group, Pagination, Select, Stack, Table, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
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
  perpetual: '永久',
  subscription: 'サブスク',
  trial: 'トライアル',
  oem: 'OEM',
};

export function LicenseKeyListPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [licenseType, setLicenseType] = useState<string | null>(null);
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['pipeline-licenses', { page, status, licenseType }],
    queryFn: () =>
      api.getPaginated<PipelineLicenseKey>('/pipeline/licenses', {
        page,
        per_page: perPage,
        ...(status ? { status } : {}),
        ...(licenseType ? { license_type: licenseType } : {}),
      }),
  });

  const totalPages = data ? Math.ceil(data.meta.total / perPage) : 0;

  return (
    <Stack>
      <Title order={2}>ライセンスキー一覧</Title>
      <Group>
        <Select
          placeholder="ステータス"
          clearable
          data={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))}
          value={status}
          onChange={(v) => { setStatus(v); setPage(1); }}
          w={150}
        />
        <Select
          placeholder="種別"
          clearable
          data={Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }))}
          value={licenseType}
          onChange={(v) => { setLicenseType(v); setPage(1); }}
          w={150}
        />
      </Group>

      <Table striped highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>キー値</Table.Th>
            <Table.Th>製品名</Table.Th>
            <Table.Th>種別</Table.Th>
            <Table.Th>発行日</Table.Th>
            <Table.Th>有効期限</Table.Th>
            <Table.Th>ステータス</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {isLoading && <Table.Tr><Table.Td colSpan={6}>読み込み中...</Table.Td></Table.Tr>}
          {data?.data.length === 0 && !isLoading && <Table.Tr><Table.Td colSpan={6}>データがありません</Table.Td></Table.Tr>}
          {data?.data.map((lk) => (
            <Table.Tr key={lk.licenseKeyId} onClick={() => navigate(`/license-keys/${lk.licenseKeyId}`)} style={{ cursor: 'pointer' }}>
              <Table.Td style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                {lk.keyValue.slice(0, 12)}...
              </Table.Td>
              <Table.Td>{lk.productName}</Table.Td>
              <Table.Td>
                <Badge variant="outline" size="sm">{TYPE_LABELS[lk.licenseType] ?? lk.licenseType}</Badge>
              </Table.Td>
              <Table.Td>{new Date(lk.issuedAt).toLocaleDateString('ja-JP')}</Table.Td>
              <Table.Td>{lk.expiresAt ? new Date(lk.expiresAt).toLocaleDateString('ja-JP') : '-'}</Table.Td>
              <Table.Td>
                <Badge color={STATUS_COLORS[lk.status] ?? 'gray'} size="sm">
                  {STATUS_LABELS[lk.status] ?? lk.status}
                </Badge>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {totalPages > 1 && <Group justify="center"><Pagination value={page} onChange={setPage} total={totalPages} /></Group>}
    </Stack>
  );
}
