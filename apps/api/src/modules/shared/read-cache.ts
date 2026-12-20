import type { Database } from "../../db/client";

/** Bounded, process-local observations; an invalidation during a read detaches the old promise. */
export function readCache<T>(capacity: number) {
  let databases = new WeakMap<Database, Map<string, { until: number; value: Promise<T> }>>();
  return {
    clear() {
      databases = new WeakMap();
    },
    get(db: Database, key: string, load: () => Promise<T>) {
      const entries = databases.get(db) ?? new Map<string, { until: number; value: Promise<T> }>();
      databases.set(db, entries);
      const entry = entries.get(key);
      if (entry && entry.until > Date.now()) return entry.value;
      entries.delete(key);
      if (entries.size >= capacity) entries.delete(entries.keys().next().value!);
      const value = load().catch((error: unknown) => {
        if (entries.get(key)?.value === value) entries.delete(key);
        throw error;
      });
      entries.set(key, { until: Date.now() + 60_000, value });
      return value;
    },
  };
}
