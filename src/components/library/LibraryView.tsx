import { useMemo, useState } from 'react';
import { Compass, RefreshCw, Star } from 'lucide-react';
import {
  DEFAULT_LIBRARY_FILTERS,
  filterLibraryEntries,
  type LibraryFilterState,
} from '../../domain/filters';
import type { EntryStatus, LibraryEntry } from '../../types/library';
import type { MediaMetadata, MediaType } from '../../types/media';
import { SkeletonGrid } from '../ui/SkeletonCard';
import { EditEntryModal } from './EditEntryModal';
import { MediaCard } from './MediaCard';

interface LibraryViewProps {
  entries: LibraryEntry[];
  mediaMap: Map<number, MediaMetadata>;
  loading: boolean;
  metadataLoading: boolean;
  onRefreshMetadata: () => void;
  onIncrement: (entry: LibraryEntry, media: MediaMetadata | null) => Promise<void>;
  onToggleFavorite: (entry: LibraryEntry) => Promise<void>;
  onUpdateEntry: (
    entry: LibraryEntry,
    updates: {
      status: EntryStatus;
      progress: number;
      isFavorite: boolean;
      customUrl: string | null;
    }
  ) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onGoDiscover: () => void;
}

const TYPE_PILLS: Array<{ value: MediaType | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'ANIME', label: 'Anime' },
  { value: 'MANGA', label: 'Mangá' },
];

const STATUS_PILLS: Array<{ value: EntryStatus | 'ALL'; label: string }> = [
  { value: 'WATCHING', label: 'Acompanhando' },
  { value: 'PLANNING', label: 'Na fila' },
  { value: 'PAUSED', label: 'Pausado' },
  { value: 'COMPLETED', label: 'Concluído' },
  { value: 'ALL', label: 'Todos' },
];

export function LibraryView({
  entries,
  mediaMap,
  loading,
  metadataLoading,
  onRefreshMetadata,
  onIncrement,
  onToggleFavorite,
  onUpdateEntry,
  onDeleteEntry,
  onGoDiscover,
}: LibraryViewProps) {
  const [filters, setFilters] = useState<LibraryFilterState>(DEFAULT_LIBRARY_FILTERS);
  const [editingEntry, setEditingEntry] = useState<LibraryEntry | null>(null);

  const filtered = useMemo(() => filterLibraryEntries(entries, filters), [entries, filters]);

  return (
    <section className="space-y-4">
      {/* Type + Favorites + Refresh Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-2xl border border-white/10 bg-[#151C2C] p-1">
          {TYPE_PILLS.map((pill) => (
            <button
              key={pill.value}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, type: pill.value }))}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filters.type === pill.value
                  ? 'bg-[#6366F1] text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, onlyFavorites: !f.onlyFavorites }))}
            aria-pressed={filters.onlyFavorites}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              filters.onlyFavorites
                ? 'border-amber-400/40 bg-amber-400/15 text-amber-300'
                : 'border-white/10 bg-[#151C2C] text-slate-300 hover:border-white/20'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${filters.onlyFavorites ? 'fill-amber-400' : ''}`} />
            <span>Favoritos</span>
          </button>

          {entries.length > 0 && (
            <button
              type="button"
              onClick={onRefreshMetadata}
              disabled={metadataLoading}
              aria-label="Atualizar metadados do AniList"
              title="Atualizar capas e episódios"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#151C2C] text-slate-300 transition hover:border-white/20 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${metadataLoading ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* Status Pills */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {STATUS_PILLS.map((pill) => (
          <button
            key={pill.value}
            type="button"
            onClick={() => setFilters((f) => ({ ...f, status: pill.value }))}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              filters.status === pill.value
                ? 'border-[#06B6D4]/50 bg-[#06B6D4]/15 text-[#06B6D4]'
                : 'border-white/10 bg-[#151C2C] text-slate-400 hover:text-slate-200'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Grid or States */}
      {loading ? (
        <SkeletonGrid count={6} />
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-[#151C2C]/60 px-6 py-12 text-center">
          <p className="font-display text-sm font-semibold text-white">
            {entries.length === 0
              ? 'Sua estante está vazia'
              : 'Nenhuma obra encontrada neste filtro'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {entries.length === 0
              ? 'Explore animes e mangás em alta para começar a acompanhar seu progresso.'
              : 'Tente alternar o status, o tipo ou desativar o filtro de favoritos.'}
          </p>
          {entries.length === 0 && (
            <button
              type="button"
              onClick={onGoDiscover}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-500"
            >
              <Compass className="h-4 w-4" />
              Ir para Descobrir
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
          {filtered.map((entry) => {
            const media = mediaMap.get(entry.anilistId) ?? null;
            return (
              <MediaCard
                key={entry.id}
                entry={entry}
                media={media}
                onIncrement={() => void onIncrement(entry, media)}
                onToggleFavorite={() => void onToggleFavorite(entry)}
                onEdit={() => setEditingEntry(entry)}
              />
            );
          })}
        </div>
      )}

      {editingEntry && (
        <EditEntryModal
          entry={editingEntry}
          media={mediaMap.get(editingEntry.anilistId) ?? null}
          onClose={() => setEditingEntry(null)}
          onSave={(updates) => onUpdateEntry(editingEntry, updates)}
          onDelete={() => onDeleteEntry(editingEntry.id)}
        />
      )}
    </section>
  );
}
