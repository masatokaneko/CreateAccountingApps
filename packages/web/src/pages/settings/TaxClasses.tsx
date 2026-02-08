import { Badge, Stack, Table, Title, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { TaxClass } from '../../types/api';

export function TaxClassesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['taxClasses'],
    queryFn: () => api.get<TaxClass[]>('/tax-classes'),
  });

  return (
    <Stack>
      <Title order={2}>税区分マスタ</Title>
      {isLoading && <Text>読み込み中...</Text>}
      <Table striped withTableBorder>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>コード</Table.Th>
            <Table.Th>名称</Table.Th>
            <Table.Th>税率</Table.Th>
            <Table.Th>種別</Table.Th>
            <Table.Th>計算方法</Table.Th>
            <Table.Th>丸め</Table.Th>
            <Table.Th>有効</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {data?.map((tc) => (
            <Table.Tr key={tc.taxClassId}>
              <Table.Td>{tc.taxCode}</Table.Td>
              <Table.Td>{tc.taxName}</Table.Td>
              <Table.Td>{(Number(tc.rate) * 100).toFixed(1)}%</Table.Td>
              <Table.Td><Badge size="xs" variant="light">{tc.taxType}</Badge></Table.Td>
              <Table.Td>{tc.calcMethod}</Table.Td>
              <Table.Td>{tc.rounding}</Table.Td>
              <Table.Td><Badge color={tc.isActive ? 'green' : 'gray'} size="xs">{tc.isActive ? '有効' : '無効'}</Badge></Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}
