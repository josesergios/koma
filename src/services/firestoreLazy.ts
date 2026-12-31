/**
 * Lazy facade over `firestore.ts`: the heavy `firebase/firestore` bundle is only
 * downloaded once a signed-in user actually needs cloud data.
 */
import type { LibraryEntry } from '../types/library';
import type { CloudUserPreferences, UpsertEntryInput } from './firestore';

export type { CloudUserPreferences, UpsertEntryInput } from './firestore';

const load = () => import('./firestore');

function lazySubscribe(start: (m: Awaited<ReturnType<typeof load>>) => () => void): () => void {
  let cancelled = false;
  let unsubscribe: (() => void) | null = null;
  void load()
    .then((m) => {
      if (cancelled) return;
      unsubscribe = start(m);
    })
    .catch(() => undefined);
  return () => {
    cancelled = true;
    unsubscribe?.();
  };
}

export function subscribeToUserLibrary(
  userId: string,
  onUpdate: (entries: LibraryEntry[]) => void,
  onError?: (error: Error) => void
): () => void {
  let cancelled = false;
  const stop = lazySubscribe((m) => m.subscribeToUserLibrary(userId, onUpdate, onError));
  void load().catch((err: unknown) => {
    if (!cancelled) onError?.(err instanceof Error ? err : new Error('Falha ao carregar a nuvem.'));
  });
  return () => {
    cancelled = true;
    stop();
  };
}

export function subscribeToUserPreferences(
  userId: string,
  onUpdate: (prefs: Partial<CloudUserPreferences>) => void
): () => void {
  return lazySubscribe((m) => m.subscribeToUserPreferences(userId, onUpdate));
}

export async function upsertLibraryEntry(userId: string, input: UpsertEntryInput): Promise<void> {
  return (await load()).upsertLibraryEntry(userId, input);
}

export async function deleteLibraryEntry(userId: string, entryId: string): Promise<void> {
  return (await load()).deleteLibraryEntry(userId, entryId);
}

export async function saveUserPreferences(
  userId: string,
  preferences: CloudUserPreferences
): Promise<void> {
  return (await load()).saveUserPreferences(userId, preferences);
}

export async function savePushSubscriptionDoc(
  userId: string,
  subId: string,
  payload: { endpoint: string; keys: { p256dh: string; auth: string }; enabled: boolean }
): Promise<void> {
  return (await load()).savePushSubscriptionDoc(userId, subId, payload);
}

export async function removePushSubscriptionDoc(userId: string, subId: string): Promise<void> {
  return (await load()).removePushSubscriptionDoc(userId, subId);
}
