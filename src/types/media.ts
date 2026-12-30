export type MediaType = 'ANIME' | 'MANGA';

export type MediaReleaseStatus =
  | 'FINISHED'
  | 'RELEASING'
  | 'NOT_YET_RELEASED'
  | 'CANCELLED'
  | 'HIATUS';

export interface NextAiringEpisode {
  airingAt: number; // Unix timestamp in seconds
  timeUntilAiring: number; // Seconds remaining at fetch time
  episode: number;
}

export interface MediaMetadata {
  id: number;
  type: MediaType;
  title: string;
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
  siteUrl: string | null;
  nextAiringEpisode: NextAiringEpisode | null;
}

export function getMediaTotalUnits(media: Pick<MediaMetadata, 'type' | 'episodes' | 'chapters'> | null | undefined): number | null {
  if (!media) return null;
  return media.type === 'ANIME' ? media.episodes : media.chapters;
}
