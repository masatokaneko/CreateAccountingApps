import { Button, Center, Paper, PasswordInput, Stack, Text, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from 'react-router';
import { useAuth } from '../../hooks/useAuth';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const form = useForm({
    initialValues: { email: '', password: '' },
    validate: {
      email: (v) => (!v ? 'メールアドレスを入力してください' : null),
      password: (v) => (!v ? 'パスワードを入力してください' : null),
    },
  });

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      await login(values.email, values.password);
      navigate('/');
    } catch (err) {
      notifications.show({
        title: 'ログイン失敗',
        message: err instanceof Error ? err.message : 'エラーが発生しました',
        color: 'red',
      });
    }
  });

  return (
    <Center h="100vh" bg="gray.0">
      <Paper shadow="md" p="xl" w={400} radius="md">
        <Stack>
          <Title order={2} ta="center">AI Accounting</Title>
          <Text c="dimmed" ta="center" size="sm">ログインしてください</Text>
          <form onSubmit={handleSubmit}>
            <Stack>
              <TextInput label="メールアドレス" placeholder="admin@example.com" {...form.getInputProps('email')} />
              <PasswordInput label="パスワード" placeholder="パスワード" {...form.getInputProps('password')} />
              <Button type="submit" fullWidth>ログイン</Button>
            </Stack>
          </form>
        </Stack>
      </Paper>
    </Center>
  );
}
