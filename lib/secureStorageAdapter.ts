import * as SecureStore from 'expo-secure-store';

/**
 * Supabase session-storage adapter backed by expo-secure-store (encrypted
 * Keychain / Keystore) instead of AsyncStorage — session tokens are sensitive
 * and must not sit in plaintext (see project security rules).
 *
 * SecureStore caps a single value at ~2KB, but Supabase sessions can be larger,
 * so values are transparently split into numbered chunks:
 *   <key>        -> chunk count (e.g. "3")
 *   <key>.0..n   -> the JSON payload split into <=1800 byte pieces
 */
const CHUNK_SIZE = 1800;

// SecureStore keys must match [A-Za-z0-9._-]. Supabase keys already comply,
// but normalize defensively so an unexpected key can never throw.
function safeKey(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, '_');
}

async function getChunkCount(key: string): Promise<number> {
  const raw = await SecureStore.getItemAsync(key);
  if (raw == null) return 0;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

async function clearChunks(key: string, count: number): Promise<void> {
  const deletions: Promise<void>[] = [SecureStore.deleteItemAsync(key)];
  for (let i = 0; i < count; i += 1) {
    deletions.push(SecureStore.deleteItemAsync(`${key}.${i}`));
  }
  await Promise.all(deletions);
}

export const SecureStorageAdapter = {
  async getItem(rawKey: string): Promise<string | null> {
    const key = safeKey(rawKey);
    const count = await getChunkCount(key);
    if (count === 0) return null;

    const parts = await Promise.all(
      Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)),
    );
    // A missing chunk means corrupted state — treat as absent.
    if (parts.some((p) => p == null)) return null;
    return parts.join('');
  },

  async setItem(rawKey: string, value: string): Promise<void> {
    const key = safeKey(rawKey);
    const previousCount = await getChunkCount(key);

    const chunks: string[] = [];
    for (let i = 0; i < value.length; i += CHUNK_SIZE) {
      chunks.push(value.slice(i, i + CHUNK_SIZE));
    }

    await Promise.all(
      chunks.map((chunk, i) => SecureStore.setItemAsync(`${key}.${i}`, chunk)),
    );
    await SecureStore.setItemAsync(key, String(chunks.length));

    // Remove any stale chunks left over from a previously larger value.
    if (previousCount > chunks.length) {
      const stale: Promise<void>[] = [];
      for (let i = chunks.length; i < previousCount; i += 1) {
        stale.push(SecureStore.deleteItemAsync(`${key}.${i}`));
      }
      await Promise.all(stale);
    }
  },

  async removeItem(rawKey: string): Promise<void> {
    const key = safeKey(rawKey);
    const count = await getChunkCount(key);
    await clearChunks(key, count);
  },
};
