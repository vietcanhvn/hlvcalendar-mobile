import { Platform, Settings } from 'react-native';
import { File, Paths } from 'expo-file-system';

function readSetting(key: string): unknown {
  try {
    return Settings.get(key);
  } catch {
    return null;
  }
}

export const SIMULATOR_HOOKS = Platform.OS === 'ios' && readSetting('HLVSim') != null;

export function simulatorScreen(): string | null {
  if (!SIMULATOR_HOOKS) return null;
  const screen = readSetting('HLVScreen');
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
  const value = readSetting(key);
  return typeof value === 'string' && value ? value : null;
}
