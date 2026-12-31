import { useMemo, useState } from 'react';
import { CloudUpload, Compass, RefreshCw, Search, Star, X } from 'lucide-react';
import { computeProgressPercent, getBehindEpisodeCount } from '../../domain/entryRules';
import {
  DEFAULT_LIBRARY_FILTERS,
  filterLibraryEntries,
  type LibraryFilterState,
} from '../../domain/filters';
import type { LibraryLayout, LibrarySort } from '../../domain/theme';
import type { EntryStatus, LibraryEntry } from '../../types/library';
import {
  getMediaTotalUnits,
  resolveMediaTitle,
  type MediaMetadata,
  type MediaType,
  type TitleLanguage,
} from '../../types/media';
import { SkeletonGrid } from '../ui/SkeletonCard';
import { EditEntryModal } from './EditEntryModal';
import { MediaCard } from './MediaCard';

interface LibraryViewProps {
  entries: LibraryEntry[];
  mediaMap: Map<number, MediaMetadata>;
  loading: boolean;
  metadataLoading: boolean;
  dynamicColors: boolean;
  blurAdultCovers: boolean;
  layout: LibraryLayout;
  titleLanguage: TitleLanguage;
  sortBy: LibrarySort;
  pendingLocalCount: number;
  onMigrateLocal: () => Promise<void>;
  onDiscardLocal: () => void;
  onRefreshMetadata: () => void;
  onIncrement: (entry: LibraryEntry, media: MediaMetadata | null) => Promise<void>;
  onDecrement: (entry: LibraryEntry, media: MediaMetadata | null) => Promise<void>;
  onToggleFavorite: (entry: LibraryEntry) => Promise<void>;
  onUpdateEntry: (
    entry: LibraryEntry,
    updates: {
      status: EntryStatus;
      progress: number;
      isFavorite: boolean;
      customUrl: string | null;
      rating: number | null;
      notes: string | null;
      blurCover: boolean;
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

const STATUS_PILLS: Array<{ value: EntryStatus | 'ALL' | 'BEHIND'; label: string }> = [
  { value: 'WATCHING', label: 'Acompanhando' },
  { value: 'BEHIND', label: 'Atrasados' },
  { value: 'PLANNING', label: 'Na fila' },
  { value: 'PAUSED', label: 'Pausado' },
  { value: 'COMPLETED', label: 'Concluído' },
  { value: 'ALL', label: 'Todos' },
];

type ReleaseFilter = 'ALL' | 'RELEASING' | 'FINISHED';

const RELEASE_STATUS_SEARCH_TERMS: Record<string, string> = {
  RELEASING: 'em andamento lancamento',
  FINISHED: 'finalizado completo concluido',
  NOT_YET_RELEASED: 'em breve estreia',
  HIATUS: 'hiato pausado',
  CANCELLED: 'cancelado',
};

function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function LibraryView({
  entries,
  mediaMap,
  loading,
  metadataLoading,
  dynamicColors,
  blurAdultCovers,
  layout,
  titleLanguage,
  sortBy,
  pendingLocalCount,
  onMigrateLocal,
  onDiscardLocal,
  onRefreshMetadata,
  onIncrement,
  onDecrement,
  onToggleFavorite,
  onUpdateEntry,
  onDeleteEntry,
  onGoDiscover,
  onInspectMedia,
  onCopyTitle,
}: LibraryViewProps) {
  const [filters, setFilters] = useState<LibraryFilterState>(DEFAULT_LIBRARY_FILTERS);
  const [onlyBehind, setOnlyBehind] = useState(false);
  const [releaseFilter, setReleaseFilter] = useState<ReleaseFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingEntry, setEditingEntry] = useState<LibraryEntry | null>(null);
  const [migrating, setMigrating] = useState(false);

  const behindTotalCount = useMemo(
    () =>
      entries.filter((e) => getBehindEpisodeCount(e, mediaMap.get(e.anilistId)) > 0).length,
    [entries, mediaMap]
  );

  const filtered = useMemo(() => {
    const base = onlyBehind
      ? filterLibraryEntries(entries, { ...filters, status: 'WATCHING' }).filter(
          (entry) => getBehindEpisodeCount(entry, mediaMap.get(entry.anilistId)) > 0
        )
      : filterLibraryEntries(entries, filters);

    const byRelease =
      releaseFilter === 'ALL'
        ? base
        : base.filter((entry) => mediaMap.get(entry.anilistId)?.status === releaseFilter);

    const q = normalizeSearch(searchQuery.trim());
    const matched = q
      ? byRelease.filter((entry) => {
          const media = mediaMap.get(entry.anilistId);
          if (!media) return String(entry.anilistId).includes(q);
          const haystack = normalizeSearch(
            [
              media.title,
              media.romajiTitle,
              media.englishTitle,
              media.nativeTitle,
              media.studio,
              ...(media.genres ?? []),
              RELEASE_STATUS_SEARCH_TERMS[media.status] ?? '',
              entry.notes,
            ]
              .filter(Boolean)
              .join(' ')
          );
          return haystack.includes(q);
        })
      : byRelease;

    if (sortBy === 'recent') return matched;

    return [...matched].sort((a, b) => {
      const mA = mediaMap.get(a.anilistId);
      const mB = mediaMap.get(b.anilistId);

      if (sortBy === 'title') {
        const tA = resolveMediaTitle(mA, titleLanguage, a.id);
        const tB = resolveMediaTitle(mB, titleLanguage, b.id);
        return tA.localeCompare(tB);
      }
      if (sortBy === 'progress') {
        const pA = computeProgressPercent(a.progress, getMediaTotalUnits(mA));
        const pB = computeProgressPercent(b.progress, getMediaTotalUnits(mB));
        return pB - pA;
      }
      if (sortBy === 'score') {
        const sA = a.rating ? a.rating * 10 : (mA?.averageScore ?? 0);
        const sB = b.rating ? b.rating * 10 : (mB?.averageScore ?? 0);
        return sB - sA;
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [entries, filters, onlyBehind, releaseFilter, searchQuery, mediaMap, sortBy, titleLanguage]);

  const gridClass =
    layout === 'list'
      ? 'flex flex-col gap-2.5'
      : layout === 'grid3'
        ? 'grid grid-cols-3 gap-2.5 sm:grid-cols-4'
        : 'grid grid-cols-2 gap-3.5 sm:grid-cols-3';

  const handleMigrate = async () => {
    setMigrating(true);
    try {
      await onMigrateLocal();
    } finally {
      setMigrating(false);
    }
  };

  return (
    <section className="space-y-4">
      {/* Local -> Cloud Migration Banner */}
      {pendingLocalCount > 0 && (
        <div className="flex flex-col gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <CloudUpload className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <p className="text-xs text-slate-200">
              Encontramos <strong>{pendingLocalCount}</strong>{' '}
              {pendingLocalCount === 1 ? 'obra salva' : 'obras salvas'} localmente antes do login.
              Deseja importar para sua conta?
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onDiscardLocal}
              disabled={migrating}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:text-white"
            >
              Descartar
            </button>
            <button
              type="button"
              onClick={() => void handleMigrate()}
              disabled={migrating}
              className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {migrating ? 'Importando...' : 'Importar'}
            </button>
          </div>
        </div>
      )}

      {/* Type + Favorites Row */}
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
              ? 'border-amber-400/40 bg-amber-400/15 text-amber-400'
              : 'border-white/10 bg-[var(--bg-card)] text-slate-300 hover:border-white/20'
          }`}
        >
          <Star className={`h-3.5 w-3.5 ${filters.onlyFavorites ? 'fill-amber-400' : ''}`} />
          <span>Favoritos</span>
        </button>
      </div>

      {/* Status + Behind Pills */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
        {STATUS_PILLS.map((pill) => {
          const active = pill.value === 'BEHIND' ? onlyBehind : !onlyBehind && filters.status === pill.value;
          return (
            <button
              key={pill.value}
              type="button"
              onClick={() => {
                if (pill.value === 'BEHIND') {
                  setOnlyBehind(true);
                } else {
                  setOnlyBehind(false);
                  setFilters((f) => ({ ...f, status: pill.value as EntryStatus | 'ALL' }));
                }
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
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
              <span>{pill.label}</span>
              {pill.value === 'BEHIND' && behindTotalCount > 0 && (
                <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 text-[10px] font-bold text-emerald-400">
                  {behindTotalCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Quick Release Status Filter + Local Search */}
      {entries.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { value: 'RELEASING', label: 'Em andamento' },
              { value: 'FINISHED', label: 'Finalizados' },
            ] as const
          ).map((chip) => {
            const active = releaseFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => setReleaseFilter((cur) => (cur === chip.value ? 'ALL' : chip.value))}
                className={`rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition ${
                  active
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                    : 'border-white/10 bg-[var(--bg-card)] text-slate-400 hover:text-slate-200'
                }`}
              >
                {chip.label}
              </button>
            );
          })}

          {entries.length > 6 && (
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                inputMode="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar título, estúdio, gênero..."
                className="w-full rounded-xl border border-white/10 bg-[var(--bg-card)] py-1.5 pr-8 pl-9 text-xs text-white placeholder-slate-400 outline-none focus:border-white/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpar filtro"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Section Header */}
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
              : onlyBehind
                ? 'Você está em dia com todos os animes!'
                : 'Nenhuma obra encontrada neste filtro'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {entries.length === 0
              ? 'Explore animes da temporada e mangás em Descobrir para começar.'
              : onlyBehind
                ? 'Quando sair um episódio novo que você ainda não marcou, ele aparecerá aqui.'
                : 'Tente alterar o status ou o filtro de favoritos.'}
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
        <div className={gridClass}>
          {filtered.map((entry) => {
            const media = mediaMap.get(entry.anilistId) ?? null;
            return (
              <MediaCard
                key={entry.id}
                entry={entry}
                media={media}
                dynamicColors={dynamicColors}
                blurAdultCovers={blurAdultCovers}
                layout={layout}
                titleLanguage={titleLanguage}
                onIncrement={() => void onIncrement(entry, media)}
                onDecrement={() => void onDecrement(entry, media)}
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
          titleLanguage={titleLanguage}
          onClose={() => setEditingEntry(null)}
          onCopyTitle={onCopyTitle}
          onSave={(updates) => onUpdateEntry(editingEntry, updates)}
          onDelete={() => onDeleteEntry(editingEntry.id)}
        />
      )}
    </section>
  );
}
