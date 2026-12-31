const MAX_ENTRIES = 100;

type Entry<T> = { value: Promise<T>; expiresAt: number };

export function createCache<T>(ttl: number) {
  const entries = new Map<string, Entry<T>>();

  return (key: string, load: () => Promise<T>): Promise<T> => {
    const hit = entries.get(key);
    if (hit && hit.expiresAt > Date.now()) return hit.value;

    const entry = { value: load(), expiresAt: Date.now() + ttl };
    entries.delete(key);
    entries.set(key, entry);
    if (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value!);

    entry.value.catch(() => {
      if (entries.get(key) === entry) entries.delete(key);
    });
    return entry.value;
  };
}
