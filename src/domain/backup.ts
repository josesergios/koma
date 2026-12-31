import type { EntryStatus, LibraryEntry } from '../types/library';
import type { MediaType } from '../types/media';
import { sanitizeCustomUrl } from './urlSanitizer';

export interface KomaBackupPayload {
  version: 1;
  exportedAt: string;
  entries: Array<{
    anilistId: number;
    type: MediaType;
    status: EntryStatus;
    progress: number;
    isFavorite: boolean;
    customUrl: string | null;
    rating: number | null;
    notes: string | null;
    blurCover?: boolean;
  }>;
}

const VALID_TYPES = new Set<MediaType>(['ANIME', 'MANGA']);
const VALID_STATUSES = new Set<EntryStatus>(['WATCHING', 'PLANNING', 'PAUSED', 'COMPLETED']);

export function serializeBackup(entries: LibraryEntry[]): string {
  const payload: KomaBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    entries: entries.map((e) => ({
      anilistId: e.anilistId,
      type: e.type,
      status: e.status,
      progress: e.progress,
      isFavorite: e.isFavorite,
      customUrl: e.customUrl ?? null,
      rating: e.rating ?? null,
      notes: e.notes ?? null,
      blurCover: Boolean(e.blurCover),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJson(raw: string): {
  valid: boolean;
  entries: KomaBackupPayload['entries'];
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { valid: false, entries: [], error: 'Arquivo JSON inválido.' };
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as { entries?: unknown }).entries)) {
    return { valid: false, entries: [], error: 'Formato de backup do Koma inválido.' };
  }

  const rawEntries = (parsed as { entries: unknown[] }).entries;
  const cleaned: KomaBackupPayload['entries'] = [];

  for (const item of rawEntries) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const anilistId = Number(obj.anilistId);
    const type = obj.type as MediaType;
    const status = obj.status as EntryStatus;

    if (!Number.isInteger(anilistId) || anilistId <= 0) continue;
    if (!VALID_TYPES.has(type) || !VALID_STATUSES.has(status)) continue;

    const progress = Math.max(0, Math.floor(Number(obj.progress) || 0));
    const urlCheck = sanitizeCustomUrl(typeof obj.customUrl === 'string' ? obj.customUrl : null);
    const rawRating = obj.rating == null ? null : Math.floor(Number(obj.rating));
    const rating =
      rawRating !== null && Number.isFinite(rawRating) && rawRating >= 1 && rawRating <= 10
        ? rawRating
        : null;
    const notes =
      typeof obj.notes === 'string' && obj.notes.trim()
        ? obj.notes.trim().slice(0, 500)
        : null;

    cleaned.push({
      anilistId,
      type,
      status,
      progress,
      isFavorite: Boolean(obj.isFavorite),
      customUrl: urlCheck.valid ? urlCheck.url : null,
      rating,
      notes,
      blurCover: Boolean(obj.blurCover),
    });
  }

  if (cleaned.length === 0) {
    return { valid: false, entries: [], error: 'Nenhuma obra válida encontrada no arquivo.' };
  }

  return { valid: true, entries: cleaned };
}
