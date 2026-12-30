import type { AnimeSeason } from '../types/media';

export interface SeasonSelection {
  season: AnimeSeason;
  year: number;
}

export const SEASON_LABELS: Record<AnimeSeason, string> = {
  WINTER: 'Inverno',
  SPRING: 'Primavera',
  SUMMER: 'Verão',
  FALL: 'Outono',
};

const SEASON_ORDER: AnimeSeason[] = ['WINTER', 'SPRING', 'SUMMER', 'FALL'];

/**
 * Returns the current anime season (Northern Hemisphere / AniList convention).
 * Jan-Mar: WINTER, Apr-Jun: SPRING, Jul-Sep: SUMMER, Oct-Dec: FALL.
 */
export function getCurrentAnimeSeason(date = new Date()): SeasonSelection {
  const month = date.getMonth(); // 0..11
  const year = date.getFullYear();
  if (month <= 2) return { season: 'WINTER', year };
  if (month <= 5) return { season: 'SPRING', year };
  if (month <= 8) return { season: 'SUMMER', year };
  return { season: 'FALL', year };
}

export function shiftAnimeSeason(current: SeasonSelection, offset: number): SeasonSelection {
  const totalIndex = current.year * 4 + SEASON_ORDER.indexOf(current.season) + offset;
  const nextYear = Math.floor(totalIndex / 4);
  const seasonIdx = ((totalIndex % 4) + 4) % 4;
  return { season: SEASON_ORDER[seasonIdx], year: nextYear };
}

export function formatSeasonLabel(sel: SeasonSelection): string {
  return `${SEASON_LABELS[sel.season]} ${sel.year}`;
}
