import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseDb } from '../config/firebase';
import { sanitizeCustomUrl } from '../domain/urlSanitizer';
import { makeEntryId, type EntryStatus, type LibraryEntry } from '../types/library';
import type { MediaType } from '../types/media';

interface FirestoreEntryDoc {
  anilistId: number;
  type: MediaType;
  status: EntryStatus;
  progress: number;
  isFavorite: boolean;
  customUrl: string | null;
  updatedAt?: Timestamp | null;
}

export interface UpsertEntryInput {
  anilistId: number;
  type: MediaType;
  status: EntryStatus;
  progress: number;
  isFavorite: boolean;
  customUrl: string | null;
}

export function subscribeToUserLibrary(
  userId: string,
  onUpdate: (entries: LibraryEntry[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) {
    onUpdate([]);
    return () => undefined;
  }

  const entriesRef = collection(db, 'users', userId, 'entries');
  return onSnapshot(
    entriesRef,
    (snapshot) => {
      const items: LibraryEntry[] = snapshot.docs.map((snap) => {
        const data = snap.data() as FirestoreEntryDoc;
        return {
          id: snap.id,
          anilistId: data.anilistId,
          type: data.type,
          status: data.status,
          progress: data.progress,
          isFavorite: Boolean(data.isFavorite),
          customUrl: data.customUrl ?? null,
          updatedAt: data.updatedAt?.toMillis() ?? Date.now(),
        };
      });
      onUpdate(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function upsertLibraryEntry(
  userId: string,
  input: UpsertEntryInput
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firebase não configurado.');
  }

  const sanitized = sanitizeCustomUrl(input.customUrl);
  if (!sanitized.valid) {
    throw new Error(sanitized.error ?? 'URL personalizada inválida.');
  }

  const entryId = makeEntryId(input.type, input.anilistId);
  const entryRef = doc(db, 'users', userId, 'entries', entryId);

  await setDoc(entryRef, {
    anilistId: Math.floor(input.anilistId),
    type: input.type,
    status: input.status,
    progress: Math.max(0, Math.floor(input.progress)),
    isFavorite: Boolean(input.isFavorite),
    customUrl: sanitized.url,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteLibraryEntry(userId: string, entryId: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firebase não configurado.');
  }
  await deleteDoc(doc(db, 'users', userId, 'entries', entryId));
}

export async function savePushSubscriptionDoc(
  userId: string,
  subId: string,
  payload: { endpoint: string; keys: { p256dh: string; auth: string }; enabled: boolean }
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firebase não configurado.');
  }

  await setDoc(doc(db, 'users', userId, 'pushSubscriptions', subId), {
    endpoint: payload.endpoint,
    keys: {
      p256dh: payload.keys.p256dh,
      auth: payload.keys.auth,
    },
    enabled: payload.enabled,
    updatedAt: serverTimestamp(),
  });

  await setDoc(
    doc(db, 'users', userId),
    {
      notificationsEnabled: payload.enabled,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function removePushSubscriptionDoc(userId: string, subId: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await deleteDoc(doc(db, 'users', userId, 'pushSubscriptions', subId));
}
