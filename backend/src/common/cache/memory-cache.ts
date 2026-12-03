export interface CacheEntry<T> {
  value: T;
  storedAt: number;
  expiresAt: number;
}

export class MemoryCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): CacheEntry<T> | null {
    return (this.store.get(key) as CacheEntry<T> | undefined) ?? null;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    const now = Date.now();
    this.store.set(key, {
      value,
      storedAt: now,
      expiresAt: now + Math.max(1, ttlMs),
    });
    this.prune(now);
  }

  get size(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  private prune(now: number): void {
    const maxAgeMs = 24 * 60 * 60 * 1000;
    for (const [key, entry] of this.store) {
      if (now - entry.storedAt > maxAgeMs) {
        this.store.delete(key);
      }
    }
  }
}
