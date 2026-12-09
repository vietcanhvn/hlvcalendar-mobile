import { Platform, Settings } from 'react-native';
import { File, Paths } from 'expo-file-system';

export const SIMULATOR_HOOKS = Platform.OS === 'ios' && Settings.get('HLVSim') != null;

export function simulatorScreen(): string | null {
  if (!SIMULATOR_HOOKS) return null;
  const screen = Settings.get('HLVScreen');
  return typeof screen === 'string' && screen ? screen : null;
}

export function writeSimulatorLoginUrl(loginUrl: string): void {
  const file = new File(Paths.document, 'hlv_login_url.txt');
  if (file.exists) file.delete();
  file.create();
  file.write(loginUrl);
}

export function simulatorSetting(key: string): string | null {
  if (!SIMULATOR_HOOKS) return null;
  const value = Settings.get(key);
  return typeof value === 'string' && value ? value : null;
}
