import type { EnrichedLibraryEntry } from '../types/library';

export interface RadarReleaseItem {
  entryId: string;
  anilistId: number;
  title: string;
  englishTitle: string | null;
  romajiTitle: string | null;
  progress: number;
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

export const LONG_HIATUS_DAYS = 30;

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

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatDayMonth(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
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
      englishTitle: media.englishTitle,
      romajiTitle: media.romajiTitle,
      progress: entry.progress,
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

const WEEKDAY_SHORT_FORMATTER = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const MONTH_SHORT_NAMES = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

type ScheduleMediaLike =
  | {
      status?: string;
      nextAiringEpisode?: { airingAt: number; episode: number } | null;
      startDate?: { year: number | null; month: number | null; day: number | null } | null;
    }
  | null
  | undefined;

/**
 * Returns true when an anime's next airing episode is 30+ days away (long break / hiatus).
 */
export function isLongHiatusRelease(media: ScheduleMediaLike, nowMs = Date.now()): boolean {
  if (!media?.nextAiringEpisode) return false;
  const diffDays = Math.floor((media.nextAiringEpisode.airingAt * 1000 - nowMs) / 86_400_000);
  return diffDays >= LONG_HIATUS_DAYS;
}

/**
 * Formats a concise, unambiguous release schedule badge for cards:
 * - Today / Tomorrow: "Hoje • 14:15" / "Amanhã • 14:15"
 * - Within 6 days (this week): "Dom • 14:15"
 * - 7–29 days away: "10/01 • em 9d"
 * - 30+ days away (long break): "Volta 04/04"
 * - Upcoming with startDate: "Estreia 04/01/2027" or "Estreia Jan/2027"
 */
export function formatCardReleaseSchedule(
  media: ScheduleMediaLike,
  nowMs = Date.now()
): string | null {
  if (!media) return null;

  if (media.nextAiringEpisode) {
    const airingAtMs = media.nextAiringEpisode.airingAt * 1000;
    const date = new Date(airingAtMs);
    const today = new Date(nowMs);
    const tomorrow = new Date(nowMs + 86_400_000);
    const time = TIME_FORMATTER.format(date);
    const diffDays = Math.floor((airingAtMs - nowMs) / 86_400_000);

    if (isSameCalendarDay(date, today)) return `Hoje • ${time}`;
    if (isSameCalendarDay(date, tomorrow)) return `Amanhã • ${time}`;
    if (diffDays < 7) {
      const dayRaw = WEEKDAY_SHORT_FORMATTER.format(date).replace('.', '');
      return `${capitalize(dayRaw)} • ${time}`;
    }
    const ddmm = formatDayMonth(date);
    if (diffDays >= LONG_HIATUS_DAYS) {
      return `Volta ${ddmm}`;
    }
    return `${ddmm} • em ${diffDays}d`;
  }

  if (media.status === 'NOT_YET_RELEASED' && media.startDate?.year) {
    const { year, month, day } = media.startDate;
    if (month && day) {
      const dd = String(day).padStart(2, '0');
      const mm = String(month).padStart(2, '0');
      return `Estreia ${dd}/${mm}/${year}`;
    }
    if (month && month >= 1 && month <= 12) {
      return `Estreia ${MONTH_SHORT_NAMES[month - 1]}/${year}`;
    }
    return `Estreia ${year}`;
  }

  return null;
}

/**
 * Formats a richer release schedule label for the Detail modal so users never confuse
 * next-week or hiatus episodes with this week's airing.
 */
export function formatDetailReleaseSchedule(
  media: ScheduleMediaLike,
  nowMs = Date.now()
): string | null {
  if (!media) return null;

  if (media.nextAiringEpisode) {
    const airingAtMs = media.nextAiringEpisode.airingAt * 1000;
    const date = new Date(airingAtMs);
    const today = new Date(nowMs);
    const tomorrow = new Date(nowMs + 86_400_000);
    const time = TIME_FORMATTER.format(date);
    const diffDays = Math.floor((airingAtMs - nowMs) / 86_400_000);
    const dayRaw = WEEKDAY_SHORT_FORMATTER.format(date).replace('.', '');
    const day = capitalize(dayRaw);
    const ddmm = formatDayMonth(date);

    if (isSameCalendarDay(date, today)) return `Hoje • ${time}`;
    if (isSameCalendarDay(date, tomorrow)) return `Amanhã • ${time}`;
    if (diffDays < 7) {
      return diffDays >= 2 ? `${day} • ${time} (em ${diffDays}d)` : `${day} • ${time}`;
    }
    if (diffDays >= LONG_HIATUS_DAYS) {
      return `Volta ${day}, ${ddmm} (em ${diffDays}d)`;
    }
    return `${day}, ${ddmm} • ${time} (em ${diffDays}d)`;
  }

  return formatCardReleaseSchedule(media, nowMs);
}

/**
 * Formats the launch date of a specific season/title from AniList startDate:
 * - { year: 2024, month: 10, day: 5 } -> "Out/2024"
 * - { year: 2024, month: null, day: null } -> "2024"
 */
export function formatMediaLaunchDate(
  startDate?: { year: number | null; month: number | null; day: number | null } | null
): string | null {
  if (!startDate?.year) return null;
  if (startDate.month && startDate.month >= 1 && startDate.month <= 12) {
    return `${MONTH_SHORT_NAMES[startDate.month - 1]}/${startDate.year}`;
  }
  return String(startDate.year);
}
