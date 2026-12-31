import { useCallback, useEffect, useState } from 'react';
import {
  deleteLibraryEntry,
  subscribeToUserLibrary,
  upsertLibraryEntry,
  type UpsertEntryInput,
} from '../services/firestore';
import { computeIncrementProgress } from '../domain/entryRules';
import { makeEntryId, type EntryStatus, type LibraryEntry } from '../types/library';
import type { MediaMetadata } from '../types/media';
import { getMediaTotalUnits } from '../types/media';

const LOCAL_DEMO_STORAGE_KEY = 'koma:local-library:v1';

function readLocalEntries(): LibraryEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_DEMO_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LibraryEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLocalEntries(entries: LibraryEntry[]): void {
  try {
    localStorage.setItem(LOCAL_DEMO_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage quota
  }
}

function clearLocalEntries(): void {
  try {
    localStorage.removeItem(LOCAL_DEMO_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function useLibrary(userId: string | null) {
  const [entries, setEntries] = useState<LibraryEntry[]>(() => (userId ? [] : readLocalEntries()));
  const [pendingLocalEntries, setPendingLocalEntries] = useState<LibraryEntry[]>(() =>
    userId ? readLocalEntries() : []
  );
  const [loading, setLoading] = useState<boolean>(Boolean(userId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setEntries(readLocalEntries());
      setPendingLocalEntries([]);
      setLoading(false);
      setError(null);
      return;
    }

    setPendingLocalEntries(readLocalEntries());
    setLoading(true);
    const unsubscribe = subscribeToUserLibrary(
      userId,
      (nextEntries) => {
        setEntries(nextEntries);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [userId]);

  const saveEntry = useCallback(
    async (input: UpsertEntryInput) => {
      if (userId) {
        await upsertLibraryEntry(userId, input);
        return;
      }

      const id = makeEntryId(input.type, input.anilistId);
      setEntries((prev) => {
        const nextEntry: LibraryEntry = {
          id,
          ...input,
          rating: input.rating ?? null,
          notes: input.notes ?? null,
          blurCover: Boolean(input.blurCover),
          updatedAt: Date.now(),
        };
        const exists = prev.some((e) => e.id === id);
        const next = exists ? prev.map((e) => (e.id === id ? nextEntry : e)) : [nextEntry, ...prev];
        writeLocalEntries(next);
        return next;
      });
    },
    [userId]
  );

  const removeEntry = useCallback(
    async (entryId: string) => {
      if (userId) {
        await deleteLibraryEntry(userId, entryId);
        return;
      }

      setEntries((prev) => {
        const next = prev.filter((e) => e.id !== entryId);
        writeLocalEntries(next);
        return next;
      });
    },
    [userId]
  );

  const incrementEntry = useCallback(
    async (entry: LibraryEntry, media: MediaMetadata | null, delta = 1) => {
      const total = getMediaTotalUnits(media);
      const result = computeIncrementProgress(entry, total, delta);
      await saveEntry({
        anilistId: entry.anilistId,
        type: entry.type,
        status: result.status,
        progress: result.progress,
        isFavorite: entry.isFavorite,
        customUrl: entry.customUrl,
        rating: entry.rating ?? null,
        notes: entry.notes ?? null,
        blurCover: Boolean(entry.blurCover),
      });
      return result;
    },
    [saveEntry]
  );

  const toggleFavorite = useCallback(
    async (entry: LibraryEntry) => {
      await saveEntry({
        anilistId: entry.anilistId,
        type: entry.type,
        status: entry.status,
        progress: entry.progress,
        isFavorite: !entry.isFavorite,
        customUrl: entry.customUrl,
        rating: entry.rating ?? null,
        notes: entry.notes ?? null,
        blurCover: Boolean(entry.blurCover),
      });
    },
    [saveEntry]
  );

  const addFromMedia = useCallback(
    async (media: Pick<MediaMetadata, 'id' | 'type'>, status: EntryStatus = 'WATCHING') => {
      await saveEntry({
        anilistId: media.id,
        type: media.type,
        status,
        progress: 0,
        isFavorite: false,
        customUrl: null,
        rating: null,
        notes: null,
        blurCover: false,
      });
    },
    [saveEntry]
  );

  const importEntries = useCallback(
    async (items: UpsertEntryInput[]) => {
      for (const item of items) {
        await saveEntry(item);
      }
    },
    [saveEntry]
  );

  const migrateLocalToCloud = useCallback(async () => {
    if (!userId || pendingLocalEntries.length === 0) return;
    for (const local of pendingLocalEntries) {
      await upsertLibraryEntry(userId, {
        anilistId: local.anilistId,
        type: local.type,
        status: local.status,
        progress: local.progress,
        isFavorite: local.isFavorite,
        customUrl: local.customUrl,
        rating: local.rating ?? null,
        notes: local.notes ?? null,
        blurCover: Boolean(local.blurCover),
      });
    }
    clearLocalEntries();
    setPendingLocalEntries([]);
  }, [userId, pendingLocalEntries]);

  const discardLocalEntries = useCallback(() => {
    clearLocalEntries();
    setPendingLocalEntries([]);
  }, []);

  return {
    entries,
    pendingLocalCount: userId ? pendingLocalEntries.length : 0,
    loading,
    error,
    saveEntry,
    removeEntry,
    incrementEntry,
    toggleFavorite,
    addFromMedia,
    importEntries,
    migrateLocalToCloud,
    discardLocalEntries,
  };
}
