import type { MediaMetadata } from '../types/media';

const MANGA_LATEST_CACHE_KEY = 'koma:manga-latest:v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

interface CachedChapter {
  chapter: number;
  expiresAt: number;
}

function readCache(): Record<string, CachedChapter> {
  try {
    const raw = localStorage.getItem(MANGA_LATEST_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CachedChapter>) : {};
  } catch {
    return {};
  }
}

function writeCache(anilistId: number, chapter: number): void {
  try {
    const map = readCache();
    map[String(anilistId)] = { chapter, expiresAt: Date.now() + CACHE_TTL_MS };
    localStorage.setItem(MANGA_LATEST_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeTitle(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Synchronously resolves the latest already-released episode or chapter
 * when AniList metadata already contains it.
 */
export function getKnownLatestReleasedUnit(
  media:
    | Pick<MediaMetadata, 'type' | 'status' | 'episodes' | 'chapters' | 'nextAiringEpisode'>
    | null
    | undefined
): number | null {
  if (!media) return null;

  if (media.type === 'ANIME') {
    if (media.status === 'RELEASING' && media.nextAiringEpisode) {
      const aired = media.nextAiringEpisode.episode - 1;
      return aired > 0 ? aired : null;
    }
    if (media.status === 'FINISHED' && media.episodes && media.episodes > 0) {
      return media.episodes;
    }
    return null;
  }

  if (media.chapters && media.chapters > 0) {
    return media.chapters;
  }
  return null;
}

/**
 * Fetches the latest released chapter number for ongoing manga (where AniList
 * returns chapters: null) via the free public MangaUpdates API, cached for 6 hours.
 */
export async function fetchLatestMangaChapter(
  media: Pick<MediaMetadata, 'id' | 'type' | 'title' | 'englishTitle' | 'romajiTitle'>,
  signal?: AbortSignal
): Promise<number | null> {
  if (media.type !== 'MANGA') return null;

  const cached = readCache()[String(media.id)];
  if (cached && cached.expiresAt > Date.now() && cached.chapter > 0) {
    return cached.chapter;
  }

  const query = (media.englishTitle || media.romajiTitle || media.title || '').trim();
  if (!query) return null;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3500);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort);

  try {
    const res = await fetch('https://api.mangaupdates.com/v1/series/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ search: query, perpage: 5 }),
      signal: controller.signal,
    });
    if (!res.ok) return null;

    const json = (await res.json()) as {
      results?: Array<{
        record?: {
          title?: string;
          latest_chapter?: number;
        };
      }>;
    };

    const candidates = (json.results ?? [])
      .map((r) => r.record)
      .filter(
        (rec): rec is { title?: string; latest_chapter: number } =>
          Boolean(rec && typeof rec.latest_chapter === 'number' && rec.latest_chapter > 0)
      );

    if (candidates.length === 0) return null;

    const targetNorms = new Set(
      [media.englishTitle, media.romajiTitle, media.title]
        .filter((t): t is string => Boolean(t))
        .map(normalizeTitle)
    );

    const exact = candidates.find((c) => c.title && targetNorms.has(normalizeTitle(c.title)));
    const best = exact ?? candidates[0];
    const chapter = Math.floor(best.latest_chapter);

    if (chapter > 0) {
      writeCache(media.id, chapter);
      return chapter;
    }
    return null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
