import type { MediaMetadata, MediaType } from './media';

export type EntryStatus = 'WATCHING' | 'PLANNING' | 'PAUSED' | 'COMPLETED';

export interface LibraryEntry {
  id: string; // Deterministic: `${type}_${anilistId}`
  anilistId: number;
  type: MediaType;
  status: EntryStatus;
  progress: number;
  isFavorite: boolean;
  customUrl: string | null;
  rating?: number | null; // Optional personal score 1..10
  notes?: string | null; // Optional short personal note (max 500 chars)
  blurCover?: boolean; // Optional per-entry manual privacy blur
  updatedAt: number; // Epoch ms for UI sorting
}

export interface EnrichedLibraryEntry {
  entry: LibraryEntry;
  media: MediaMetadata | null;
}

export interface PushSubscriptionRecord {
  id: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  enabled: boolean;
  updatedAt: number;
}

export function makeEntryId(type: MediaType, anilistId: number): string {
  return `${type}_${anilistId}`;
}
