import type { ConfigContext, ExpoConfig } from 'expo/config';

type Profile = 'development' | 'preview' | 'production';

const PROFILES: readonly Profile[] = ['development', 'preview', 'production'];

/**
 * DEC-02 (name and package check) is still open, so the final application ID is not chosen.
 * Google Play refuses `com.example` IDs, so this placeholder can never reach the store by mistake.
 */
const PLACEHOLDER_APPLICATION_ID = 'com.example.jambo.dev';

function readProfile(): Profile {
  const value = process.env.JAMBO_PROFILE ?? 'development';
  if (!PROFILES.includes(value as Profile)) {
    throw new Error(`JAMBO_PROFILE must be one of ${PROFILES.join(', ')}; got "${value}".`);
  }
  return value as Profile;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const profile = readProfile();
  const applicationId = PLACEHOLDER_APPLICATION_ID;

  if (profile === 'production') {
    // Release guard (blueprint Section 8). Production needs a confirmed ID (DEC-02) and
    // licensed packs (D-01). The pack licence half is enforced by content/pipeline/verify-packs.ts.
    if (applicationId === PLACEHOLDER_APPLICATION_ID) {
      throw new Error(
        'Production builds are blocked: DEC-02 has not confirmed the application ID. ' +
          'Use JAMBO_PROFILE=development or preview.',
      );
    }
  }

  return {
    ...config,
    name: 'Jambo Bible',
    slug: 'jambo',
    version: '0.1.0',
    scheme: 'jambo',
    platforms: ['android'],
    userInterfaceStyle: 'automatic',
    android: {
      package: applicationId,
      allowBackup: false,
      blockedPermissions: [
        // REM-009: exact alarms are never requested.
        'android.permission.SCHEDULE_EXACT_ALARM',
        'android.permission.USE_EXACT_ALARM',
        // Added by the Expo template; Jambo keeps packs and user.db in app-private storage
        // and uses no vibration (Phase 3, Motion). Found by the release manifest audit.
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.VIBRATE',
      ],
    },
    plugins: [
      'expo-router',
      'expo-asset',
      'expo-sqlite',
      [
        'expo-font',
        {
          fonts: [
            './assets/fonts/Literata-Regular.ttf',
            './assets/fonts/Literata-Italic.ttf',
            './assets/fonts/Literata-SemiBold.ttf',
            './assets/fonts/Inter-Regular.ttf',
            './assets/fonts/Inter-Medium.ttf',
            './assets/fonts/Inter-SemiBold.ttf',
          ],
        },
      ],
      'expo-status-bar',
      // DEC-17 (minimum Android version) is open: Expo's default floor stays until it is decided.
      ['expo-build-properties', { android: {} }],
      './plugins/with-backup-rules.js',
      './plugins/with-release-permissions.js',
    ],
    experiments: { typedRoutes: true },
    extra: { profile },
  };
};
