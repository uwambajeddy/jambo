// Release manifest check (blueprint M2a "Release audit"). Generates the native project with
// `expo prebuild`, runs Gradle's release manifest merge, then audits the merged manifest.
// Needs a JDK and the Android SDK. Gradle downloads its dependencies on the first run.
//
//   node scripts/check-release-manifest.ts            prebuild, merge, audit
//   node scripts/check-release-manifest.ts --no-build  audit an existing android/ build
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import {
  auditReleaseManifest,
  requestedPermissions,
  type PermissionPolicy,
} from './releaseAudit.ts';

const root = path.resolve(import.meta.dirname, '..');
const android = path.join(root, 'android');
const windows = process.platform === 'win32';

function run(command: string, args: string[], cwd: string, env: Record<string, string> = {}) {
  const line = [command, ...args].join(' ');
  console.log(`> ${line}`);
  const options = { cwd, stdio: 'inherit' as const, env: { ...process.env, ...env } };
  // Windows runs npx and gradlew.bat through the shell; the arguments are fixed strings above.
  const result = windows
    ? spawnSync(line, { ...options, shell: true })
    : spawnSync(command, args, options);
  if (result.status !== 0) {
    console.error(`${command} failed with exit code ${result.status}`);
    process.exit(1);
  }
}

function findMergedManifest(): string | undefined {
  const base = path.join(android, 'app', 'build', 'intermediates');
  if (!fs.existsSync(base)) return undefined;
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (
        entry.name === 'AndroidManifest.xml' &&
        /merged_manifests?[\\/]release[\\/]/.test(full)
      ) {
        found.push(full);
      }
    }
  };
  walk(base);
  return found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
}

if (!process.argv.includes('--no-build')) {
  // Preview profile: production stays blocked until DEC-02 confirms the application ID.
  const env = { JAMBO_PROFILE: 'preview', CI: '1', EXPO_NO_TELEMETRY: '1' };
  // Gradle bundles the JavaScript on the way to the release manifest, and the bundle imports
  // build/packs/manifest.json, so the fixture packs must exist first (a clean clone has none).
  run('npm', ['run', 'packs:build'], root);
  run('npx', ['expo', 'prebuild', '--platform', 'android', '--clean', '--no-install'], root, env);
  const gradlew = path.join(android, windows ? 'gradlew.bat' : 'gradlew');
  run(
    windows ? `"${gradlew}"` : gradlew,
    [':app:processReleaseMainManifest', '--console=plain'],
    android,
    env,
  );
}

const mergedPath = findMergedManifest();
if (!mergedPath) {
  console.error('No merged release manifest found under android/app/build/intermediates.');
  process.exit(1);
}
const manifest = fs.readFileSync(mergedPath, 'utf8');
const applicationId = /package="([^"]+)"/.exec(manifest)?.[1] ?? '';
const xmlDir = path.join(android, 'app', 'src', 'main', 'res', 'xml');
const xmlResources: Record<string, string> = {};
if (fs.existsSync(xmlDir)) {
  for (const file of fs.readdirSync(xmlDir)) {
    if (file.endsWith('.xml'))
      xmlResources[file.slice(0, -4)] = fs.readFileSync(path.join(xmlDir, file), 'utf8');
  }
}
const policy = JSON.parse(
  fs.readFileSync(path.join(root, 'plugins', 'release-permissions.json'), 'utf8'),
) as PermissionPolicy;

console.log(`merged manifest: ${path.relative(root, mergedPath)}`);
console.log(`application id: ${applicationId}`);
console.log(`permissions: ${requestedPermissions(manifest).join(', ') || '(none)'}`);
const errors = auditReleaseManifest({ manifest, xmlResources, policy, applicationId });
for (const e of errors) console.error(`FAIL ${e}`);
if (errors.length > 0) process.exit(1);
console.log('Release manifest check passed.');
