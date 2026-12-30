export type MediaType = 'ANIME' | 'MANGA';

export type MediaReleaseStatus =
  | 'FINISHED'
  | 'RELEASING'
  | 'NOT_YET_RELEASED'
  | 'CANCELLED'
  | 'HIATUS';

export type TitleLanguage = 'romaji' | 'english' | 'native';

export type AnimeSeason = 'WINTER' | 'SPRING' | 'SUMMER' | 'FALL';

export interface NextAiringEpisode {
  airingAt: number; // Unix timestamp in seconds
  timeUntilAiring: number; // Seconds remaining at fetch time
  episode: number;
}

export interface MediaRelationItem {
  relationType: string;
  id: number;
  type: MediaType;
  title: string;
  coverImage: string;
}

export interface MediaMetadata {
  id: number;
  type: MediaType;
  title: string; // Preferred default title
  romajiTitle: string | null;
  englishTitle: string | null;
  nativeTitle: string | null;
  coverImage: string;
  coverColor: string | null;
  bannerImage: string | null;
  description: string | null;
  episodes: number | null;
  chapters: number | null;
  status: MediaReleaseStatus;
  averageScore: number | null;
  genres: string[];
  isAdult?: boolean;
  studio: string | null;
  trailerUrl: string | null;
  siteUrl: string | null;
  startDate?: {
    year: number | null;
    month: number | null;
    day: number | null;
  } | null;
  nextAiringEpisode: NextAiringEpisode | null;
  relations: MediaRelationItem[];
}

const SENSITIVE_GENRES = new Set(['ecchi', 'hentai']);

export function isSensitiveMedia(
  media: Pick<MediaMetadata, 'isAdult' | 'genres'> | null | undefined
): boolean {
  if (!media) return false;
  if (media.isAdult) return true;
  return (media.genres ?? []).some((g) => SENSITIVE_GENRES.has(g.toLowerCase()));
}

export function getMediaTotalUnits(
  media: Pick<MediaMetadata, 'type' | 'episodes' | 'chapters'> | null | undefined
): number | null {
  if (!media) return null;
  return media.type === 'ANIME' ? media.episodes : media.chapters;
}

export function resolveMediaTitle(
  media: Pick<MediaMetadata, 'title' | 'romajiTitle' | 'englishTitle' | 'nativeTitle'> | null | undefined,
  lang: TitleLanguage = 'romaji',
  fallback = ''
): string {
  if (!media) return fallback;
  if (lang === 'english') {
    return media.englishTitle || media.romajiTitle || media.title || fallback;
  }
  if (lang === 'native') {
    return media.nativeTitle || media.romajiTitle || media.title || fallback;
  }
  return media.romajiTitle || media.title || media.englishTitle || fallback;
}
