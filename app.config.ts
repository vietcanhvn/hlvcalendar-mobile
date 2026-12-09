import type {ExpoConfig} from 'expo/config';
import {version} from './package.json';

const [major, minor, patch] = version.split('.').map(Number);

if (![major, minor, patch].every(Number.isInteger)) {
    throw new Error(
        `package.json: version "${version}" invalid`,
    );
}

const versionCode = 10000;

if (versionCode !== major * 10000 + minor * 100 + patch) {
    throw new Error(
        `app.config.ts: versionCode ${versionCode} does not match version "${version}" ` +
        `(expected ${major * 10000 + minor * 100 + patch})`,
    );
}

const config: ExpoConfig = {
    name: 'HaiLua Calendar',
    slug: 'nextcloud-calendar',
    scheme: 'nextcloud-calendar',
    version,
    orientation: 'default',
    userInterfaceStyle: 'automatic',
    platforms: ['ios', 'android'],
    icon: './assets/icon.png',
    assetBundlePatterns: ['**/*'],

    ios: {
        supportsTablet: true,
        bundleIdentifier: 'vip.hailua.calendar',
        icon: './assets/icon.png',
        infoPlist: {
            CFBundleDisplayName: 'HaiLua Calendar',
            CFBundleLocalizations: ['vi', 'en', 'fr', 'de', 'es', 'it', 'ru', 'pt', 'nl', 'oc', 'da', 'lb'],
            CFBundleAllowMixedLocalizations: true,
            LSApplicationQueriesSchemes: ['nextcloudtalk', 'comgooglemaps', 'waze'],
            ITSAppUsesNonExemptEncryption: false,
            NSAppTransportSecurity: {
                NSAllowsArbitraryLoads: true,
            },
            CFBundleDocumentTypes: [
                {
                    CFBundleTypeName: 'iCalendar File',
                    CFBundleTypeRole: 'Editor',
                    LSHandlerRank: 'Alternate',
                    LSItemContentTypes: [
                        'com.apple.ical.ics',
                        'vip.hailua.calendar.ics',
                    ],
                },
            ],
            UTImportedTypeDeclarations: [
                {
                    UTTypeConformsTo: ['public.data', 'public.content'],
                    UTTypeDescription: 'iCalendar File',
                    UTTypeIdentifier: 'vip.hailua.calendar.ics',
                    UTTypeTagSpecification: {
                        'public.filename-extension': ['ics'],
                        'public.mime-type': ['text/calendar', 'application/ics'],
                    },
                },
            ],
        },
        entitlements: {
            'com.apple.security.application-groups': ['group.vip.hailua.calendar'],
        },
    },

    android: {
        package: 'vip.hailua.calendar',
        versionCode,
        permissions: ['USE_EXACT_ALARM', 'SCHEDULE_EXACT_ALARM'],
        blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW'],
        adaptiveIcon: {
            foregroundImage: './assets/adaptive-icon.png',
            backgroundColor: '#ffffff',
        },
        softwareKeyboardLayoutMode: 'resize',
        intentFilters: [
            {
                action: 'VIEW',
                category: ['DEFAULT', 'BROWSABLE'],
                data: [
                    { scheme: 'content', mimeType: 'text/calendar' },
                    { scheme: 'content', mimeType: 'application/ics' },
                    { scheme: 'file', mimeType: 'text/calendar' },
                    { scheme: 'file', mimeType: 'application/ics' },
                ],
            },
            {
                action: 'VIEW',
                category: ['DEFAULT', 'BROWSABLE'],
                data: [
                    { scheme: 'content', mimeType: '*/*', pathPattern: '/.*\\.ics' },
                    { scheme: 'file', mimeType: '*/*', pathPattern: '/.*\\.ics' },
                ],
            },
            {
                action: 'SEND',
                category: ['DEFAULT'],
                data: [
                    { mimeType: 'text/calendar' },
                    { mimeType: 'application/ics' },
                    { mimeType: 'text/x-vcalendar' },
                ],
            },
        ],
    },

    web: {
        favicon: './assets/favicon.png',
    },

    extra: {
        eas: {
            projectId: 'b344d590-32ff-417f-8c5a-f8e453288f60',
        },
    },
    owner: 'soluce',

    plugins: [
        './plugins/withAndroidNetworkSecurityConfig',
        './plugins/withAndroidMultiDisplay',
        [
            'expo-build-properties',
            {
                android: {
                    enableMinifyInReleaseBuilds: true,
                    enableShrinkResourcesInReleaseBuilds: true,
                    extraProguardRules: '-keep class expo.modules.adapters.react.apploader.RNHeadlessAppLoader { *; }',
                },
            },
        ],
        '@morrowdigital/watermelondb-expo-plugin',
        '@react-native-community/datetimepicker',
        'expo-router',
        'expo-secure-store',
        'expo-sharing',
        'expo-web-browser',
        [
            'expo-camera',
            {
                cameraPermission:
                    'Allow Calendar to access the camera to scan a Nextcloud login QR code.',
                recordAudioAndroid: false,
            },
        ],
        [
            'expo-splash-screen',
            {
                backgroundColor: '#ffffff',
                dark: { backgroundColor: '#000000' },
                android: {
                    image: './assets/splash-icon.png',
                    imageWidth: 200,
                    resizeMode: 'contain',
                    backgroundColor: '#ffffff',
                    dark: { image: './assets/splash-icon.png', backgroundColor: '#ffffff' },
                },
            },
        ],
        'expo-localization',
        'expo-status-bar',
        'expo-font',
        'expo-notifications',
        'expo-background-task',
        [
            'expo-widgets',
            {
                bundleIdentifier: "vip.hailua.calendar.ExpoWidgetsTarget",
                groupIdentifier: 'group.vip.hailua.calendar',
                widgets: [
                    {
                        name: 'NextcloudCalendarWidget',
                        displayName: 'HaiLua Calendar',
                        description: 'Your upcoming events',
                        contentMarginsDisabled: true,
                        supportedFamilies: [
                            'systemSmall',
                            'systemMedium',
                            'systemLarge',
                            'accessoryInline',
                            'accessoryCircular',
                            'accessoryRectangular',
                        ],
                    },
                ],
            },
        ],
        [
            'react-native-android-widget',
            {
                widgets: [
                    {
                        name: 'CalendarSmallWidget',
                        label: 'HaiLua Calendar',
                        minWidth: '110dp',
                        minHeight: '110dp',
                        targetCellWidth: 2,
                        targetCellHeight: 2,
                        description: 'Shows the next upcoming event',
                        previewImage: './assets/icon.png',
                        updatePeriodMillis: 1800000,
                        resizeMode: 'horizontal|vertical',
                    },
                    {
                        name: 'CalendarMediumWidget',
                        label: 'HaiLua Calendar',
                        minWidth: '250dp',
                        minHeight: '110dp',
                        targetCellWidth: 4,
                        targetCellHeight: 2,
                        description: 'Shows up to three upcoming events',
                        previewImage: './assets/icon.png',
                        updatePeriodMillis: 1800000,
                        resizeMode: 'horizontal|vertical',
                    },
                    {
                        name: 'CalendarLargeWidget',
                        label: 'HaiLua Calendar',
                        minWidth: '250dp',
                        minHeight: '180dp',
                        targetCellWidth: 4,
                        targetCellHeight: 3,
                        description: 'Multi-day agenda grouped by day',
                        previewImage: './assets/icon.png',
                        updatePeriodMillis: 1800000,
                        resizeMode: 'horizontal|vertical',
                    },
                    {
                        name: 'CalendarNextEventsWidget',
                        label: 'HaiLua Calendar',
                        minWidth: '250dp',
                        minHeight: '110dp',
                        targetCellWidth: 4,
                        targetCellHeight: 2,
                        description: 'Scrollable list of the next events',
                        previewImage: './assets/icon.png',
                        updatePeriodMillis: 1800000,
                        resizeMode: 'horizontal|vertical',
                    },
                    {
                        name: 'CalendarMonthWidget',
                        label: 'Nextcloud Calendar month',
                        minWidth: '250dp',
                        minHeight: '250dp',
                        targetCellWidth: 4,
                        targetCellHeight: 4,
                        description: 'A six-week month view with events',
                        previewImage: './assets/icon.png',
                        updatePeriodMillis: 1800000,
                        resizeMode: 'horizontal|vertical',
                    },
                ],
            },
        ],
    ],
};

