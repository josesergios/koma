import type { ReleasedEpisode } from './checker.ts';

const ANILIST_API_URL = 'https://graphql.anilist.co';

const AIRING_SCHEDULES_QUERY = `
  query RecentAiring($mediaIds: [Int], $airingAtGreater: Int, $airingAtLesser: Int, $page: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo {
        hasNextPage
      }
      airingSchedules(
        mediaId_in: $mediaIds
        airingAt_greater: $airingAtGreater
        airingAt_lesser: $airingAtLesser
      ) {
        episode
        airingAt
        media {
          id
          siteUrl
          title {
            userPreferred
            english
            romaji
          }
        }
      }
    }
  }
`;

interface RawAiringResponse {
  data?: {
    Page?: {
      pageInfo?: { hasNextPage: boolean };
      airingSchedules?: Array<{
        episode: number;
        airingAt: number;
        media: {
          id: number;
          siteUrl?: string | null;
          title?: {
            userPreferred?: string | null;
            english?: string | null;
            romaji?: string | null;
          } | null;
        };
      }>;
    };
  };
  errors?: Array<{ message: string }>;
}

export async function fetchRecentlyAiredEpisodes(
  mediaIds: number[],
  windowStartSec: number,
  nowSec: number
): Promise<ReleasedEpisode[]> {
  const uniqueIds = [...new Set(mediaIds)];
  if (uniqueIds.length === 0) return [];

  const releases: ReleasedEpisode[] = [];
  const chunkSize = 50;

  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
    const chunk = uniqueIds.slice(i, i + chunkSize);
    let page = 1;
    let hasNextPage = true;

    while (hasNextPage) {
      const response = await fetch(ANILIST_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          query: AIRING_SCHEDULES_QUERY,
          variables: {
            mediaIds: chunk,
            airingAtGreater: windowStartSec,
            airingAtLesser: nowSec,
            page,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`AniList HTTP ${response.status} ao buscar agenda de lançamentos.`);
      }

      const payload = (await response.json()) as RawAiringResponse;
      if (payload.errors?.length) {
        throw new Error(`AniList GraphQL error: ${payload.errors[0].message}`);
      }

      const schedules = payload.data?.Page?.airingSchedules ?? [];
      for (const item of schedules) {
        const title =
          item.media.title?.userPreferred ||
          item.media.title?.english ||
          item.media.title?.romaji ||
          `Anime #${item.media.id}`;

        releases.push({
          anilistId: item.media.id,
          title,
          episode: item.episode,
          airingAtSec: item.airingAt,
          siteUrl: item.media.siteUrl ?? null,
        });
      }

      hasNextPage = Boolean(payload.data?.Page?.pageInfo?.hasNextPage);
      page += 1;
    }
  }

  return releases;
}
