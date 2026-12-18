import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  auditReleaseManifest,
  requestedPermissions,
  type PermissionPolicy,
} from './releaseAudit.ts';

const root = path.resolve(import.meta.dirname, '..');
const policy = JSON.parse(
  fs.readFileSync(path.join(root, 'plugins', 'release-permissions.json'), 'utf8'),
) as PermissionPolicy;
const xmlResources = {
  data_extraction_rules: fs.readFileSync(
    path.join(root, 'plugins', 'backup-rules', 'data_extraction_rules.xml'),
    'utf8',
  ),
  backup_rules: fs.readFileSync(
    path.join(root, 'plugins', 'backup-rules', 'backup_rules.xml'),
    'utf8',
  ),
};
const applicationId = 'com.example.jambo.dev';

function manifest({
  permissions = [`${applicationId}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`],
  application = 'android:allowBackup="false" android:dataExtractionRules="@xml/data_extraction_rules" android:fullBackupContent="@xml/backup_rules"',
  extra = '',
}: { permissions?: string[]; application?: string; extra?: string } = {}) {
  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="${applicationId}">
${permissions.map((p) => `    <uses-permission android:name="${p}" />`).join('\n')}
    <application android:name=".MainApplication" ${application}>
${extra}
    </application>
</manifest>`;
}

const audit = (m: string, resources: Record<string, string> = xmlResources) =>
  auditReleaseManifest({ manifest: m, xmlResources: resources, policy, applicationId });

test('the expected release manifest passes', () => {
  assert.deepEqual(audit(manifest()), []);
});

test('INTERNET in release fails (DEC-12)', () => {
  const errors = audit(manifest({ permissions: ['android.permission.INTERNET'] }));
  assert.deepEqual(errors, ['INTERNET is requested (DEC-12: no INTERNET in release)']);
});

test('never-allowed and unlisted permissions fail', () => {
  const errors = audit(
    manifest({
      permissions: ['android.permission.SCHEDULE_EXACT_ALARM', 'android.permission.CAMERA'],
    }),
  );
  assert.equal(errors.length, 2);
  assert.match(errors[0] ?? '', /SCHEDULE_EXACT_ALARM is never allowed/);
  assert.match(errors[1] ?? '', /CAMERA is not on the release allow-list/);
});

test('backup switched on, or rules that let a domain through, fail', () => {
  assert.ok(
    audit(
      manifest({
        application:
          'android:allowBackup="true" android:dataExtractionRules="@xml/data_extraction_rules" android:fullBackupContent="@xml/backup_rules"',
      }),
    ).includes('allowBackup is not false'),
  );
  const weakened = {
    ...xmlResources,
    data_extraction_rules: xmlResources.data_extraction_rules.replace(
      /<device-transfer>[\s\S]*<\/device-transfer>/,
      '<device-transfer><exclude domain="file" path="." /></device-transfer>',
    ),
  };
  assert.deepEqual(audit(manifest(), weakened), [
    'data extraction rules: <device-transfer> does not exclude every domain',
  ]);
  const missing = audit(manifest({ application: 'android:allowBackup="false"' }));
  assert.equal(missing.length, 2);
});

test('a Read first service binding fails', () => {
  const errors = audit(
    manifest({
      extra:
        '<service android:name=".Guard" android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE" />',
    }),
  );
  assert.deepEqual(errors, [
    'a component binds android.permission.BIND_ACCESSIBILITY_SERVICE: Read first code must not enter P0',
  ]);
});

test('uses-permission-sdk-23 entries are counted', () => {
  const m = manifest().replace(
    '<application',
    '<uses-permission-sdk-23 android:name="android.permission.QUERY_ALL_PACKAGES" />\n    <application',
  );
  assert.ok(requestedPermissions(m).includes('android.permission.QUERY_ALL_PACKAGES'));
  assert.equal(audit(m).length, 1);
});
