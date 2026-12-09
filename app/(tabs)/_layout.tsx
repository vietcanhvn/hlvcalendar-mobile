import { Tabs, useTheme } from 'expo-router';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { Calendar, ListChecks, Search, Settings as SettingsIcon, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { SFSymbol } from 'sf-symbols-typescript';
import type { AndroidSymbol } from 'expo-symbols';
import { nativeTabsEnabled } from '@/utils/nativeTabs';
import { IS_TASKS_APP } from '@/utils/appVariant';

type IconState<T> = { default: T; selected: T };

type TabItem = {
  name: string;
  labelKey: string;
  sf: IconState<SFSymbol>;
  md: IconState<AndroidSymbol>;
  Icon: LucideIcon;
};

const ALL_TAB_ITEMS: TabItem[] = [
  {
    name: 'tasks/index',
    labelKey: 'tabs.tasks',
    sf: { default: 'checklist', selected: 'checklist' },
    md: { default: 'checklist', selected: 'checklist' },
    Icon: ListChecks,
  },
  {
    name: 'calendar/index',
    labelKey: 'tabs.calendar',
    sf: { default: 'calendar', selected: 'calendar' },
    md: { default: 'calendar_month', selected: 'calendar_month' },
    Icon: Calendar,
  },
  {
    name: 'search/index',
    labelKey: 'tabs.search',
    sf: { default: 'magnifyingglass', selected: 'magnifyingglass' },
    md: { default: 'search', selected: 'search' },
    Icon: Search,
  },
  {
    name: 'settings',
    labelKey: 'tabs.settings',
    sf: { default: 'gearshape', selected: 'gearshape.fill' },
    md: { default: 'settings', selected: 'settings' },
    Icon: SettingsIcon,
  },
];

const TASKS_APP_TABS = ['tasks/index', 'settings'];
const CALENDAR_APP_TABS = ['calendar/index', 'tasks/index', 'search/index', 'settings'];
const VISIBLE_TABS = IS_TASKS_APP ? TASKS_APP_TABS : CALENDAR_APP_TABS;
const TAB_ITEMS: TabItem[] = VISIBLE_TABS.map((name) => ALL_TAB_ITEMS.find((tab) => tab.name === name)!);
const HIDDEN_TABS = ALL_TAB_ITEMS.filter((tab) => !VISIBLE_TABS.includes(tab.name));

function NativeTabsLayout() {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
      <NativeTabs labelStyle={{ color: theme.colors.text }} tintColor={theme.colors.primary}>
        {TAB_ITEMS.map((tab) => (
            <NativeTabs.Trigger key={tab.name} name={tab.name}>
              <NativeTabs.Trigger.Label>{t(tab.labelKey)}</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
            </NativeTabs.Trigger>
        ))}
        {HIDDEN_TABS.map((tab) => (
            <NativeTabs.Trigger key={tab.name} name={tab.name} hidden />
        ))}
      </NativeTabs>
  );
}

function JsTabsLayout() {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
      <Tabs
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: theme.colors.primary,
            tabBarInactiveTintColor: theme.colors.tabBarInactive,
            tabBarStyle: {
              backgroundColor: theme.colors.tabBar,
              borderTopColor: theme.colors.tabBarBorder,
              borderTopWidth: 1,
              elevation: 0,
            },
            tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
          }}
      >
        {TAB_ITEMS.map(({ name, labelKey, Icon }) => (
            <Tabs.Screen
                key={name}
                name={name}
                options={{
                  title: t(labelKey),
                  tabBarLabel: t(labelKey),
                  tabBarButtonTestID: `tab-${name.split('/')[0]}`,
                  tabBarIcon: ({ color, focused }) => (
                      <Icon size={focused ? 26 : 24} color={color} strokeWidth={focused ? 2.5 : 2} />
                  ),
                }}
            />
        ))}
        {HIDDEN_TABS.map(({ name }) => (
            <Tabs.Screen key={name} name={name} options={{ href: null }} />
        ))}
      </Tabs>
  );
}

export default function TabsLayout() {
  return nativeTabsEnabled() ? <NativeTabsLayout /> : <JsTabsLayout />;
}