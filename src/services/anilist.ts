import {
  getAniListFormatIn,
  type AnimeFormatFilter,
  type AnimeSeason,
  type MediaFormat,
  type MediaMetadata,
  type MediaRelationItem,
  type MediaReleaseStatus,
  type MediaType,
  type StreamingPlatform,
} from '../types/media';
import { getCachedMediaMap, setCachedMediaList } from './cache';

const ANILIST_API_URL = 'https://graphql.anilist.co';

const MEDIA_CARD_FRAGMENT = `
  id
  type
  format
  title {
    userPreferred
    romaji
    english
    native
  }
  coverImage {
    extraLarge
    large
    color
  }
  bannerImage
  description(asHtml: false)
  episodes
  chapters
  status
  averageScore
  genres
  isAdult
  siteUrl
  externalLinks {
    site
    type
    color
  }
  studios(isMain: true) {
    nodes {
      name
    }
  }
  trailer {
    id
    site
  }
  startDate {
    year
    month
    day
  }
  nextAiringEpisode {
    airingAt
    timeUntilAiring
    episode
  }
`;

const MEDIA_FIELDS_FRAGMENT = `
  ${MEDIA_CARD_FRAGMENT}
  relations {
    edges {
      relationType
      node {
        id
        type
        title {
          userPreferred
          romaji
          english
        }
        coverImage {
          large
        }
      }
    }
  }
  recommendations(sort: RATING_DESC, perPage: 10) {
    nodes {
      mediaRecommendation {
        id
        type
        title {
          userPreferred
          romaji
          english
        }
        coverImage {
          large
        }
      }
    }
  }
`;

const BATCH_MEDIA_QUERY = `
  query BatchMedia($ids: [Int], $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      media(id_in: $ids) {
        ${MEDIA_FIELDS_FRAGMENT}
      }
    }
  }
`;

const DISCOVER_MEDIA_QUERY = `
  query DiscoverMedia(
    $type: MediaType
    $format_in: [MediaFormat]
    $genre: String
    $sort: [MediaSort]
    $search: String
    $page: Int = 1
    $perPage: Int
  ) {
    Page(page: $page, perPage: $perPage) {
      media(
        type: $type
        format_in: $format_in
        genre: $genre
        sort: $sort
        search: $search
        isAdult: false
      ) {
        ${MEDIA_CARD_FRAGMENT}
      }
    }
  }
`;

const SEASONAL_ANIME_QUERY = `
  query SeasonalAnime($season: MediaSeason, $seasonYear: Int, $genre: String, $page: Int = 1, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      media(
        type: ANIME
        season: $season
        seasonYear: $seasonYear
        genre: $genre
        sort: [POPULARITY_DESC]
        isAdult: false
      ) {
        ${MEDIA_CARD_FRAGMENT}
      }
    }
  }
`;

interface RawAniListMedia {
  id: number;
  type: MediaType;
  format?: MediaFormat | null;
  title?: {
    userPreferred?: string | null;
    romaji?: string | null;
    english?: string | null;
    native?: string | null;
  } | null;
  coverImage?: {
    extraLarge?: string | null;
    large?: string | null;
    color?: string | null;
  } | null;
  bannerImage?: string | null;
  description?: string | null;
  episodes?: number | null;
  chapters?: number | null;
  status?: MediaReleaseStatus | null;
  averageScore?: number | null;
  genres?: string[] | null;
  isAdult?: boolean | null;
  siteUrl?: string | null;
  externalLinks?: Array<{
    site?: string | null;
    type?: string | null;
    color?: string | null;
  }> | null;
  studios?: {
    nodes?: Array<{ name?: string | null }>;
  } | null;
  trailer?: {
    id?: string | null;
    site?: string | null;
  } | null;
  startDate?: {
    year?: number | null;
    month?: number | null;
    day?: number | null;
  } | null;
  nextAiringEpisode?: {
    airingAt: number;
    timeUntilAiring: number;
    episode: number;
  } | null;
  recommendations?: {
    nodes?: Array<{ mediaRecommendation?: RawRecommendationMedia | null } | null>;
  } | null;
  relations?: {
    edges?: Array<{
      relationType?: string | null;
      node?: {
        id: number;
        type: MediaType | string;
        title?: {
          userPreferred?: string | null;
          romaji?: string | null;
          english?: string | null;
        } | null;
        coverImage?: {
          large?: string | null;
        } | null;
      } | null;
    }>;
  } | null;
}

type RawRecommendationMedia = {
  id: number;
  type: MediaType | string;
  title?: {
    userPreferred?: string | null;
    romaji?: string | null;
    english?: string | null;
  } | null;
  coverImage?: { large?: string | null } | null;
};

