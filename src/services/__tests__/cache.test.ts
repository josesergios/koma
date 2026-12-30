import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MediaMetadata } from '../../types/media';
import { CACHE_TTL_MS, clearMediaCache, getCachedMediaMap, setCachedMediaList } from '../cache';

const SAMPLE_MEDIA: MediaMetadata = {
  id: 21,
  type: 'ANIME',
  title: 'One Piece',
  romajiTitle: 'ONE PIECE',
  englishTitle: 'One Piece',
  nativeTitle: 'ワンピース',
  coverImage: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/nx21.jpg',
  coverColor: '#e4a15d',
  bannerImage: null,
  description: 'Aventura pirata.',
  episodes: null,
  chapters: null,
  status: 'RELEASING',
  averageScore: 88,
  genres: ['Action', 'Adventure'],
  studio: 'Toei Animation',
  trailerUrl: null,
  siteUrl: 'https://anilist.co/anime/21',
  nextAiringEpisode: {
    airingAt: 1735600000,
    timeUntilAiring: 3600,
    episode: 1125,
  },
  relations: [],
};

describe('media localStorage cache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
    clearMediaCache();
  });

  afterEach(() => {
    clearMediaCache();
    vi.useRealTimers();
  });

  it('returns cached items within the 6-hour TTL', () => {
    setCachedMediaList([SAMPLE_MEDIA]);

    vi.advanceTimersByTime(CACHE_TTL_MS - 1000);
    const { hits, missingIds } = getCachedMediaMap([21, 999]);

    expect(hits.get(21)?.title).toBe('One Piece');
    expect(missingIds).toEqual([999]);
  });

  it('expires cached items after the 6-hour TTL unless allowStale is true', () => {
    setCachedMediaList([SAMPLE_MEDIA]);

    vi.advanceTimersByTime(CACHE_TTL_MS + 1000);
    const freshCheck = getCachedMediaMap([21]);
    expect(freshCheck.hits.size).toBe(0);
    expect(freshCheck.missingIds).toEqual([21]);

    const staleCheck = getCachedMediaMap([21], { allowStale: true });
    expect(staleCheck.hits.get(21)?.id).toBe(21);
  });

  it('recovers gracefully when localStorage contains corrupted JSON', () => {
    localStorage.setItem('koma:media-cache:v4', '{invalid-json');

    const { hits, missingIds } = getCachedMediaMap([21]);
    expect(hits.size).toBe(0);
    expect(missingIds).toEqual([21]);
  });
});
