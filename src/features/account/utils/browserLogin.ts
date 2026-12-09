import { Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

import { pollLoginFlow, startLoginFlow } from '@/services/nextcloud/nextcloud';
import { SIMULATOR_HOOKS, writeSimulatorLoginUrl } from '@/utils/simulatorHooks';
import type { NcLoginData } from './ncLoginUrl';

const POLL_INTERVAL_MS = 2000;
const FLOW_LIFETIME_MS = 20 * 60 * 1000;
const UNUSED_REDIRECT_URL = 'hailua://login';

function waitForNextPoll(browserClosed: Promise<unknown>): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const interval = new Promise<void>((resolve) => { timer = setTimeout(resolve, POLL_INTERVAL_MS); });
  return Promise.race([interval, browserClosed]).finally(() => clearTimeout(timer));
}

export async function loginWithBrowser(baseUrl: string): Promise<NcLoginData | null> {
  const { loginUrl, pollToken } = await startLoginFlow(baseUrl);

  let browserOpen = true;
  if (SIMULATOR_HOOKS) writeSimulatorLoginUrl(loginUrl);
  const browserClosed = SIMULATOR_HOOKS
    ? new Promise<never>(() => undefined)
    : WebBrowser
      .openAuthSessionAsync(loginUrl, UNUSED_REDIRECT_URL, { preferEphemeralSession: true })
      .finally(() => { browserOpen = false; });
  browserClosed.catch(() => undefined);

  const closeBrowser = () => {
    if (browserOpen && !SIMULATOR_HOOKS && Platform.OS === 'ios') WebBrowser.dismissAuthSession();
  };

  const deadline = Date.now() + FLOW_LIFETIME_MS;
  while (Date.now() < deadline) {
    const openBeforePoll = browserOpen;
    let granted: Awaited<ReturnType<typeof pollLoginFlow>> = null;
    try {
      granted = await pollLoginFlow({ baseUrl, pollToken });
    } catch (error) {
      if (!openBeforePoll) throw error;
    }
    if (granted) {
      closeBrowser();
      return { server: baseUrl, user: granted.loginName, password: granted.appPassword, oneTime: false };
    }
    if (!openBeforePoll) return null;
    await waitForNextPoll(browserClosed);
  }

  closeBrowser();
  return null;
}
