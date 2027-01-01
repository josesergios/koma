import { describe, expect, it } from 'vitest';
import {
  computeAnnualReport,
  formatAnnualShareText,
  getAvailableReportYears,
} from '../annualStats';
import type { EnrichedLibraryEntry } from '../../types/library';

function makeItem(overrides: {
  id: string;
  type: 'ANIME' | 'MANGA';
  status: 'COMPLETED' | 'WATCHING';
  progress: number;
  rating: number | null;
  updatedAt: number;
  format?: 'TV' | 'MOVIE' | 'OVA';
  genres?: string[];
  title?: string;
}): EnrichedLibraryEntry {
  return {
    entry: {
      id: overrides.id,
      anilistId: Number(overrides.id.split('_')[1] ?? 1),
      type: overrides.type,
      status: overrides.status,
      progress: overrides.progress,
      isFavorite: false,
      customUrl: null,
      rating: overrides.rating,
      notes: null,
      updatedAt: overrides.updatedAt,
    },
    media: {
      id: Number(overrides.id.split('_')[1] ?? 1),
      type: overrides.type,
      format: overrides.format ?? 'TV',
      title: overrides.title ?? overrides.id,
      romajiTitle: overrides.title ?? overrides.id,
      englishTitle: null,
      nativeTitle: null,
      coverImage: `https://img.example/${overrides.id}.jpg`,
      coverColor: null,
      bannerImage: null,
      description: null,
      episodes: overrides.type === 'ANIME' ? overrides.progress : null,
      chapters: overrides.type === 'MANGA' ? overrides.progress : null,
      status: 'FINISHED',
      averageScore: 85,
      genres: overrides.genres ?? ['Action', 'Fantasy'],
      studio: 'Studio X',
      trailerUrl: null,
      siteUrl: null,
      nextAiringEpisode: null,
      relations: [],
    },
  };
}

describe('annualStats', () => {
  const items: EnrichedLibraryEntry[] = [
    makeItem({
      id: 'ANIME_1',
      type: 'ANIME',
      status: 'COMPLETED',
      progress: 24,
      rating: 10,
      updatedAt: Date.UTC(2027, 2, 10), // Março
      format: 'TV',
      genres: ['Fantasy', 'Adventure'],
      title: 'Frieren',
    }),
    makeItem({
      id: 'ANIME_2',
      type: 'ANIME',
      status: 'COMPLETED',
      progress: 1,
      rating: 8,
      updatedAt: Date.UTC(2027, 2, 22), // Março
      format: 'MOVIE',
      genres: ['Fantasy', 'Action'],
      title: 'Chainsaw Movie',
    }),
    makeItem({
      id: 'MANGA_3',
      type: 'MANGA',
      status: 'COMPLETED',
      progress: 50,
      rating: 6,
      updatedAt: Date.UTC(2027, 5, 5), // Junho
      genres: ['Drama'],
      title: 'Vagabond',
    }),
    makeItem({
      id: 'ANIME_4',
      type: 'ANIME',
      status: 'COMPLETED',
      progress: 12,
      rating: 9,
      updatedAt: Date.UTC(2026, 10, 1),
      genres: ['Action'],
      title: 'Old 2026',
    }),
    makeItem({
      id: 'ANIME_5',
      type: 'ANIME',
      status: 'WATCHING',
      progress: 5,
      rating: null,
      updatedAt: Date.UTC(2027, 2, 15),
    }),
  ];

  it('lists current year and years with completed works in descending order', () => {
    expect(getAvailableReportYears(items, 2027)).toEqual([2027, 2026]);
  });

  it('computes annual counts, formats, best month, genres in PT-BR, and rating buckets', () => {
    const report = computeAnnualReport(items, 2027);
    expect(report.completedCount).toBe(3);
    expect(report.animeCount).toBe(2);
    expect(report.mangaCount).toBe(1);
    expect(report.totalEpisodes).toBe(25);
    expect(report.totalChapters).toBe(50);
    expect(report.estimatedHoursWatched).toBe(10);
    expect(report.averageRating).toBe(8);
    expect(report.animeFormats).toEqual({ seriesCount: 1, movieCount: 1, otherCount: 0 });
    expect(report.ratingBuckets).toEqual({ high: 1, mid: 1, low: 1 });
    expect(report.bestMonth).toEqual({ monthName: 'Março', count: 2 });
    expect(report.topGenres[0]).toEqual({
      genre: 'Fantasy',
      label: 'Fantasia',
      count: 2,
      percent: 100,
    });
    expect(report.topRated.map((w) => w.title)).toEqual(['Frieren', 'Chainsaw Movie', 'Vagabond']);

    const text = formatAnnualShareText(report);
    expect(text).toContain('Meu 2027 no Koma: 3 obras concluídas');
    expect(text).toContain('Top gênero: Fantasia');
  });
});
