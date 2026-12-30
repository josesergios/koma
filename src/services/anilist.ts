import type {
  AnimeSeason,
  MediaMetadata,
  MediaRelationItem,
  MediaReleaseStatus,
  MediaType,
} from '../types/media';
import { getCachedMediaMap, setCachedMediaList } from './cache';

const ANILIST_API_URL = 'https://graphql.anilist.co';

const MEDIA_FIELDS_FRAGMENT = `
  id
  type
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
  siteUrl
  studios(isMain: true) {
    nodes {
      name
    }
  }
  trailer {
    id
    site
  }
  nextAiringEpisode {
    airingAt
    timeUntilAiring
    episode
  }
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
  query DiscoverMedia($type: MediaType, $sort: [MediaSort], $search: String, $perPage: Int) {
    Page(page: 1, perPage: $perPage) {
      media(type: $type, sort: $sort, search: $search, isAdult: false) {
        ${MEDIA_FIELDS_FRAGMENT}
      }
    }
  }
`;

const SEASONAL_ANIME_QUERY = `
  query SeasonalAnime($season: MediaSeason, $seasonYear: Int, $genre: String, $perPage: Int) {
    Page(page: 1, perPage: $perPage) {
      media(
        type: ANIME
        season: $season
        seasonYear: $seasonYear
        genre: $genre
        sort: [POPULARITY_DESC]
        isAdult: false
      ) {
        ${MEDIA_FIELDS_FRAGMENT}
      }
    }
  }
`;

interface RawAniListMedia {
  id: number;
  type: MediaType;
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
  siteUrl?: string | null;
  studios?: {
    nodes?: Array<{ name?: string | null }>;
  } | null;
  trailer?: {
    id?: string | null;
    site?: string | null;
  } | null;
  nextAiringEpisode?: {
    airingAt: number;
    timeUntilAiring: number;
    episode: number;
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
    studio: raw.studios?.nodes?.[0]?.name ?? null,
    trailerUrl: mapTrailerUrl(raw.trailer),
    siteUrl: raw.siteUrl ?? null,
    nextAiringEpisode: raw.nextAiringEpisode
      ? {
          airingAt: raw.nextAiringEpisode.airingAt,
          timeUntilAiring: raw.nextAiringEpisode.timeUntilAiring,
          episode: raw.nextAiringEpisode.episode,
        }
      : null,
    relations: mapRelations(raw.relations),
  };
}

async function queryAniList<T>(
  query: string,
  variables: Record<string, unknown>,
  fetchImpl: typeof fetch = globalThis.fetch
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
    });
  } catch (err) {
    throw new AniListError(
      err instanceof Error ? `Falha de rede ao acessar AniList: ${err.message}` : 'Sem conexão com o AniList.'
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
  options: { perPage?: number; fetchImpl?: typeof fetch } = {}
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
    options.fetchImpl
  );

  const items = data.Page.media.map(mapRawMediaToMetadata);
  setCachedMediaList(items);
  return items;
}

export async function fetchRankingMedia(
  type: MediaType,
  sort: 'TRENDING_DESC' | 'POPULARITY_DESC',
  options: { perPage?: number; fetchImpl?: typeof fetch } = {}
): Promise<MediaMetadata[]> {
  const data = await queryAniList<{ Page: { media: RawAniListMedia[] } }>(
    DISCOVER_MEDIA_QUERY,
    {
      type,
      sort: [sort],
      perPage: options.perPage ?? 12,
    },
    options.fetchImpl
  );

  const items = data.Page.media.map(mapRawMediaToMetadata);
  setCachedMediaList(items);
  return items;
}

export async function fetchSeasonalAnime(
  season: AnimeSeason,
  seasonYear: number,
  options: { genre?: string | null; perPage?: number; fetchImpl?: typeof fetch } = {}
): Promise<MediaMetadata[]> {
  const variables: Record<string, unknown> = {
    season,
    seasonYear,
    perPage: options.perPage ?? 24,
  };
  if (options.genre && options.genre !== 'ALL') {
    variables.genre = options.genre;
  }

  const data = await queryAniList<{ Page: { media: RawAniListMedia[] } }>(
    SEASONAL_ANIME_QUERY,
    variables,
    options.fetchImpl
  );

  const items = data.Page.media.map(mapRawMediaToMetadata);
  setCachedMediaList(items);
  return items;
}
