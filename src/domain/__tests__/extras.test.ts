import { describe, expect, it } from 'vitest';
import { parseBackupJson, serializeBackup } from '../backup';
import { formatSeasonLabel, getCurrentAnimeSeason, shiftAnimeSeason } from '../season';
import { computeLibraryStats } from '../stats';
import type { EnrichedLibraryEntry, LibraryEntry } from '../../types/library';
import { isSensitiveMedia, resolveMediaTitle } from '../../types/media';

describe('season helpers', () => {
  it('computes current season and shifts across year boundaries', () => {
    const fall2026 = getCurrentAnimeSeason(new Date('2026-12-30T12:00:00Z'));
    expect(fall2026).toEqual({ season: 'FALL', year: 2026 });
    expect(formatSeasonLabel(fall2026)).toBe('Outono 2026');

    const winter2027 = shiftAnimeSeason(fall2026, 1);
    expect(winter2027).toEqual({ season: 'WINTER', year: 2027 });
    expect(formatSeasonLabel(winter2027)).toBe('Inverno 2027');

    const summer2026 = shiftAnimeSeason(fall2026, -1);
    expect(summer2026).toEqual({ season: 'SUMMER', year: 2026 });
  });
});

describe('library stats and title resolver', () => {
  it('computes episode/chapter totals, estimated hours, average rating, and top genres', () => {
    const items: EnrichedLibraryEntry[] = [
      {
        entry: {
          id: 'ANIME_1',
          anilistId: 1,
          type: 'ANIME',
          status: 'COMPLETED',
          progress: 25,
          isFavorite: true,
          customUrl: null,
          rating: 9,
          notes: 'Excelente',
          updatedAt: 100,
        },
        media: {
          id: 1,
          type: 'ANIME',
          title: 'Frieren',
          romajiTitle: 'Sousou no Frieren',
          englishTitle: "Frieren: Beyond Journey's End",
          nativeTitle: '葬送のフリーレン',
          coverImage: '',
          coverColor: null,
          bannerImage: null,
          description: null,
          episodes: 28,
          chapters: null,
          status: 'FINISHED',
          averageScore: 91,
          genres: ['Fantasy', 'Adventure'],
          studio: 'Madhouse',
          trailerUrl: null,
          siteUrl: null,
          nextAiringEpisode: null,
          relations: [],
        },
      },
      {
        entry: {
          id: 'MANGA_2',
          anilistId: 2,
          type: 'MANGA',
          status: 'WATCHING',
          progress: 50,
          isFavorite: false,
          customUrl: null,
          rating: 7,
          notes: null,
          updatedAt: 200,
        },
        media: null,
      },
    ];

    const stats = computeLibraryStats(items);
    expect(stats.totalEntries).toBe(2);
    expect(stats.totalEpisodes).toBe(25);
    expect(stats.totalChapters).toBe(50);
    expect(stats.estimatedHoursWatched).toBe(10); // 25 * 24 / 60 = 10h
    expect(stats.averageRating).toBe(8);
    expect(stats.topGenres[0]).toEqual({ genre: 'Adventure', count: 1 });

    expect(resolveMediaTitle(items[0].media, 'romaji')).toBe('Sousou no Frieren');
    expect(resolveMediaTitle(items[0].media, 'english')).toBe("Frieren: Beyond Journey's End");
    expect(resolveMediaTitle(items[0].media, 'native')).toBe('葬送のフリーレン');
  });
});

describe('JSON backup serialize & parse', () => {
  it('round-trips valid entries and strips unsafe URLs or invalid ratings', () => {
    const sample: LibraryEntry[] = [
      {
        id: 'ANIME_21',
        anilistId: 21,
        type: 'ANIME',
        status: 'WATCHING',
        progress: 120,
        isFavorite: true,
        customUrl: 'https://crunchyroll.com/one-piece',
        rating: 10,
        notes: 'Arco de Wano',
        updatedAt: 1000,
      },
    ];

    const json = serializeBackup(sample);
    const parsed = parseBackupJson(json);
    expect(parsed.valid).toBe(true);
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0]).toMatchObject({
      anilistId: 21,
      rating: 10,
      notes: 'Arco de Wano',
      customUrl: 'https://crunchyroll.com/one-piece',
    });

    // Reject malicious customUrl in imported JSON
    const malicious = parseBackupJson(
      JSON.stringify({
        version: 1,
        entries: [
          {
            anilistId: 99,
            type: 'ANIME',
            status: 'WATCHING',
            progress: 1,
            isFavorite: false,
            customUrl: 'javascript:alert(1)',
            rating: 99,
          },
        ],
      })
    );
    expect(malicious.valid).toBe(true);
    expect(malicious.entries[0].customUrl).toBeNull();
    expect(malicious.entries[0].rating).toBeNull();
  });
});

import { formatCardReleaseSchedule, formatMediaLaunchDate } from '../schedule';

describe('isSensitiveMedia privacy helper', () => {
  it('flags isAdult or Ecchi/Hentai genres and ignores standard genres', () => {
    expect(isSensitiveMedia({ isAdult: true, genres: ['Drama'] })).toBe(true);
    expect(isSensitiveMedia({ isAdult: false, genres: ['Comedy', 'Ecchi'] })).toBe(true);
    expect(isSensitiveMedia({ isAdult: false, genres: ['Action', 'Adventure'] })).toBe(false);
    expect(isSensitiveMedia(null)).toBe(false);
  });
});

describe('formatMediaLaunchDate & upcoming schedule', () => {
  it('formats month/year or year-only launch dates cleanly', () => {
    expect(formatMediaLaunchDate({ year: 2024, month: 10, day: 5 })).toBe('Out/2024');
    expect(formatMediaLaunchDate({ year: 2023, month: null, day: null })).toBe('2023');
    expect(formatMediaLaunchDate(null)).toBeNull();
    expect(
      formatCardReleaseSchedule({
        status: 'NOT_YET_RELEASED',
        startDate: { year: 2027, month: 1, day: 4 },
      })
    ).toBe('Estreia 04/01/2027');
  });
});
