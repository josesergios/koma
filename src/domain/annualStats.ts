import { getGenreLabelPt } from './genres';
import type { EnrichedLibraryEntry } from '../types/library';
import { resolveMediaTitle, type MediaType, type TitleLanguage } from '../types/media';

const MINUTES_PER_EPISODE = 24;

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export interface AnnualTopWork {
  entryId: string;
  title: string;
  coverImage: string;
  rating: number | null;
  type: MediaType;
}

export interface AnnualGenreStat {
  genre: string;
  label: string;
  count: number;
  percent: number;
}

export interface AnnualReport {
  year: number;
  completedCount: number;
  animeCount: number;
  mangaCount: number;
  totalEpisodes: number;
  totalChapters: number;
  estimatedHoursWatched: number;
  averageRating: number | null;
  ratedCount: number;
  topRated: AnnualTopWork[];
  topGenres: AnnualGenreStat[];
  bestMonth: { monthName: string; count: number } | null;
  animeFormats: { seriesCount: number; movieCount: number; otherCount: number };
  ratingBuckets: { high: number; mid: number; low: number };
}

/**
 * Returns sorted descending list of years to display in the report selector
 * (always includes `currentYear` plus any year with completed entries).
 */
export function getAvailableReportYears(
  items: EnrichedLibraryEntry[],
  currentYear = new Date().getFullYear()
): number[] {
  const years = new Set<number>([currentYear]);
  for (const { entry } of items) {
    if (entry.status !== 'COMPLETED') continue;
    const y = new Date(entry.updatedAt).getFullYear();
    if (Number.isFinite(y) && y >= 2000 && y <= currentYear + 1) {
      years.add(y);
    }
  }
  return [...years].sort((a, b) => b - a);
}

/**
 * Computes the annual summary report for entries marked COMPLETED in `year`.
 */
export function computeAnnualReport(
  items: EnrichedLibraryEntry[],
  year: number,
  titleLanguage: TitleLanguage = 'romaji'
): AnnualReport {
  const completedInYear = items.filter(({ entry }) => {
    if (entry.status !== 'COMPLETED') return false;
    return new Date(entry.updatedAt).getFullYear() === year;
  });

  let animeCount = 0;
  let mangaCount = 0;
  let totalEpisodes = 0;
  let totalChapters = 0;
  let ratingSum = 0;
  let ratedCount = 0;
  const animeFormats = { seriesCount: 0, movieCount: 0, otherCount: 0 };
  const ratingBuckets = { high: 0, mid: 0, low: 0 };
  const genreCounts = new Map<string, number>();
  const monthCounts = new Map<number, number>();

  for (const { entry, media } of completedInYear) {
    const progress = Math.max(0, entry.progress);
    if (entry.type === 'ANIME') {
      animeCount += 1;
      totalEpisodes += progress;
      const fmt = media?.format;
      if (fmt === 'MOVIE') animeFormats.movieCount += 1;
      else if (fmt === 'OVA' || fmt === 'ONA' || fmt === 'SPECIAL' || fmt === 'MUSIC') {
        animeFormats.otherCount += 1;
      } else {
        animeFormats.seriesCount += 1;
      }
    } else {
      mangaCount += 1;
      totalChapters += progress;
    }

    if (typeof entry.rating === 'number' && entry.rating >= 1 && entry.rating <= 10) {
      ratingSum += entry.rating;
      ratedCount += 1;
      if (entry.rating >= 9) ratingBuckets.high += 1;
      else if (entry.rating >= 7) ratingBuckets.mid += 1;
      else ratingBuckets.low += 1;
    }

    const monthIdx = new Date(entry.updatedAt).getMonth();
    monthCounts.set(monthIdx, (monthCounts.get(monthIdx) ?? 0) + 1);

    for (const g of media?.genres ?? []) {
      genreCounts.set(g, (genreCounts.get(g) ?? 0) + 1);
    }
  }

  const topRated: AnnualTopWork[] = [...completedInYear]
    .sort((a, b) => {
      const rA = a.entry.rating ?? -1;
      const rB = b.entry.rating ?? -1;
      if (rB !== rA) return rB - rA;
      return b.entry.updatedAt - a.entry.updatedAt;
    })
    .slice(0, 3)
    .map(({ entry, media }) => ({
      entryId: entry.id,
      title: resolveMediaTitle(media, titleLanguage, `Obra #${entry.anilistId}`),
      coverImage: media?.coverImage ?? '',
      rating: entry.rating ?? null,
      type: entry.type,
    }));

  const sortedGenres = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3);
  const maxGenreCount = sortedGenres[0]?.[1] ?? 1;
  const topGenres: AnnualGenreStat[] = sortedGenres.map(([genre, count]) => ({
    genre,
    label: getGenreLabelPt(genre),
    count,
    percent: Math.round((count / maxGenreCount) * 100),
  }));

  let bestMonth: { monthName: string; count: number } | null = null;
  for (const [mIdx, count] of monthCounts.entries()) {
    if (!bestMonth || count > bestMonth.count) {
      bestMonth = { monthName: MONTH_NAMES_PT[mIdx] ?? '', count };
    }
  }

  return {
    year,
    completedCount: completedInYear.length,
    animeCount,
    mangaCount,
    totalEpisodes,
    totalChapters,
    estimatedHoursWatched: Math.round((totalEpisodes * MINUTES_PER_EPISODE) / 60),
    averageRating: ratedCount > 0 ? Math.round((ratingSum / ratedCount) * 10) / 10 : null,
    ratedCount,
    topRated,
    topGenres,
    bestMonth,
    animeFormats,
    ratingBuckets,
  };
}

/**
 * Formats a concise PT-BR text summary ready to share on WhatsApp or copy to clipboard.
 */
export function formatAnnualShareText(report: AnnualReport): string {
  const parts: string[] = [
    `Meu ${report.year} no Koma: ${report.completedCount} ${report.completedCount === 1 ? 'obra concluída' : 'obras concluídas'} (${report.animeCount} animes, ${report.mangaCount} mangás)`,
  ];
  if (report.totalEpisodes > 0 || report.totalChapters > 0) {
    const vol = [
      report.totalEpisodes > 0 ? `${report.totalEpisodes} eps (~${report.estimatedHoursWatched}h)` : null,
      report.totalChapters > 0 ? `${report.totalChapters} caps` : null,
    ]
      .filter(Boolean)
      .join(' e ');
    parts.push(vol);
  }
  if (report.averageRating !== null) {
    parts.push(`Nota média ${report.averageRating}/10`);
  }
  if (report.topGenres[0]) {
    parts.push(`Top gênero: ${report.topGenres[0].label}`);
  }
  return parts.join(' • ');
}
