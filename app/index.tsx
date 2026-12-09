import { Redirect } from 'expo-router';
import { useAccounts } from '@/hooks/useAccounts';
import { simulatorScreen } from '@/utils/simulatorHooks';
import { IS_TASKS_APP } from '@/utils/appVariant';

export default function Index() {
  const accounts = useAccounts();
  const screen = simulatorScreen();
  if (accounts.length > 0 && screen) return <Redirect href={screen as never} />;
  return <Redirect href={accounts.length > 0 ? (IS_TASKS_APP ? '/(tabs)/tasks' : '/(tabs)/calendar') : '/(auth)/setup'} />;
}
