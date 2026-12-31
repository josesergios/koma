import { describe, expect, it } from 'vitest';
import type { LibraryEntry } from '../../types/library';
import { filterLibraryEntries } from '../filters';

const SAMPLE_ENTRIES: LibraryEntry[] = [
  {
    id: 'ANIME_1',
    anilistId: 1,
    type: 'ANIME',
    status: 'WATCHING',
    progress: 5,
    isFavorite: false,
    customUrl: null,
    updatedAt: 1000,
  },
  {
    id: 'ANIME_2',
    anilistId: 2,
    type: 'ANIME',
    status: 'WATCHING',
    progress: 10,
    isFavorite: true,
    customUrl: 'https://example.com/a2',
    updatedAt: 500,
  },
  {
    id: 'MANGA_3',
    anilistId: 3,
    type: 'MANGA',
    status: 'COMPLETED',
    progress: 139,
    isFavorite: true,
    customUrl: null,
    updatedAt: 2000,
  },
  {
    id: 'MANGA_4',
    anilistId: 4,
    type: 'MANGA',
    status: 'PLANNING',
    progress: 0,
    isFavorite: false,
    customUrl: null,
    updatedAt: 3000,
  },
];

describe('filterLibraryEntries', () => {
  it('filters by media type and status and sorts favorites first then updatedAt desc', () => {
    const result = filterLibraryEntries(SAMPLE_ENTRIES, {
      type: 'ANIME',
      status: 'WATCHING',
      onlyFavorites: false,
    });

    expect(result.map((e) => e.id)).toEqual(['ANIME_2', 'ANIME_1']);
  });

  it('filters only favorites across all types and statuses', () => {
    const result = filterLibraryEntries(SAMPLE_ENTRIES, {
      type: 'ALL',
      status: 'ALL',
      onlyFavorites: true,
    });

    expect(result.map((e) => e.id)).toEqual(['MANGA_3', 'ANIME_2']);
  });

  it('returns empty array when no entry matches combined filters', () => {
    const result = filterLibraryEntries(SAMPLE_ENTRIES, {
      type: 'ANIME',
      status: 'PAUSED',
      onlyFavorites: false,
    });

    expect(result).toEqual([]);
  });

  it('keeps progress=0 entries out of WATCHING and groups them into PLANNING', () => {
    const withUnstarted: LibraryEntry[] = [
      ...SAMPLE_ENTRIES,
      {
        id: 'ANIME_5',
        anilistId: 5,
        type: 'ANIME',
        status: 'WATCHING',
        progress: 0,
        isFavorite: false,
        customUrl: null,
        updatedAt: 4000,
      },
    ];

    const watching = filterLibraryEntries(withUnstarted, {
      type: 'ANIME',
      status: 'WATCHING',
      onlyFavorites: false,
    });
    expect(watching.map((e) => e.id)).toEqual(['ANIME_2', 'ANIME_1']);

    const planning = filterLibraryEntries(withUnstarted, {
      type: 'ALL',
      status: 'PLANNING',
      onlyFavorites: false,
    });
    expect(planning.map((e) => e.id)).toEqual(['ANIME_5', 'MANGA_4']);
  });
});
