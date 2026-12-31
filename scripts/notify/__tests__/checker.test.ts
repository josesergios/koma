import { describe, expect, it } from 'vitest';
import {
  isExpiredSubscriptionError,
  makeNotificationLogId,
  selectNotificationsToSend,
  type ReleasedEpisode,
  type WatchedAnimeRecord,
} from '../checker';

describe('notification release checker', () => {
  const nowSec = 1_767_200_000;

  const entries: WatchedAnimeRecord[] = [
    {
      userId: 'user-a',
      anilistId: 21,
      type: 'ANIME',
      status: 'WATCHING',
      customUrl: 'https://crunchyroll.com/one-piece',
    },
    {
      userId: 'user-b',
      anilistId: 21,
      type: 'ANIME',
      status: 'PAUSED',
    },
    {
      userId: 'user-c',
      anilistId: 30013,
      type: 'MANGA',
      status: 'WATCHING',
    },
    {
      userId: 'user-d',
      anilistId: 21,
      type: 'ANIME',
      status: 'WATCHING',
    },
  ];

  const releases: ReleasedEpisode[] = [
    {
      anilistId: 21,
      title: 'One Piece',
      episode: 1125,
      airingAtSec: nowSec - 15 * 60, // 15 minutes ago (inside 75m window)
      siteUrl: 'https://anilist.co/anime/21',
    },
    {
      anilistId: 21,
      title: 'One Piece',
      episode: 1124,
      airingAtSec: nowSec - 7 * 24 * 60 * 60, // 7 days ago (outside window)
      siteUrl: 'https://anilist.co/anime/21',
    },
    {
      anilistId: 21,
      title: 'One Piece',
      episode: 1126,
      airingAtSec: nowSec + 60 * 60, // 1 hour in the future (outside window)
      siteUrl: 'https://anilist.co/anime/21',
    },
  ];

  it('selects only WATCHING ANIME users whose episode aired inside the release window', () => {
    const dispatches = selectNotificationsToSend({
      entries,
      releases,
      sentLogIds: new Set(),
      nowSec,
    });

    expect(dispatches).toHaveLength(2);
    expect(dispatches.map((d) => d.userId)).toEqual(['user-a', 'user-d']);
    expect(dispatches[0]).toMatchObject({
      logId: 'user-a_21_ep1125',
      episode: 1125,
      url: 'https://crunchyroll.com/one-piece',
    });
    expect(dispatches[1].url).toBe('https://anilist.co/anime/21');
  });

  it('prevents duplicate alerts when logId already exists in sentLogIds', () => {
    const alreadySent = new Set([makeNotificationLogId('user-a', 21, 1125)]);

    const dispatches = selectNotificationsToSend({
      entries,
      releases,
      sentLogIds: alreadySent,
      nowSec,
    });

    expect(dispatches).toHaveLength(1);
    expect(dispatches[0].userId).toBe('user-d');
  });

  it('detects expired Web Push subscriptions (HTTP 404 and 410)', () => {
    expect(isExpiredSubscriptionError({ statusCode: 410 })).toBe(true);
    expect(isExpiredSubscriptionError({ statusCode: 404 })).toBe(true);
    expect(isExpiredSubscriptionError({ statusCode: 500 })).toBe(false);
    expect(isExpiredSubscriptionError(null)).toBe(false);
  });

  it('notifies PLANNING anime users only on Episode 1 premiere', () => {
    const planningEntries: WatchedAnimeRecord[] = [
      { userId: 'user-p', anilistId: 999, type: 'ANIME', status: 'PLANNING' },
    ];
    const ep1AndEp2: ReleasedEpisode[] = [
      {
        anilistId: 999,
        title: 'Novo Anime',
        episode: 1,
        airingAtSec: nowSec - 10 * 60,
        siteUrl: 'https://anilist.co/anime/999',
      },
      {
        anilistId: 999,
        title: 'Novo Anime',
        episode: 2,
        airingAtSec: nowSec - 5 * 60,
        siteUrl: 'https://anilist.co/anime/999',
      },
    ];

    const dispatches = selectNotificationsToSend({
      entries: planningEntries,
      releases: ep1AndEp2,
      sentLogIds: new Set(),
      nowSec,
    });

    expect(dispatches).toHaveLength(1);
    expect(dispatches[0]).toMatchObject({
      episode: 1,
      title: 'Estreou! — Novo Anime',
    });
  });
});
