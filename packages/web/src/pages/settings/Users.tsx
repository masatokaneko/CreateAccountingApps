import { Badge, Stack, Table, Title, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { User } from '../../types/api';

const ROLE_COLORS: Record<string, string> = {
  admin: 'red',
  editor: 'blue',
  viewer: 'gray',
  ai_agent: 'violet',
};

export function UsersPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => api.get<User[]>('/users'),
  });

  return (
    <Stack>
      <Title order={2}>ユーザー管理</Title>
      {isLoading && <Text>読み込み中...</Text>}
      <Table striped withTableBorder>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>ユーザー名</Table.Th>
            <Table.Th>メール</Table.Th>
            <Table.Th>ロール</Table.Th>
            <Table.Th>ステータス</Table.Th>
            <Table.Th>作成日</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {data?.map((u) => (
            <Table.Tr key={u.userId}>
              <Table.Td>{u.username}</Table.Td>
              <Table.Td>{u.email || '-'}</Table.Td>
              <Table.Td><Badge color={ROLE_COLORS[u.role] ?? 'gray'} size="sm">{u.role}</Badge></Table.Td>
              <Table.Td>
                <Badge color={u.isActive ? 'green' : 'gray'} size="sm">{u.isActive ? '有効' : '無効'}</Badge>
              </Table.Td>
              <Table.Td>{new Date(u.createdAt).toLocaleDateString('ja-JP')}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}
