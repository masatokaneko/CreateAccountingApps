import { Stack, Table, Title, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { Currency } from '../../types/api';

export function CurrenciesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => api.get<Currency[]>('/currencies'),
  });

  return (
    <Stack>
      <Title order={2}>通貨マスタ</Title>
      {isLoading && <Text>読み込み中...</Text>}
      <Table striped withTableBorder>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>通貨コード</Table.Th>
            <Table.Th>通貨名</Table.Th>
            <Table.Th>小数桁数</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {data?.map((c) => (
            <Table.Tr key={c.currencyCode}>
              <Table.Td>{c.currencyCode}</Table.Td>
              <Table.Td>{c.currencyName}</Table.Td>
              <Table.Td>{c.decimalPlaces}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}
