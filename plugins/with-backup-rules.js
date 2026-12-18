// @ts-check
// Turns off Android backup and device transfer for every Jambo storage area (blueprint Section 8,
// DATA-008, DATA-016). The rule files are the ones that passed D-6 on the Android 16 and Android 11
// virtual devices; physical-phone checks (Drive, phone-to-phone, Samsung) are still outstanding.
const fs = require('node:fs');
const path = require('node:path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const RULE_FILES = ['data_extraction_rules.xml', 'backup_rules.xml'];

/** @type {import('expo/config-plugins').ConfigPlugin} */
const withBackupRules = (config) => {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const xmlDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'xml',
      );
      fs.mkdirSync(xmlDir, { recursive: true });
      for (const file of RULE_FILES) {
        fs.copyFileSync(path.join(__dirname, 'backup-rules', file), path.join(xmlDir, file));
      }
      return cfg;
    },
  ]);

  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.$['android:allowBackup'] = 'false';
    app.$['android:dataExtractionRules'] = '@xml/data_extraction_rules';
    app.$['android:fullBackupContent'] = '@xml/backup_rules';
    // Library manifests may declare their own values; ours must win in the merged manifest.
    const replaced = new Set(
      String(app.$['tools:replace'] ?? '')
        .split(',')
        .filter(Boolean),
    );
    for (const attr of [
      'android:allowBackup',
      'android:dataExtractionRules',
      'android:fullBackupContent',
    ]) {
      replaced.add(attr);
    }
    app.$['tools:replace'] = [...replaced].join(',');
    cfg.modResults.manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    return cfg;
  });
};

module.exports = withBackupRules;
