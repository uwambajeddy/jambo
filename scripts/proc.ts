// Small process helpers shared by the build and phone scripts.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const root = path.resolve(import.meta.dirname, '..');
export const windows = process.platform === 'win32';

/** Runs a command with inherited output; exits the script if it fails. */
export function run(
  command: string,
  args: string[],
  cwd: string,
  env: Record<string, string> = {},
) {
  const line = [command, ...args].join(' ');
  console.log(`> ${line}`);
  const options = { cwd, stdio: 'inherit' as const, env: { ...process.env, ...env } };
  // Windows runs npx, npm and gradlew.bat through the shell; the arguments are fixed strings.
  const result = windows
    ? spawnSync(line, { ...options, shell: true })
    : spawnSync(command, args, options);
  if (result.status !== 0) {
    console.error(`${command} failed with exit code ${result.status}`);
    process.exit(1);
  }
}

/** The value after `--name`, if given. */
export function argValue(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

export function androidSdk(): string {
  const sdk =
    process.env.ANDROID_HOME ??
    process.env.ANDROID_SDK_ROOT ??
    (process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk') : '');
  if (!sdk || !fs.existsSync(sdk)) {
    throw new Error('Android SDK not found: set ANDROID_HOME.');
  }
  return sdk;
}
