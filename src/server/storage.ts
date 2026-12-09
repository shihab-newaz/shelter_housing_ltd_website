/**
 * Where project photos and brochures live: the R2 bucket bound as MEDIA in
 * the app, an in-memory fake in tests.
 */
export interface MediaStorage {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  delete(keys: string[]): Promise<void>;
}

export function r2Storage(bucket: R2Bucket): MediaStorage {
  return {
    async put(key, body, contentType) {
      await bucket.put(key, body, { httpMetadata: { contentType } });
    },
    async delete(keys) {
      if (keys.length > 0) await bucket.delete(keys);
    },
  };
}

export type ErrorLogger = (message: string, error: unknown) => void;

/**
 * Deletes files after the database change that orphaned them has committed.
 * Best effort: a failure is logged and never undoes that change.
 */
export async function deleteQuietly(storage: MediaStorage, keys: (string | null)[], log: ErrorLogger): Promise<void> {
  const present = keys.filter((key): key is string => Boolean(key));
  if (present.length === 0) return;
  try {
    await storage.delete(present);
  } catch (error) {
    log(`Could not delete ${present.length} file(s) from storage: ${present.join(", ")}`, error);
  }
}
