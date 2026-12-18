// Audit of a merged release AndroidManifest.xml (blueprint Section 8, M2a "Release audit").
// Pure string checks, so the rules are unit-tested without a Gradle build.

export interface PermissionPolicy {
  readonly removeInRelease: readonly { name: string; why: string }[];
  readonly neverAllowed: readonly string[];
  readonly allowInRelease: readonly string[];
}

export interface ReleaseAuditInput {
  /** The merged manifest of the release variant. */
  readonly manifest: string;
  /** XML resources by name (res/xml/<name>.xml), for the backup rules the manifest points to. */
  readonly xmlResources: Readonly<Record<string, string>>;
  readonly policy: PermissionPolicy;
  readonly applicationId: string;
}

const BACKUP_DOMAINS = ['root', 'file', 'database', 'sharedpref', 'external'] as const;

/** Read first (P1) needs these service bindings; none may appear in a P0 build (RF-002). */
const READ_FIRST_BINDINGS = [
  'android.permission.BIND_ACCESSIBILITY_SERVICE',
  'android.permission.BIND_DEVICE_ADMIN',
  'android.permission.BIND_VPN_SERVICE',
];

function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`android:${name}\\s*=\\s*"([^"]*)"`).exec(tag);
  return m?.[1];
}

export function requestedPermissions(manifest: string): string[] {
  const tags = manifest.match(/<uses-permission(?:-sdk-23)?\b[^>]*>/g) ?? [];
  return tags.map((t) => attr(t, 'name')).filter((n): n is string => n !== undefined);
}

function excludesEveryDomain(section: string): boolean {
  if (/<include\b/.test(section)) return false;
  return BACKUP_DOMAINS.every((d) =>
    new RegExp(`<exclude\\s+domain="${d}"\\s+path="\\."\\s*/>`).test(section),
  );
}

function resourceName(ref: string | undefined): string | undefined {
  return ref?.startsWith('@xml/') ? ref.slice('@xml/'.length) : undefined;
}

export function auditReleaseManifest(input: ReleaseAuditInput): string[] {
  const { manifest, xmlResources, policy, applicationId } = input;
  const errors: string[] = [];

  const application = /<application\b[^>]*>/.exec(manifest)?.[0];
  if (!application) return ['no <application> element in the merged manifest'];

  if (attr(application, 'allowBackup') !== 'false') errors.push('allowBackup is not false');

  const extraction = resourceName(attr(application, 'dataExtractionRules'));
  const extractionXml = extraction ? xmlResources[extraction] : undefined;
  if (!extractionXml) {
    errors.push('dataExtractionRules is missing or its file was not found');
  } else {
    for (const part of ['cloud-backup', 'device-transfer']) {
      const section = new RegExp(`<${part}\\b[^>]*>([\\s\\S]*?)</${part}>`).exec(
        extractionXml,
      )?.[1];
      if (!section || !excludesEveryDomain(section)) {
        errors.push(`data extraction rules: <${part}> does not exclude every domain`);
      }
    }
  }

  const legacy = resourceName(attr(application, 'fullBackupContent'));
  const legacyXml = legacy ? xmlResources[legacy] : undefined;
  if (!legacyXml) {
    errors.push('fullBackupContent is missing or its file was not found');
  } else if (!excludesEveryDomain(legacyXml)) {
    errors.push('full backup content does not exclude every domain');
  }

  const allowed = new Set(
    policy.allowInRelease.map((p) => p.replace('${applicationId}', applicationId)),
  );
  const never = new Set(policy.neverAllowed);
  for (const permission of requestedPermissions(manifest)) {
    if (permission === 'android.permission.INTERNET') {
      errors.push('INTERNET is requested (DEC-12: no INTERNET in release)');
    } else if (never.has(permission)) {
      errors.push(`${permission} is never allowed in a P0 release`);
    } else if (!allowed.has(permission)) {
      errors.push(
        `${permission} is not on the release allow-list (plugins/release-permissions.json)`,
      );
    }
  }

  for (const binding of READ_FIRST_BINDINGS) {
    if (manifest.includes(`android:permission="${binding}"`)) {
      errors.push(`a component binds ${binding}: Read first code must not enter P0`);
    }
  }
  return errors;
}
