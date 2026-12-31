import type { MediaMetadata } from '../types/media';

export const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const CACHE_STORAGE_KEY = 'koma:media-cache:v6';

interface CacheRecord {
  data: MediaMetadata;
  cachedAt: number;
}

type CacheStore = Record<string, CacheRecord>;

function readStore(storage: Storage): CacheStore {
  try {
    const raw = storage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as CacheStore;
  } catch {
    return {};
  }
}

function writeStore(storage: Storage, store: CacheStore): void {
  try {
    storage.setItem(CACHE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore QuotaExceededError or private browsing storage restrictions
  }
}

export function getCachedMediaMap(
  ids: number[],
  options: { now?: number; allowStale?: boolean; storage?: Storage } = {}
): { hits: Map<number, MediaMetadata>; missingIds: number[] } {
  const storage = options.storage ?? globalThis.localStorage;
  const now = options.now ?? Date.now();
  const allowStale = options.allowStale ?? false;

  const hits = new Map<number, MediaMetadata>();
  const missingIds: number[] = [];

  if (!storage) {
    return { hits, missingIds: [...new Set(ids)] };
  }

  const store = readStore(storage);
  const uniqueIds = [...new Set(ids)];

  for (const id of uniqueIds) {
    const record = store[String(id)];
    if (!record || !record.data) {
      missingIds.push(id);
      continue;
    }

    const isFresh = now - record.cachedAt < CACHE_TTL_MS;
    if (isFresh || allowStale) {
      hits.set(id, record.data);
    } else {
      missingIds.push(id);
    }
  }

  return { hits, missingIds };
}

export function setCachedMediaList(
  items: MediaMetadata[],
  options: { now?: number; storage?: Storage } = {}
): void {
  const storage = options.storage ?? globalThis.localStorage;
  if (!storage || items.length === 0) return;

  const now = options.now ?? Date.now();
  const store = readStore(storage);

  for (const item of items) {
    store[String(item.id)] = {
      data: item,
      cachedAt: now,
    };
  }

  writeStore(storage, store);
}

export function clearMediaCache(storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.removeItem(CACHE_STORAGE_KEY);
  } catch {
    // noop
  }
}
