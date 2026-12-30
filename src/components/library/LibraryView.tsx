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
  dynamicColors: boolean;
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
  onInspectMedia: (media: MediaMetadata, entry: LibraryEntry) => void;
  onCopyTitle: (title: string) => void;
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
  dynamicColors,
  onRefreshMetadata,
  onIncrement,
  onToggleFavorite,
  onUpdateEntry,
  onDeleteEntry,
  onGoDiscover,
  onInspectMedia,
  onCopyTitle,
}: LibraryViewProps) {
  const [filters, setFilters] = useState<LibraryFilterState>(DEFAULT_LIBRARY_FILTERS);
  const [editingEntry, setEditingEntry] = useState<LibraryEntry | null>(null);

  const filtered = useMemo(() => filterLibraryEntries(entries, filters), [entries, filters]);

  return (
    <section className="space-y-4">
      {/* Type + Favorites Row (clean, breathing room) */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-2xl border border-white/10 bg-[var(--bg-card)] p-1">
          {TYPE_PILLS.map((pill) => {
            const active = filters.type === pill.value;
            return (
              <button
                key={pill.value}
                type="button"
                onClick={() => setFilters((f) => ({ ...f, type: pill.value }))}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  active ? 'shadow-sm' : 'text-slate-400 hover:text-slate-200'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }
                    : undefined
                }
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setFilters((f) => ({ ...f, onlyFavorites: !f.onlyFavorites }))}
          aria-pressed={filters.onlyFavorites}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            filters.onlyFavorites
              ? 'border-amber-400/40 bg-amber-400/15 text-amber-300'
              : 'border-white/10 bg-[var(--bg-card)] text-slate-300 hover:border-white/20'
          }`}
        >
          <Star className={`h-3.5 w-3.5 ${filters.onlyFavorites ? 'fill-amber-400' : ''}`} />
          <span>Favoritos</span>
        </button>
      </div>

      {/* Status Pills */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
        {STATUS_PILLS.map((pill) => {
          const active = filters.status === pill.value;
          return (
            <button
              key={pill.value}
              type="button"
              onClick={() => setFilters((f) => ({ ...f, status: pill.value }))}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                active ? '' : 'border-white/10 bg-[var(--bg-card)] text-slate-400 hover:text-slate-200'
              }`}
              style={
                active
                  ? {
                      borderColor: 'color-mix(in srgb, var(--accent) 55%, transparent)',
                      backgroundColor: 'color-mix(in srgb, var(--accent) 16%, transparent)',
                      color: 'var(--accent)',
                    }
                  : undefined
              }
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Section Header with subtle sync action */}
      {entries.length > 0 && (
        <div className="flex items-center justify-between pt-0.5">
          <p className="text-xs font-medium text-slate-400">
            <span className="font-display font-bold text-slate-200">Sua Estante</span>{' '}
            <span>
              ({filtered.length} {filtered.length === 1 ? 'obra' : 'obras'})
            </span>
          </p>
          <button
            type="button"
            onClick={onRefreshMetadata}
            disabled={metadataLoading}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-400 transition hover:bg-white/5 hover:text-slate-200 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${metadataLoading ? 'animate-spin' : ''}`} />
            <span>{metadataLoading ? 'Sincronizando...' : 'Atualizar capas'}</span>
          </button>
        </div>
      )}

      {/* Grid or States */}
      {loading ? (
        <SkeletonGrid count={6} />
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-[var(--bg-card)]/60 px-6 py-12 text-center">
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
              className="mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-md transition hover:brightness-110"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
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
                dynamicColors={dynamicColors}
                onIncrement={() => void onIncrement(entry, media)}
                onToggleFavorite={() => void onToggleFavorite(entry)}
                onEdit={() => setEditingEntry(entry)}
                onInspect={media ? () => onInspectMedia(media, entry) : undefined}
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
          onCopyTitle={onCopyTitle}
          onSave={(updates) => onUpdateEntry(editingEntry, updates)}
          onDelete={() => onDeleteEntry(editingEntry.id)}
        />
      )}
    </section>
  );
}
