import { describe, expect, it } from 'vitest';
import { getKnownLatestReleasedUnit } from '../latestRelease';

describe('getKnownLatestReleasedUnit', () => {
  it('returns nextAiringEpisode - 1 for RELEASING anime', () => {
    expect(
      getKnownLatestReleasedUnit({
        type: 'ANIME',
        status: 'RELEASING',
        episodes: 24,
        chapters: null,
        nextAiringEpisode: { episode: 13, airingAt: 0, timeUntilAiring: 0 },
      })
    ).toBe(12);
  });

  it('returns total episodes for FINISHED anime and chapters for finished manga', () => {
    expect(
      getKnownLatestReleasedUnit({
        type: 'ANIME',
        status: 'FINISHED',
        episodes: 170,
        chapters: null,
        nextAiringEpisode: null,
      })
    ).toBe(170);

    expect(
      getKnownLatestReleasedUnit({
        type: 'MANGA',
        status: 'FINISHED',
        episodes: null,
        chapters: 139,
        nextAiringEpisode: null,
      })
    ).toBe(139);
  });

  it('returns null for ongoing manga without known AniList chapters', () => {
    expect(
      getKnownLatestReleasedUnit({
        type: 'MANGA',
        status: 'RELEASING',
        episodes: null,
        chapters: null,
        nextAiringEpisode: null,
      })
    ).toBeNull();
  });
});
