import type { MediaMetadata } from '../types/media';

const IMDB_CACHE_KEY = 'koma:stremio-imdb:v1';

interface CachedImdbMapping {
  imdbId: string | null;
  kind: 'series' | 'movie';
}

function readCache(): Record<string, CachedImdbMapping> {
  try {
    const raw = localStorage.getItem(IMDB_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CachedImdbMapping>) : {};
  } catch {
    return {};
  }
}

function writeCacheEntry(anilistId: number, entry: CachedImdbMapping): void {
  try {
    const current = readCache();
    current[String(anilistId)] = entry;
    localStorage.setItem(IMDB_CACHE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Strips season/part suffixes for cleaner Stremio search fallback queries.
 */
export function buildStremioSearchQuery(
  media: Pick<MediaMetadata, 'title' | 'englishTitle' | 'romajiTitle'>
): string {
  const base = (media.englishTitle || media.romajiTitle || media.title || '').trim();
  return base
    .replace(/\b(\d+(st|nd|rd|th)\s+Season|Season\s+\d+|Part\s+\d+|Cour\s+\d+)\b/gi, '')
    .replace(/[:\-–]\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim() || base;
}

export function buildStremioDeepLink(
  mapping: CachedImdbMapping | null,
  fallbackQuery: string
): string {
  if (mapping?.imdbId && /^tt\d+$/.test(mapping.imdbId)) {
    return `stremio:///detail/${mapping.kind}/${mapping.imdbId}`;
  }
  return `stremio:///search?search=${encodeURIComponent(fallbackQuery)}`;
}

/**
 * Resolves an AniList anime to a Stremio app deep link:
 * - Tries to resolve the exact IMDb ID via api.ani.zip (free, public, cached locally)
 *   to open directly on the anime's page (`stremio:///detail/series/tt...`).
 * - Falls back cleanly to Stremio's built-in search (`stremio:///search?search=...`).
 */
export async function resolveStremioDeepLink(
  media: Pick<MediaMetadata, 'id' | 'title' | 'englishTitle' | 'romajiTitle'>
): Promise<string> {
  const fallbackQuery = buildStremioSearchQuery(media);
  const cached = readCache()[String(media.id)];
  if (cached) {
    return buildStremioDeepLink(cached, fallbackQuery);
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(`https://api.ani.zip/mappings?anilist_id=${media.id}`, {
      signal: controller.signal,
    });
    if (!res.ok) {
      return buildStremioDeepLink(null, fallbackQuery);
    }
    const data = (await res.json()) as {
      mappings?: { imdb_id?: string | null; type?: string | null };
    };
    const imdbId =
      typeof data.mappings?.imdb_id === 'string' && /^tt\d+$/.test(data.mappings.imdb_id)
        ? data.mappings.imdb_id
        : null;
    const kind: 'series' | 'movie' =
      data.mappings?.type?.toUpperCase() === 'MOVIE' ? 'movie' : 'series';

    const resolved: CachedImdbMapping = { imdbId, kind };
    writeCacheEntry(media.id, resolved);
    return buildStremioDeepLink(resolved, fallbackQuery);
  } catch {
    return buildStremioDeepLink(null, fallbackQuery);
  } finally {
    window.clearTimeout(timer);
  }
}
