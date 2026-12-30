import type { EnrichedLibraryEntry } from '../types/library';

export interface RadarReleaseItem {
  entryId: string;
  anilistId: number;
  title: string;
  coverImage: string;
  episode: number;
  airingAtMs: number;
  weekdayLabel: string;
  timeLabel: string;
  countdownLabel: string;
  customUrl: string | null;
  siteUrl: string | null;
}

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
const TIME_FORMATTER = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
});

export function formatCountdown(airingAtMs: number, nowMs: number): string {
  const diffSec = Math.floor((airingAtMs - nowMs) / 1000);
  if (diffSec <= 0) {
    return 'Lançado agora';
  }

  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${Math.max(1, minutes)}m`;
}

function capitalize(text: string): string {
  return text.length > 0 ? text[0].toUpperCase() + text.slice(1) : text;
}

/**
 * Extracts currently releasing anime from the user's library, sorted by next airing time.
 */
export function buildRadarReleases(
  items: EnrichedLibraryEntry[],
  nowMs = Date.now()
): RadarReleaseItem[] {
  const releases: RadarReleaseItem[] = [];

  for (const { entry, media } of items) {
    if (!media || media.type !== 'ANIME') continue;
    if (media.status !== 'RELEASING' || !media.nextAiringEpisode) continue;

    const airingAtMs = media.nextAiringEpisode.airingAt * 1000;
    const date = new Date(airingAtMs);

    releases.push({
      entryId: entry.id,
      anilistId: entry.anilistId,
      title: media.title,
      coverImage: media.coverImage,
      episode: media.nextAiringEpisode.episode,
      airingAtMs,
      weekdayLabel: capitalize(WEEKDAY_FORMATTER.format(date)),
      timeLabel: TIME_FORMATTER.format(date),
      countdownLabel: formatCountdown(airingAtMs, nowMs),
      customUrl: entry.customUrl,
      siteUrl: media.siteUrl,
    });
  }

  return releases.sort((a, b) => a.airingAtMs - b.airingAtMs);
}
