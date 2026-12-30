import type { EnrichedLibraryEntry } from '../types/library';

export interface UserLibraryStats {
  totalEntries: number;
  animeCount: number;
  mangaCount: number;
  completedCount: number;
  totalEpisodes: number;
  totalChapters: number;
  estimatedHoursWatched: number;
  averageRating: number | null;
  topGenres: Array<{ genre: string; count: number }>;
}

const MINUTES_PER_EPISODE = 24;

export function computeLibraryStats(items: EnrichedLibraryEntry[]): UserLibraryStats {
  let animeCount = 0;
  let mangaCount = 0;
  let completedCount = 0;
  let totalEpisodes = 0;
  let totalChapters = 0;
  let ratingSum = 0;
  let ratingCount = 0;
  const genreCounts = new Map<string, number>();

  for (const { entry, media } of items) {
    if (entry.type === 'ANIME') {
      animeCount += 1;
      totalEpisodes += Math.max(0, entry.progress);
    } else {
      mangaCount += 1;
      totalChapters += Math.max(0, entry.progress);
    }

    if (entry.status === 'COMPLETED') {
      completedCount += 1;
    }

    if (typeof entry.rating === 'number' && entry.rating >= 1 && entry.rating <= 10) {
      ratingSum += entry.rating;
      ratingCount += 1;
    }

    if (media?.genres) {
      for (const genre of media.genres) {
        genreCounts.set(genre, (genreCounts.get(genre) ?? 0) + 1);
      }
    }
  }

  const topGenres = [...genreCounts.entries()]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre))
    .slice(0, 5);

  return {
    totalEntries: items.length,
    animeCount,
    mangaCount,
    completedCount,
    totalEpisodes,
    totalChapters,
    estimatedHoursWatched: Math.round((totalEpisodes * MINUTES_PER_EPISODE) / 60),
    averageRating: ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10) / 10 : null,
    topGenres,
  };
}
