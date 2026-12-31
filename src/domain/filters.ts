import type { EntryStatus, LibraryEntry } from '../types/library';
import type { MediaType } from '../types/media';

export interface LibraryFilterState {
  type: MediaType | 'ALL';
  status: EntryStatus | 'ALL';
  onlyFavorites: boolean;
}

export const DEFAULT_LIBRARY_FILTERS: LibraryFilterState = {
  type: 'ALL',
  status: 'WATCHING',
  onlyFavorites: false,
};

export function filterLibraryEntries(
  entries: LibraryEntry[],
  filters: LibraryFilterState
): LibraryEntry[] {
  return entries
    .filter((entry) => {
      if (filters.type !== 'ALL' && entry.type !== filters.type) {
        return false;
      }
      if (filters.status !== 'ALL') {
        if (filters.status === 'WATCHING') {
          if (entry.status !== 'WATCHING' || entry.progress <= 0) {
            return false;
          }
        } else if (filters.status === 'PLANNING') {
          const isUnstartedWatching = entry.status === 'WATCHING' && entry.progress === 0;
          if (entry.status !== 'PLANNING' && !isUnstartedWatching) {
            return false;
          }
        } else if (entry.status !== filters.status) {
          return false;
        }
      }
      if (filters.onlyFavorites && !entry.isFavorite) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.isFavorite !== b.isFavorite) {
        return a.isFavorite ? -1 : 1;
      }
      return b.updatedAt - a.updatedAt;
    });
}
