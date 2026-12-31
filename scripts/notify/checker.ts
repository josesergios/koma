export interface WatchedAnimeRecord {
  userId: string;
  anilistId: number;
  type: 'ANIME' | 'MANGA';
  status: 'WATCHING' | 'PLANNING' | 'PAUSED' | 'COMPLETED';
  customUrl?: string | null;
}

export interface ReleasedEpisode {
  anilistId: number;
  title: string;
  episode: number;
  airingAtSec: number;
  siteUrl?: string | null;
}

export interface NotificationDispatch {
  logId: string;
  userId: string;
  anilistId: number;
  episode: number;
  title: string;
  body: string;
  url: string;
}

export const DEFAULT_WINDOW_SEC = 75 * 60; // 75 minutes to tolerate GitHub Actions cron jitter

export function makeNotificationLogId(userId: string, anilistId: number, episode: number): string {
  return `${userId}_${anilistId}_ep${episode}`;
}

/**
 * Pure function that selects which users should receive a push alert for episodes
 * aired within [nowSec - windowSec, nowSec], skipping duplicates already in sentLogIds.
 */
export function selectNotificationsToSend(params: {
  entries: WatchedAnimeRecord[];
  releases: ReleasedEpisode[];
  sentLogIds: ReadonlySet<string>;
  nowSec: number;
  windowSec?: number;
}): NotificationDispatch[] {
  const windowSec = params.windowSec ?? DEFAULT_WINDOW_SEC;
  const windowStartSec = params.nowSec - windowSec;

  // Index recently aired episodes by anilistId
  const releasesByMedia = new Map<number, ReleasedEpisode[]>();
  for (const rel of params.releases) {
    if (rel.airingAtSec < windowStartSec || rel.airingAtSec > params.nowSec) {
      continue;
    }
    const list = releasesByMedia.get(rel.anilistId) ?? [];
    list.push(rel);
    releasesByMedia.set(rel.anilistId, list);
  }

  const dispatches: NotificationDispatch[] = [];
  const seenInRun = new Set<string>();

  for (const entry of params.entries) {
    if (entry.type !== 'ANIME') {
      continue;
    }
    if (entry.status !== 'WATCHING' && entry.status !== 'PLANNING') {
      continue;
    }

    const matchingReleases = releasesByMedia.get(entry.anilistId);
    if (!matchingReleases) continue;

    for (const rel of matchingReleases) {
      // Queued / upcoming anime only trigger a premiere notification on Episode 1
      if (entry.status === 'PLANNING' && rel.episode !== 1) {
        continue;
      }

      const logId = makeNotificationLogId(entry.userId, entry.anilistId, rel.episode);
      if (params.sentLogIds.has(logId) || seenInRun.has(logId)) {
        continue;
      }
      seenInRun.add(logId);

      const isPremiereAlert = entry.status === 'PLANNING' && rel.episode === 1;
      dispatches.push({
        logId,
        userId: entry.userId,
        anilistId: entry.anilistId,
        episode: rel.episode,
        title: isPremiereAlert
          ? `Estreou! — ${rel.title}`
          : `${rel.title} — Ep. ${rel.episode}`,
        body: isPremiereAlert
          ? `O episódio 1 de ${rel.title} acabou de estrear!`
          : `O episódio ${rel.episode} de ${rel.title} acabou de sair!`,
        url: entry.customUrl || rel.siteUrl || './',
      });
    }
  }

  return dispatches;
}

export function isExpiredSubscriptionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const statusCode = (err as { statusCode?: number }).statusCode;
  return statusCode === 404 || statusCode === 410;
}