const TASKS_APP = process.env.APP_VARIANT === 'tasks';

function tasksVariant(base: ExpoConfig): ExpoConfig {
    const swap = (value: unknown): unknown => {
        if (typeof value === 'string') return value.replace('./assets/splash-icon.png', './assets/tasks/splash-icon.png');
        if (Array.isArray(value)) return value.map(swap);
        if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, swap(v)]));
        return value;
    };
    const plugins = (base.plugins ?? [])
        .filter((plugin) => {
            const name = Array.isArray(plugin) ? plugin[0] : plugin;
            return name !== 'expo-widgets' && name !== 'react-native-android-widget';
        })
        .map(swap) as ExpoConfig['plugins'];
    return {
        ...base,
        name: 'HaiLua Tasks',
        slug: 'hailua-tasks',
        scheme: 'hailua-tasks',
        icon: './assets/tasks/icon.png',
        ios: {
            ...base.ios,
            bundleIdentifier: 'vip.hailua.tasks',
            icon: './assets/tasks/icon.png',
            infoPlist: { ...base.ios?.infoPlist, CFBundleDisplayName: 'HaiLua Tasks' },
            entitlements: {},
        },
        android: {
            ...base.android,
            package: 'vip.hailua.tasks',
            adaptiveIcon: { ...base.android?.adaptiveIcon, foregroundImage: './assets/tasks/adaptive-icon.png' },
        },
        extra: { ...base.extra, variant: 'tasks' },
        plugins,
    };
}

export default TASKS_APP ? tasksVariant(config) : config;
