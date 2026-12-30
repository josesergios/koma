import type { EntryStatus, LibraryEntry } from '../types/library';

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
