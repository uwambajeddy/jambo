// Builds the APK for phone runs (M1, M2b): the preview profile in release mode, so JavaScript
// is minified Hermes bytecode as in a store build, with the synthetic fixture packs, the
// benchmark screen and the start-up markers. Production builds stay blocked (DEC-02, D-01).
// It is signed with the template's debug key: for test phones only, never for distribution.
//
//   node scripts/build-phone-apk.ts                  arm64-v8a (most phones)
//   node scripts/build-phone-apk.ts --abi armeabi-v7a  for a phone with a 32-bit system
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { androidSdk, argValue, root, run, windows } from './proc.ts';

const ABIS = ['arm64-v8a', 'armeabi-v7a', 'x86_64'];
const abi = argValue('abi') ?? 'arm64-v8a';
if (!ABIS.includes(abi)) {
  console.error(`--abi must be one of ${ABIS.join(', ')}`);
  process.exit(1);
}

const android = path.join(root, 'android');
const env = { JAMBO_PROFILE: 'preview', CI: '1', EXPO_NO_TELEMETRY: '1' };

/**
 * Windows only: React Native's native builds exceed 260-character paths, which the ninja in the
 * SDK's default CMake 3.22.1 cannot open. CMake 3.31 or later from the SDK bundles a ninja that
 * can. This points Gradle at the newest one installed; it downloads nothing.
 */
function pointAtNewCmake(): void {
  const sdk = androidSdk();
  const cmakeRoot = path.join(sdk, 'cmake');
  const versions = fs.existsSync(cmakeRoot) ? fs.readdirSync(cmakeRoot) : [];
  const usable = versions
    .map((v) => ({ v, parts: v.split('.').map(Number) }))
    .filter(({ parts: [major = 0, minor = 0] }) => major > 3 || (major === 3 && minor >= 31))
    .sort((a, b) => {
      for (let i = 0; i < 3; i++) {
        const d = (b.parts[i] ?? 0) - (a.parts[i] ?? 0);
        if (d !== 0) return d;
      }
      return 0;
    });
  const chosen = usable[0];
  if (!chosen) {
    console.warn(
      'warning: no Android SDK CMake 3.31 or later found; the native build may fail on long paths.',
    );
    return;
  }
  const slash = (p: string) => p.split(path.sep).join('/');
  const props = [`sdk.dir=${slash(sdk)}`, `cmake.dir=${slash(path.join(cmakeRoot, chosen.v))}`];
  fs.writeFileSync(path.join(android, 'local.properties'), `${props.join('\n')}\n`);
  console.log(`local.properties: CMake ${chosen.v}`);
}

run('npm', ['run', 'prepare:app'], root);
run('npx', ['expo', 'prebuild', '--platform', 'android', '--clean', '--no-install'], root, env);
if (windows) pointAtNewCmake();
const gradlew = path.join(android, windows ? 'gradlew.bat' : 'gradlew');
run(
  windows ? `"${gradlew}"` : gradlew,
  [':app:assembleRelease', `-PreactNativeArchitectures=${abi}`, '--console=plain'],
  android,
  env,
);

const built = path.join(android, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const outDir = path.join(root, 'build', 'phone');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `jambo-preview-${abi}.apk`);
fs.copyFileSync(built, out);
const bytes = fs.statSync(out).size;
const sha256 = createHash('sha256').update(fs.readFileSync(out)).digest('hex');
console.log(`APK: ${path.relative(root, out)} (${bytes} bytes, SHA-256 ${sha256})`);
