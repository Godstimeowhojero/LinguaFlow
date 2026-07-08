import { File, Paths } from 'expo-file-system';

/**
 * Structural storage adapter for @tanstack/query-async-storage-persister,
 * backed by a single JSON file via expo-file-system instead of
 * @react-native-async-storage/async-storage — this repo deliberately never
 * introduced that package, and the persister's `storage` param only needs
 * getItem/setItem/removeItem (sync or async both satisfy it). Uses
 * Paths.document (not Paths.cache) since this must survive OS cache
 * eviction — losing it while offline means blank screens, not just a
 * cold refetch.
 *
 * The File is constructed lazily inside each method (not as a module-level
 * constant) because expo-file-system's File/Directory constructors call a
 * native-only validatePath() that doesn't exist on web — even though this
 * storage is only ever used natively (see AppProviders in app/_layout.tsx),
 * a module-level `new File(...)` would run at import time on every platform
 * and crash the web bundle before that platform check is ever reached.
 */
function persistFile(): File {
  return new File(Paths.document, 'query-cache.json');
}

export const filePersistStorage = {
  getItem(): string | null {
    const file = persistFile();
    return file.exists ? file.textSync() : null;
  },
  setItem(_key: string, value: string): void {
    const file = persistFile();
    if (!file.exists) file.create();
    file.write(value);
  },
  removeItem(): void {
    const file = persistFile();
    if (file.exists) file.delete();
  },
};
