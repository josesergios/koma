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
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getFirebaseApp } from '../config/firebase';
let dbInstance: Firestore | null = null;

function getFirebaseDb(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!dbInstance) {
    dbInstance = getFirestore(app);
  }
  return dbInstance;
}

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
  rating?: number | null;
  notes?: string | null;
  blurCover?: boolean;
  updatedAt?: Timestamp | null;
}

export interface UpsertEntryInput {
  anilistId: number;
  type: MediaType;
  status: EntryStatus;
  progress: number;
  isFavorite: boolean;
  customUrl: string | null;
  rating?: number | null;
  notes?: string | null;
  blurCover?: boolean;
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
          rating: typeof data.rating === 'number' ? data.rating : null,
          notes: typeof data.notes === 'string' ? data.notes : null,
          blurCover: Boolean(data.blurCover),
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

  const cleanRating =
    typeof input.rating === 'number' && Number.isFinite(input.rating)
      ? Math.max(1, Math.min(10, Math.floor(input.rating)))
      : null;
  const cleanNotes =
    typeof input.notes === 'string' && input.notes.trim()
      ? input.notes.trim().slice(0, 500)
      : null;

  const entryId = makeEntryId(input.type, input.anilistId);
  const entryRef = doc(db, 'users', userId, 'entries', entryId);

  await setDoc(entryRef, {
    anilistId: Math.floor(input.anilistId),
    type: input.type,
    status: input.status,
    progress: Math.max(0, Math.floor(input.progress)),
    isFavorite: Boolean(input.isFavorite),
    customUrl: sanitized.url,
    rating: cleanRating,
    notes: cleanNotes,
    blurCover: Boolean(input.blurCover),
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

export interface CloudUserPreferences {
  themeId:
    | 'mono'
    | 'crimson'
    | 'amber'
    | 'midnight'
    | 'light'
    | 'oled'
    | 'matcha'
    | 'amethyst'
    | 'terracotta'
    | 'sakura';
  dynamicColors: boolean;
  blurAdultCovers: boolean;
  libraryLayout: 'grid2' | 'grid3' | 'list';
  titleLanguage: 'romaji' | 'english' | 'native';
  sortBy: 'recent' | 'title' | 'progress' | 'score';
}

export function subscribeToUserPreferences(
  userId: string,
  onUpdate: (prefs: Partial<CloudUserPreferences>) => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) return () => undefined;

  return onSnapshot(
    doc(db, 'users', userId),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as { preferences?: Partial<CloudUserPreferences> };
      if (data.preferences && typeof data.preferences === 'object') {
        onUpdate(data.preferences);
      }
    },
    () => {
      // Ignore transient listener errors for optional preferences
    }
  );
}

export async function saveUserPreferences(
  userId: string,
  preferences: CloudUserPreferences
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(
    doc(db, 'users', userId),
    {
      preferences,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

