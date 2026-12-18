import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';

import { DATABASE_DIRECTORY, openExpoDriver } from '../core/db/expoDriver.ts';
import type { OpenPack, PackFileSystem } from '../core/packs/installPack.ts';

/** Installed packs live beside user.db, in the app's private files folder (no backup, D-6). */
export const PACKS_DIR_URI = new Directory(Paths.document, 'SQLite', 'packs').uri;
const PACKS_DIR_PATH = `${DATABASE_DIRECTORY}/packs`;

export function packFileUri(id: string): string {
  return new File(PACKS_DIR_URI, `${id}.db`).uri;
}

/** expo-file-system implementation of the installer's file operations. */
export function createExpoPackFiles(asset: number): PackFileSystem {
  return {
    exists: (uri) => new File(uri).exists,
    async copyBundled(_entry, to) {
      const [loaded] = await Asset.loadAsync(asset);
      if (!loaded?.localUri) throw new Error('the bundled pack has no local file');
      const dir = new Directory(PACKS_DIR_URI);
      if (!dir.exists) dir.create({ intermediates: true });
      const dest = new File(to);
      if (dest.exists) dest.delete();
      await new File(loaded.localUri).copy(dest);
    },
    sha256: (uri) => new File(uri).digest('SHA-256'),
    move: (from, to) => new File(from).moveSync(new File(to)),
    remove: (uri) => {
      const file = new File(uri);
      if (file.exists) file.delete();
    },
  };
}

/** Opens an installed pack by file URI, refusing writes (`query_only`). */
export const openInstalledPack: OpenPack = (uri) => {
  const db = openExpoDriver(new File(uri).name, PACKS_DIR_PATH);
  db.exec('PRAGMA query_only=ON');
  return db;
};
