import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';

import { ChangeFeed } from '../core/db/changeLog.ts';
import type { SqlDriver } from '../core/db/driver.ts';
import { DATABASE_DIRECTORY, openExpoDriver } from '../core/db/expoDriver.ts';
import type { RepoContext } from '../core/db/repositories/context.ts';
import { createSavedItemsRepository } from '../core/db/repositories/savedItems.ts';
import { createSettingsRepository } from '../core/db/repositories/settings.ts';
import { backupInto, prepareUserDb, upgradeBackupName } from '../core/db/userDb.ts';
import { ensurePackInstalled, type PackInstallResult } from '../core/packs/installPack.ts';
import { parseProfile, type Profile } from '../core/profile.ts';
import { bundledPack } from './bundledPacks.ts';
import { createExpoPackFiles, openInstalledPack, packFileUri } from './expoPackFiles.ts';

export interface AppServices {
  readonly profile: Profile;
  readonly userDb: SqlDriver;
  readonly feed: ChangeFeed;
  readonly settings: ReturnType<typeof createSettingsRepository>;
  readonly savedItems: ReturnType<typeof createSavedItemsRepository>;
  readonly pack: PackInstallResult;
  /** Opens the installed pack read-only; the caller closes it. Undefined if install failed. */
  readonly openPack: (() => SqlDriver) | undefined;
}

export function buildProfile(): Profile {
  const extra: unknown = Constants.expoConfig?.extra;
  const profile =
    typeof extra === 'object' && extra !== null && 'profile' in extra ? extra.profile : undefined;
  return parseProfile(profile);
}

/** Opens user.db (P4-03 settings, migrations with a backup first) and installs the bundled pack. */
export async function startApp(): Promise<AppServices> {
  const profile = buildProfile();
  const userDb = openExpoDriver('user.db');
  prepareUserDb(userDb, {
    beforeUpgrade: (from) => backupInto(userDb, `${DATABASE_DIRECTORY}/${upgradeBackupName(from)}`),
  });

  const feed = new ChangeFeed();
  const ctx: RepoContext = {
    db: userDb,
    feed,
    now: () => new Date().toISOString(),
    newId: randomUUID,
  };

  const { entry, asset } = bundledPack();
  const uri = packFileUri(entry.id);
  const pack = await ensurePackInstalled(
    entry,
    uri,
    createExpoPackFiles(asset),
    openInstalledPack,
    profile,
  );

  return {
    profile,
    userDb,
    feed,
    settings: createSettingsRepository(ctx),
    savedItems: createSavedItemsRepository(ctx),
    pack,
    openPack: pack.status === 'failed' ? undefined : () => openInstalledPack(uri),
  };
}
