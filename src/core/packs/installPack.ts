import type { SqlDriver } from '../db/driver.ts';
import type { Profile } from '../profile.ts';
import { licencePolicyError } from './licencePolicy.ts';
import { PACK_SCHEMA_VERSION, REQUIRED_META_KEYS, type PackManifestEntry } from './packSchema.ts';

/** File operations the installer needs; expo-file-system in the app, node:fs in tests. */
export interface PackFileSystem {
  exists(path: string): boolean;
  /** Copies the pack shipped with the app to `to`, replacing any file there. */
  copyBundled(entry: PackManifestEntry, to: string): Promise<void>;
  /** Hex SHA-256 of the file, read in chunks. */
  sha256(path: string): Promise<string>;
  move(from: string, to: string): void;
  remove(path: string): void;
}

/** Opens a pack file read-only (`query_only`), or throws. */
export type OpenPack = (path: string) => SqlDriver;

export type PackInstallResult =
  | { status: 'installed' | 'already-installed'; id: string }
  | { status: 'failed'; id: string; errors: string[] };

/**
 * Checks an open pack against its manifest entry: integrity, format and licence policy.
 * `full` adds quick_check, which reads every page; run it after a copy, not on every launch.
 */
export function verifyOpenPack(
  db: SqlDriver,
  entry: PackManifestEntry,
  profile: Profile,
  options: { full: boolean },
): string[] {
  const errors: string[] = [];
  if (options.full) {
    const check = db.get<{ quick_check: string }>('PRAGMA quick_check');
    if (check?.quick_check !== 'ok') errors.push('quick_check failed');
  }
  const rows = db.all<{ key: string; value: string }>('SELECT key, value FROM pack_meta');
  const meta = new Map(rows.map((r) => [r.key, r.value]));
  for (const key of REQUIRED_META_KEYS) if (!meta.has(key)) errors.push(`pack_meta lacks ${key}`);
  if (meta.get('schema_version') !== String(PACK_SCHEMA_VERSION)) {
    errors.push('unsupported schema_version');
  }
  if (meta.get('translation_id') !== entry.id) errors.push('translation_id does not match');
  const licence = meta.get('licence') ?? '';
  if (licence !== entry.licence) errors.push('licence does not match the manifest');
  const policy = licencePolicyError(profile, licence);
  if (policy) errors.push(policy);
  return errors;
}

function check(
  open: OpenPack,
  path: string,
  entry: PackManifestEntry,
  profile: Profile,
  full: boolean,
) {
  let db: SqlDriver | undefined;
  try {
    db = open(path);
    return verifyOpenPack(db, entry, profile, { full });
  } catch (error) {
    return [`pack did not open: ${error instanceof Error ? error.message : String(error)}`];
  } finally {
    db?.close();
  }
}

/**
 * Makes sure the bundled pack is installed and sound (blueprint Section 4, PACK-001).
 * A new copy goes to `<dest>.partial`, is hashed and checked in full, and only then moved into
 * place, so a half-written or tampered file is never opened as a pack.
 */
export async function ensurePackInstalled(
  entry: PackManifestEntry,
  dest: string,
  fs: PackFileSystem,
  open: OpenPack,
  profile: Profile,
): Promise<PackInstallResult> {
  const policy = licencePolicyError(profile, entry.licence);
  if (policy) return { status: 'failed', id: entry.id, errors: [policy] };

  if (fs.exists(dest)) {
    const errors = check(open, dest, entry, profile, false);
    if (errors.length === 0) return { status: 'already-installed', id: entry.id };
    fs.remove(dest);
  }

  const partial = `${dest}.partial`;
  if (fs.exists(partial)) fs.remove(partial);
  await fs.copyBundled(entry, partial);

  const errors: string[] = [];
  const digest = await fs.sha256(partial);
  if (digest !== entry.sha256) {
    errors.push('SHA-256 does not match the manifest');
  } else {
    errors.push(...check(open, partial, entry, profile, true));
  }
  if (errors.length > 0) {
    fs.remove(partial);
    return { status: 'failed', id: entry.id, errors };
  }
  fs.move(partial, dest);
  return { status: 'installed', id: entry.id };
}
