import type { EntryStatus, LibraryEntry } from '../types/library';
import type { MediaMetadata } from '../types/media';

export interface ProgressUpdateResult {
  progress: number;
  status: EntryStatus;
  autoCompleted: boolean;
}

/**
 * Computes the next progress and status when incrementing (+1) an entry.
 * Automatically transitions status to COMPLETED when reaching totalUnits.
 */
export function computeIncrementProgress(
  entry: Pick<LibraryEntry, 'progress' | 'status'>,
  totalUnits: number | null | undefined,
  delta = 1
): ProgressUpdateResult {
  const safeCurrent = Math.max(0, Math.floor(entry.progress));
  const rawNext = Math.max(0, safeCurrent + Math.floor(delta));

  const hasValidTotal = typeof totalUnits === 'number' && Number.isFinite(totalUnits) && totalUnits > 0;
  const nextProgress = hasValidTotal ? Math.min(rawNext, totalUnits) : rawNext;

  const reachedEnd = hasValidTotal && nextProgress >= totalUnits;
  const nextStatus: EntryStatus = reachedEnd
    ? 'COMPLETED'
    : entry.status === 'PLANNING' && nextProgress > 0
      ? 'WATCHING'
      : entry.status;

  return {
    progress: nextProgress,
    status: nextStatus,
    autoCompleted: reachedEnd && entry.status !== 'COMPLETED',
  };
}

/**
 * Computes progress percentage (0..100) for progress bars.
 */
export function computeProgressPercent(progress: number, totalUnits: number | null | undefined): number {
  if (typeof totalUnits !== 'number' || totalUnits <= 0) {
    return progress > 0 ? 15 : 0;
  }
  return Math.max(0, Math.min(100, Math.round((progress / totalUnits) * 100)));
}

/**
 * Returns how many already-aired episodes are available beyond the user's current progress
 * for a WATCHING anime (e.g. nextAiringEpisode is 14 => 13 aired; user at 11 => 2 behind).
 */
export function getBehindEpisodeCount(
  entry: Pick<LibraryEntry, 'type' | 'status' | 'progress'>,
  media: Pick<MediaMetadata, 'status' | 'episodes' | 'nextAiringEpisode'> | null | undefined
): number {
  if (!media || entry.type !== 'ANIME' || entry.status !== 'WATCHING') {
    return 0;
  }

  if (media.status === 'RELEASING' && media.nextAiringEpisode) {
    const airedCount = Math.max(0, media.nextAiringEpisode.episode - 1);
    return Math.max(0, airedCount - entry.progress);
  }

  if (media.status === 'FINISHED' && typeof media.episodes === 'number' && media.episodes > 0) {
    return Math.max(0, media.episodes - entry.progress);
  }

  return 0;
}
