import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AniListError, fetchMediaByIds, fetchRankingMedia, searchMedia } from '../anilist';
import { CACHE_TTL_MS, clearMediaCache } from '../cache';

function makeMockResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const RAW_ANILIST_ITEM = {
  id: 154587,
  type: 'ANIME',
  title: {
    userPreferred: 'Sousou no Frieren',
    english: "Frieren: Beyond Journey's End",
    romaji: 'Sousou no Frieren',
    native: '葬送のフリーレン',
  },
  coverImage: {
    extraLarge: 'https://s4.anilist.co/frieren-xl.jpg',
    large: 'https://s4.anilist.co/frieren-l.jpg',
    color: '#c9e4e7',
  },
  description: '<b>Uma jornada</b> após derrotar o Rei Demônio.<br>Melancólica e bela.',
  episodes: 28,
  chapters: null,
  status: 'RELEASING',
  averageScore: 91,
  genres: ['Adventure', 'Fantasy'],
  siteUrl: 'https://anilist.co/anime/154587',
  nextAiringEpisode: {
    airingAt: 1735689600,
    timeUntilAiring: 7200,
    episode: 14,
  },
};

describe('AniList GraphQL service', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T12:00:00Z'));
    clearMediaCache();
  });

  afterEach(() => {
    clearMediaCache();
    vi.useRealTimers();
  });

  it('parses GraphQL response cleanly, strips HTML from description, and caches results', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeMockResponse({ data: { Page: { media: [RAW_ANILIST_ITEM] } } })
    );

    const first = await fetchMediaByIds([154587], { fetchImpl: mockFetch });
    const frieren = first.get(154587);

    expect(frieren?.title).toBe('Sousou no Frieren');
    expect(frieren?.description).toBe('Uma jornada após derrotar o Rei Demônio.Melancólica e bela.');
    expect(frieren?.nextAiringEpisode?.episode).toBe(14);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Second call within 6h hits cache and does not invoke fetch
    const second = await fetchMediaByIds([154587], { fetchImpl: mockFetch });
    expect(second.get(154587)?.id).toBe(154587);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('falls back to expired cache when offline or network fails', async () => {
    const okFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeMockResponse({ data: { Page: { media: [RAW_ANILIST_ITEM] } } })
    );
    await fetchMediaByIds([154587], { fetchImpl: okFetch });

    // Expire cache
    vi.advanceTimersByTime(CACHE_TTL_MS + 60_000);

    const offlineFetch = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));
    const fallback = await fetchMediaByIds([154587], { fetchImpl: offlineFetch });

    expect(fallback.get(154587)?.title).toBe('Sousou no Frieren');
    expect(offlineFetch).toHaveBeenCalledTimes(1);
  });

  it('throws AniListError on HTTP 429 or GraphQL errors when no cache exists', async () => {
    const rateLimitFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeMockResponse({ errors: [{ message: 'Too Many Requests' }] }, 429)
    );

    await expect(fetchRankingMedia('ANIME', 'TRENDING_DESC', { fetchImpl: rateLimitFetch })).rejects.toThrow(
      AniListError
    );

    const gqlErrorFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeMockResponse({ errors: [{ message: 'Validation error', status: 400 }] }, 200)
    );

    await expect(searchMedia('Frieren', 'ANIME', { fetchImpl: gqlErrorFetch })).rejects.toThrow(
      'Validation error'
    );
  });

  it('extracts official streaming platforms, prioritizes major services, and passes format_in for movies', async () => {
    const movieFetch = vi.fn<typeof fetch>().mockResolvedValue(
      makeMockResponse({
        data: {
          Page: {
            media: [
              {
                ...RAW_ANILIST_ITEM,
                id: 999,
                format: 'MOVIE',
                externalLinks: [
                  { site: 'Official Site', type: 'INFO', color: '#000000' },
                  { site: 'Netflix', type: 'STREAMING', color: '#E50914' },
                  { site: 'Crunchyroll', type: 'STREAMING', color: '#F47521' },
                  { site: 'Crunchyroll', type: 'STREAMING', color: '#F47521' },
                ],
              },
            ],
          },
        },
      })
    );

    const movies = await fetchRankingMedia('ANIME', 'POPULARITY_DESC', {
      formatFilter: 'MOVIE',
      genre: 'Fantasy',
      fetchImpl: movieFetch,
    });

    expect(movies).toHaveLength(1);
    expect(movies[0].format).toBe('MOVIE');
    expect(movies[0].streamingPlatforms).toEqual([
      { site: 'Crunchyroll', color: '#F47521' },
      { site: 'Netflix', color: '#E50914' },
    ]);

    const body = JSON.parse(String(movieFetch.mock.calls[0][1]?.body)) as {
      variables: { format_in?: string[]; genre?: string };
    };
    expect(body.variables.format_in).toEqual(['MOVIE']);
    expect(body.variables.genre).toBe('Fantasy');
  });
});
