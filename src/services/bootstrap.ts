import { randomUUID } from 'expo-crypto';

import { ChangeFeed } from '../core/db/changeLog.ts';
import type { SqlDriver } from '../core/db/driver.ts';
import { DATABASE_DIRECTORY, openExpoDriver } from '../core/db/expoDriver.ts';
import type { RepoContext } from '../core/db/repositories/context.ts';
import { createSavedItemsRepository } from '../core/db/repositories/savedItems.ts';
import { createSettingsRepository } from '../core/db/repositories/settings.ts';
import { backupInto, prepareUserDb, upgradeBackupName } from '../core/db/userDb.ts';
import { ensurePackInstalled, type PackInstallResult } from '../core/packs/installPack.ts';
import type { Profile } from '../core/profile.ts';
import { APP_PROFILE, buildProfile } from './appProfile.ts';
import { bundledPacks, PRIMARY_PACK_ID } from './bundledPacks.ts';
import { createExpoPackFiles, openInstalledPack, packFileUri } from './expoPackFiles.ts';
import { mark } from './marks.ts';

export { buildProfile };

export interface InstalledPack {
  readonly result: PackInstallResult;
  /** Opens the pack read-only; the caller closes it. Undefined if install failed. */
  readonly open: (() => SqlDriver) | undefined;
}

/** Milliseconds spent in start-up, for the M1 and M2b phone runs (NFR-001, NFR-004). */
export interface BootTimings {
  readonly userDbMs: number;
  readonly packsMs: number;
  readonly totalMs: number;
}

export interface AppServices {
  readonly profile: Profile;
  readonly userDb: SqlDriver;
  readonly feed: ChangeFeed;
  readonly settings: ReturnType<typeof createSettingsRepository>;
  readonly savedItems: ReturnType<typeof createSavedItemsRepository>;
  /** Every bundled pack, in manifest order. */
  readonly packs: readonly InstalledPack[];
  /** The reader's default pack. */
  readonly pack: PackInstallResult;
  readonly openPack: (() => SqlDriver) | undefined;
  readonly boot: BootTimings;
}

/** Opens user.db (P4-03 settings, migrations with a backup first) and installs the bundled packs. */
export async function startApp(): Promise<AppServices> {
  const now = () => performance.now();
  const t0 = now();
  const profile = APP_PROFILE;
  const userDb = openExpoDriver('user.db');
  prepareUserDb(userDb, {
    beforeUpgrade: (from) => backupInto(userDb, `${DATABASE_DIRECTORY}/${upgradeBackupName(from)}`),
  });
  const t1 = now();

  const feed = new ChangeFeed();
  const ctx: RepoContext = {
    db: userDb,
    feed,
    now: () => new Date().toISOString(),
    newId: randomUUID,
  };

  const packs: InstalledPack[] = [];
  for (const { entry, asset } of bundledPacks()) {
    const uri = packFileUri(entry.id);
    const result = await ensurePackInstalled(
      entry,
      uri,
      createExpoPackFiles(asset),
      openInstalledPack,
      profile,
      { now },
    );
    packs.push({
      result,
      open: result.status === 'failed' ? undefined : () => openInstalledPack(uri),
    });
  }
  const t2 = now();

  const primary = packs.find((p) => p.result.id === PRIMARY_PACK_ID) ?? packs[0];
  if (!primary) throw new Error('this build bundles no content pack');
  const boot: BootTimings = { userDbMs: t1 - t0, packsMs: t2 - t1, totalMs: t2 - t0 };
  mark('boot', {
    ...boot,
    packs: packs.map(({ result }) => ({
      id: result.id,
      status: result.status,
      repaired: result.status === 'installed' ? result.repaired : undefined,
      timings: result.timings,
    })),
  });

  return {
    profile,
    userDb,
    feed,
    settings: createSettingsRepository(ctx),
    savedItems: createSavedItemsRepository(ctx),
    packs,
    pack: primary.result,
    openPack: primary.open,
    boot,
  };
}