interface AniListGraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string; status?: number }>;
}

export class AniListError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'AniListError';
    this.status = status;
  }
}

export function stripHtmlTags(text: string | null | undefined): string | null {
  if (!text) return null;
  return text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

const RELEVANT_RELATIONS = new Set([
  'SEQUEL',
  'PREQUEL',
  'ADAPTATION',
  'SOURCE',
  'SIDE_STORY',
  'SPIN_OFF',
  'PARENT',
]);

function mapTrailerUrl(trailer: RawAniListMedia['trailer']): string | null {
  if (!trailer?.id || !trailer?.site) return null;
  const site = trailer.site.toLowerCase();
  if (site === 'youtube') {
    return `https://www.youtube.com/watch?v=${encodeURIComponent(trailer.id)}`;
  }
  if (site === 'dailymotion') {
    return `https://www.dailymotion.com/video/${encodeURIComponent(trailer.id)}`;
  }
  return null;
}

function mapRelations(raw: RawAniListMedia['relations']): MediaRelationItem[] {
  const edges = raw?.edges ?? [];
  const items: MediaRelationItem[] = [];
  for (const edge of edges) {
    const node = edge.node;
    const rel = edge.relationType ?? '';
    if (!node || !RELEVANT_RELATIONS.has(rel)) continue;
    if (node.type !== 'ANIME' && node.type !== 'MANGA') continue;

    items.push({
      relationType: rel,
      id: node.id,
      type: node.type,
      title:
        node.title?.userPreferred ||
        node.title?.romaji ||
        node.title?.english ||
        `Obra #${node.id}`,
      coverImage: node.coverImage?.large || '',
    });
    if (items.length >= 8) break;
  }
  return items;
}

function mapRecommendations(raw: RawAniListMedia['recommendations']): MediaRelationItem[] {
  const items: MediaRelationItem[] = [];
  for (const n of raw?.nodes ?? []) {
    const node = n?.mediaRecommendation;
    if (!node) continue;
    if (node.type !== 'ANIME' && node.type !== 'MANGA') continue;
    items.push({
      relationType: 'RECOMMENDED',
      id: node.id,
      type: node.type,
      title:
        node.title?.userPreferred ||
        node.title?.romaji ||
        node.title?.english ||
        `Obra #${node.id}`,
      coverImage: node.coverImage?.large || '',
    });
    if (items.length >= 10) break;
  }
  return items;
}

const STREAMING_PRIORITY = [
  'crunchyroll',
  'netflix',
  'amazon prime video',
  'disney plus',
  'disney+',
  'max',
  'hbo max',
  'hidive',
  'hulu',
  'youtube',
  'bilibili',
];

function mapStreamingPlatforms(raw: RawAniListMedia['externalLinks']): StreamingPlatform[] {
  if (!raw || raw.length === 0) return [];
  const seen = new Set<string>();
  const platforms: StreamingPlatform[] = [];

  for (const link of raw) {
    if (link.type !== 'STREAMING') continue;
    const site = link.site?.trim();
    if (!site) continue;
    const key = site.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    platforms.push({
      site,
      color: link.color?.trim() || null,
    });
  }

  platforms.sort((a, b) => {
    const idxA = STREAMING_PRIORITY.indexOf(a.site.toLowerCase());
    const idxB = STREAMING_PRIORITY.indexOf(b.site.toLowerCase());
    const rankA = idxA === -1 ? 999 : idxA;
    const rankB = idxB === -1 ? 999 : idxB;
    if (rankA !== rankB) return rankA - rankB;
    return a.site.localeCompare(b.site);
  });

  return platforms.slice(0, 6);
}

export function mapRawMediaToMetadata(raw: RawAniListMedia): MediaMetadata {
  const title =
    raw.title?.userPreferred ||
    raw.title?.english ||
    raw.title?.romaji ||
    raw.title?.native ||
    `Obra #${raw.id}`;

  return {
    id: raw.id,
    type: raw.type,
    format: raw.format ?? null,
    title,
    romajiTitle: raw.title?.romaji ?? null,
    englishTitle: raw.title?.english ?? null,
    nativeTitle: raw.title?.native ?? null,
    coverImage: raw.coverImage?.extraLarge || raw.coverImage?.large || '',
    coverColor: raw.coverImage?.color ?? null,
    bannerImage: raw.bannerImage ?? null,
    description: stripHtmlTags(raw.description),
    episodes: raw.episodes ?? null,
    chapters: raw.chapters ?? null,
    status: raw.status ?? 'FINISHED',
    averageScore: raw.averageScore ?? null,
    genres: raw.genres ?? [],
    isAdult: Boolean(raw.isAdult),
    studio: raw.studios?.nodes?.[0]?.name ?? null,
    trailerUrl: mapTrailerUrl(raw.trailer),
    siteUrl: raw.siteUrl ?? null,
    streamingPlatforms: mapStreamingPlatforms(raw.externalLinks),
    startDate: raw.startDate
      ? {
          year: raw.startDate.year ?? null,
          month: raw.startDate.month ?? null,
          day: raw.startDate.day ?? null,
        }
      : null,
    nextAiringEpisode: raw.nextAiringEpisode
      ? {
          airingAt: raw.nextAiringEpisode.airingAt,
          timeUntilAiring: raw.nextAiringEpisode.timeUntilAiring,
          episode: raw.nextAiringEpisode.episode,
        }
      : null,
    relations: mapRelations(raw.relations),
    recommendations: mapRecommendations(raw.recommendations),
  };
}

const LIST_CACHE_KEY = 'koma:list-cache:v4';
const LIST_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const memoryListCache = new Map<string, { items: MediaMetadata[]; cachedAt: number }>();

function readListCache(key: string, allowStale = false): MediaMetadata[] | null {
  const now = Date.now();
  const mem = memoryListCache.get(key);
  if (mem && (allowStale || now - mem.cachedAt < LIST_CACHE_TTL_MS)) {
    return mem.items;
  }
  try {
    const raw = globalThis.localStorage?.getItem(LIST_CACHE_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw) as Record<string, { items: MediaMetadata[]; cachedAt: number }>;
    const entry = store[key];
    if (!entry || !Array.isArray(entry.items)) return null;
    if (allowStale || now - entry.cachedAt < LIST_CACHE_TTL_MS) {
      memoryListCache.set(key, entry);
      return entry.items;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeListCache(key: string, items: MediaMetadata[]): void {
  const entry = { items, cachedAt: Date.now() };
  memoryListCache.set(key, entry);
  try {
    const storage = globalThis.localStorage;
    if (!storage) return;
    const raw = storage.getItem(LIST_CACHE_KEY);
    const store: Record<string, { items: MediaMetadata[]; cachedAt: number }> = raw
      ? JSON.parse(raw)
      : {};
    // Keep at most 12 recent list queries in localStorage to stay lightweight
    const keys = Object.keys(store);
    if (keys.length >= 12) {
      keys.sort((a, b) => (store[a]?.cachedAt ?? 0) - (store[b]?.cachedAt ?? 0));
      delete store[keys[0]];
    }
    store[key] = entry;
    storage.setItem(LIST_CACHE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

async function queryAniList<T>(
  query: string,
  variables: Record<string, unknown>,
  fetchImpl: typeof fetch = globalThis.fetch,
  signal?: AbortSignal
): Promise<T> {
  let response: Response;
  try {
    response = await fetchImpl(ANILIST_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new AniListError(
      'AniList temporariamente indisponível ou limite de acessos atingido. Aguarde alguns segundos e tente novamente.',
      429
    );
  }

  if (response.status === 429) {
    throw new AniListError(
      'AniList pediu uma pausa rápida (limite de requisições). Aguarde ~15 segundos e tente novamente.',
      429
    );
  }

  if (!response.ok) {
    throw new AniListError(`AniList respondeu com HTTP ${response.status}`, response.status);
  }

  const payload = (await response.json()) as AniListGraphQLResponse<T>;
  if (payload.errors && payload.errors.length > 0) {
    throw new AniListError(payload.errors[0].message, payload.errors[0].status);
  }

  if (!payload.data) {
    throw new AniListError('Resposta vazia da API AniList.');
  }

  return payload.data;
}

export async function fetchMediaByIds(
  ids: number[],
  options: { fetchImpl?: typeof fetch; forceRefresh?: boolean; storage?: Storage } = {}
): Promise<Map<number, MediaMetadata>> {
  const uniqueIds = [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))];
  if (uniqueIds.length === 0) {
    return new Map();
  }

  const { hits, missingIds } = options.forceRefresh
    ? { hits: new Map<number, MediaMetadata>(), missingIds: uniqueIds }
    : getCachedMediaMap(uniqueIds, { storage: options.storage });

  if (missingIds.length === 0) {
    return hits;
  }

  const result = new Map(hits);
  const fetched: MediaMetadata[] = [];

  try {
    const chunkSize = 50;
    for (let i = 0; i < missingIds.length; i += chunkSize) {
      const chunk = missingIds.slice(i, i + chunkSize);
      const data = await queryAniList<{ Page: { media: RawAniListMedia[] } }>(
        BATCH_MEDIA_QUERY,
        { ids: chunk, page: 1, perPage: chunk.length },
        options.fetchImpl
      );

      for (const raw of data.Page.media) {
        const mapped = mapRawMediaToMetadata(raw);
        result.set(mapped.id, mapped);
        fetched.push(mapped);
      }
    }

    if (fetched.length > 0) {
      setCachedMediaList(fetched, { storage: options.storage });
    }
  } catch (err) {
    const stale = getCachedMediaMap(missingIds, {
      allowStale: true,
      storage: options.storage,
    });
    for (const [id, media] of stale.hits) {
      result.set(id, media);
    }

    if (result.size === 0) {
      throw err;
    }
  }

  return result;
}

export async function searchMedia(
  query: string,
  type: MediaType,
  options: { perPage?: number; fetchImpl?: typeof fetch; signal?: AbortSignal } = {}
): Promise<MediaMetadata[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const data = await queryAniList<{ Page: { media: RawAniListMedia[] } }>(
    DISCOVER_MEDIA_QUERY,
    {
      type,
      search: trimmed,
      sort: ['POPULARITY_DESC'],
      perPage: options.perPage ?? 18,
    },
    options.fetchImpl,
    options.signal
  );

  const items = data.Page.media.map(mapRawMediaToMetadata);
  setCachedMediaList(items);
  return items;
}

export async function fetchRankingMedia(
  type: MediaType,
  sort: 'TRENDING_DESC' | 'POPULARITY_DESC',
  options: {
    formatFilter?: AnimeFormatFilter;
    genre?: string | null;
    page?: number;
    perPage?: number;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
  } = {}
): Promise<MediaMetadata[]> {
  const useCache = !options.fetchImpl;
  const page = options.page ?? 1;
  const perPage = options.perPage ?? 20;
  const formatFilter = type === 'ANIME' ? (options.formatFilter ?? 'ALL') : 'ALL';
  const formatIn = getAniListFormatIn(formatFilter);
  const genreKey = options.genre && options.genre !== 'ALL' ? options.genre : 'ALL';
  const cacheKey = `ranking:${type}:${formatFilter}:${genreKey}:${sort}:p${page}:n${perPage}`;

  if (useCache) {
    const cached = readListCache(cacheKey);
    if (cached) return cached;
  }

  const variables: Record<string, unknown> = {
    type,
    sort: [sort],
    page,
    perPage,
  };
  if (formatIn) {
    variables.format_in = formatIn;
  }
  if (genreKey !== 'ALL') {
    variables.genre = genreKey;
  }

  try {
    const data = await queryAniList<{ Page: { media: RawAniListMedia[] } }>(
      DISCOVER_MEDIA_QUERY,
      variables,
      options.fetchImpl,
      options.signal
    );

    const items = data.Page.media.map(mapRawMediaToMetadata);
    setCachedMediaList(items);
    if (useCache) writeListCache(cacheKey, items);
    return items;
  } catch (err) {
    if (useCache) {
      const stale = readListCache(cacheKey, true);
      if (stale) return stale;
    }
    throw err;
  }
}

export async function fetchSeasonalAnime(
  season: AnimeSeason,
  seasonYear: number,
  options: {
    genre?: string | null;
    page?: number;
    perPage?: number;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
  } = {}
): Promise<MediaMetadata[]> {
  const useCache = !options.fetchImpl;
  const genreKey = options.genre && options.genre !== 'ALL' ? options.genre : 'ALL';
  const page = options.page ?? 1;
  const perPage = options.perPage ?? 24;
  const cacheKey = `season:${season}:${seasonYear}:${genreKey}:p${page}:n${perPage}`;

  if (useCache) {
    const cached = readListCache(cacheKey);
    if (cached) return cached;
  }

  const variables: Record<string, unknown> = {
    season,
    seasonYear,
    page,
    perPage,
  };
  if (genreKey !== 'ALL') {
    variables.genre = genreKey;
  }

  try {
    const data = await queryAniList<{ Page: { media: RawAniListMedia[] } }>(
      SEASONAL_ANIME_QUERY,
      variables,
      options.fetchImpl,
      options.signal
    );

    const items = data.Page.media.map(mapRawMediaToMetadata);
    setCachedMediaList(items);
    if (useCache) writeListCache(cacheKey, items);
    return items;
  } catch (err) {
    if (useCache) {
      const stale = readListCache(cacheKey, true);
      if (stale) return stale;
    }
    throw err;
  }
}
