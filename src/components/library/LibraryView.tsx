import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  CloudUpload,
  Compass,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react';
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
  matchesAnimeFormatFilter,
  resolveMediaTitle,
  type AnimeFormatFilter,
  type MediaMetadata,
  type MediaType,
  type TitleLanguage,
} from '../../types/media';
import { SkeletonGrid } from '../ui/SkeletonCard';
import { EditEntryModal } from './EditEntryModal';
import { MediaCard } from './MediaCard';
import { QuickActionsSheet } from './QuickActionsSheet';

const GENRE_LABEL_PT: Record<string, string> = {
  Action: 'Ação',
  Adventure: 'Aventura',
  Comedy: 'Comédia',
  Drama: 'Drama',
  Ecchi: 'Ecchi',
  Fantasy: 'Fantasia',
  Horror: 'Terror',
  'Mahou Shoujo': 'Mahou Shoujo',
  Mecha: 'Mecha',
  Music: 'Música',
  Mystery: 'Mistério',
  Psychological: 'Psicológico',
  Romance: 'Romance',
  'Sci-Fi': 'Sci-Fi',
  'Slice of Life': 'Slice of Life',
  Sports: 'Esportes',
  Supernatural: 'Sobrenatural',
  Thriller: 'Suspense',
};

interface LibraryViewProps {
  entries: LibraryEntry[];
  mediaMap: Map<number, MediaMetadata>;
  loading: boolean;
  dynamicColors: boolean;
  blurAdultCovers: boolean;
  layout: LibraryLayout;
  titleLanguage: TitleLanguage;
  sortBy: LibrarySort;
  onSelectSortBy: (sort: LibrarySort) => void;
  pendingLocalCount: number;
  resetSignal?: number;
  onMigrateLocal: () => Promise<void>;
  onDiscardLocal: () => void;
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
  onDeleteMany: (entryIds: string[]) => Promise<void>;
  onCompleteMany: (entryIds: string[]) => Promise<void>;
  onGoDiscover: () => void;
  onInspectMedia: (media: MediaMetadata, entry: LibraryEntry) => void;
  onCopyTitle: (title: string) => void;
}

const TYPE_PILLS: Array<{ value: MediaType | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'ANIME', label: 'Anime' },
  { value: 'MANGA', label: 'Mangá' },
];

type SpecialStatus = 'NONE' | 'BEHIND' | 'NOT_STARTED' | 'UPCOMING';

const STATUS_PILLS: Array<{
  value: EntryStatus | 'ALL' | 'BEHIND' | 'NOT_STARTED' | 'UPCOMING';
  label: string;
}> = [
  { value: 'WATCHING', label: 'Acompanhando' },
  { value: 'BEHIND', label: 'Atrasados' },
  { value: 'NOT_STARTED', label: 'Não iniciados' },
  { value: 'UPCOMING', label: 'Em breve' },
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
  dynamicColors,
  blurAdultCovers,
  layout,
  titleLanguage,
  sortBy,
  onSelectSortBy,
  pendingLocalCount,
  resetSignal = 0,
  onMigrateLocal,
  onDiscardLocal,
  onIncrement,
  onDecrement,
  onToggleFavorite,
  onUpdateEntry,
  onDeleteEntry,
  onDeleteMany,
  onCompleteMany,
  onGoDiscover,
  onInspectMedia,
  onCopyTitle,
}: LibraryViewProps) {
  const [filters, setFilters] = useState<LibraryFilterState>(DEFAULT_LIBRARY_FILTERS);
  const [specialStatus, setSpecialStatus] = useState<SpecialStatus>('NONE');
  const [releaseFilter, setReleaseFilter] = useState<ReleaseFilter>('ALL');
  const [animeFormat, setAnimeFormat] = useState<AnimeFormatFilter>('ALL');
  const [genreFilter, setGenreFilter] = useState<string>('ALL');
  const [showExtraFilters, setShowExtraFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingEntry, setEditingEntry] = useState<LibraryEntry | null>(null);
  const [menuEntry, setMenuEntry] = useState<LibraryEntry | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deletingBulk, setDeletingBulk] = useState(false);
  const [migrating, setMigrating] = useState(false);

  useEffect(() => {
    if (resetSignal === 0) return;
    setFilters(DEFAULT_LIBRARY_FILTERS);
    setSpecialStatus('NONE');
    setReleaseFilter('ALL');
    setAnimeFormat('ALL');
    setGenreFilter('ALL');
    setShowExtraFilters(false);
    setSearchQuery('');
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, [resetSignal]);

  const availableGenres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      if (filters.type !== 'ALL' && entry.type !== filters.type) continue;
      for (const g of mediaMap.get(entry.anilistId)?.genres ?? []) {
        counts.set(g, (counts.get(g) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
      .map(([g]) => g);
  }, [entries, filters.type, mediaMap]);

  const behindTotalCount = useMemo(
    () =>
      filterLibraryEntries(entries, { ...filters, status: 'WATCHING' }).filter(
        (e) => getBehindEpisodeCount(e, mediaMap.get(e.anilistId)) > 0
      ).length,
    [entries, filters, mediaMap]
  );

  const notStartedTotalCount = useMemo(
    () =>
      filterLibraryEntries(entries, { ...filters, status: 'ALL' }).filter(
        (e) =>
          e.progress === 0 &&
          e.status !== 'COMPLETED' &&
          mediaMap.get(e.anilistId)?.status !== 'NOT_YET_RELEASED'
      ).length,
    [entries, filters, mediaMap]
  );

  const upcomingTotalCount = useMemo(
    () =>
      filterLibraryEntries(entries, { ...filters, status: 'ALL' }).filter(
        (e) => mediaMap.get(e.anilistId)?.status === 'NOT_YET_RELEASED'
      ).length,
    [entries, filters, mediaMap]
  );

  const filtered = useMemo(() => {
    const base =
      specialStatus === 'BEHIND'
        ? filterLibraryEntries(entries, { ...filters, status: 'WATCHING' }).filter(
            (entry) => getBehindEpisodeCount(entry, mediaMap.get(entry.anilistId)) > 0
          )
        : specialStatus === 'NOT_STARTED'
          ? filterLibraryEntries(entries, { ...filters, status: 'ALL' }).filter(
              (entry) =>
                entry.progress === 0 &&
                entry.status !== 'COMPLETED' &&
                mediaMap.get(entry.anilistId)?.status !== 'NOT_YET_RELEASED'
            )
          : specialStatus === 'UPCOMING'
            ? filterLibraryEntries(entries, { ...filters, status: 'ALL' }).filter(
                (entry) => mediaMap.get(entry.anilistId)?.status === 'NOT_YET_RELEASED'
              )
            : filterLibraryEntries(entries, filters);

    const byRelease =
      releaseFilter === 'ALL'
        ? base
        : base.filter((entry) => mediaMap.get(entry.anilistId)?.status === releaseFilter);

    const byFormat =
      filters.type === 'ANIME' && animeFormat !== 'ALL'
        ? byRelease.filter((entry) =>
            matchesAnimeFormatFilter(mediaMap.get(entry.anilistId)?.format, animeFormat)
          )
        : byRelease;

    const byGenre =
      genreFilter === 'ALL'
        ? byFormat
        : byFormat.filter((entry) =>
            (mediaMap.get(entry.anilistId)?.genres ?? []).includes(genreFilter)
          );

    const q = normalizeSearch(searchQuery.trim());
    const matched = q
      ? byGenre.filter((entry) => {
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
      : byGenre;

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
  }, [
    entries,
    filters,
    specialStatus,
    releaseFilter,
    animeFormat,
    genreFilter,
    searchQuery,
    mediaMap,
    sortBy,
    titleLanguage,
  ]);

  const gridClass =
    layout === 'list'
      ? 'flex flex-col gap-2.5'
      : layout === 'grid3'
        ? 'grid grid-cols-3 gap-2.5 sm:grid-cols-4'
        : 'grid grid-cols-2 gap-3.5 sm:grid-cols-3';

  const enterSelectionMode = (initialId?: string) => {
    setSelectionMode(true);
    setSelectedIds(initialId ? new Set([initialId]) : new Set());
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((entry) => selectedIds.has(entry.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((e) => e.id)));
    }
  };

  const handleBulkRemove = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setDeletingBulk(true);
    try {
      await onDeleteMany(ids);
      exitSelectionMode();
    } finally {
      setDeletingBulk(false);
    }
  };

  const handleBulkComplete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setDeletingBulk(true);
    try {
      await onCompleteMany(ids);
      exitSelectionMode();
    } finally {
      setDeletingBulk(false);
    }
  };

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

      {/* Selection Mode Fixed Overlay Header (zero layout shift) */}
      {selectionMode && (
        <div className="fixed inset-x-0 top-[61px] z-40 mx-auto max-w-2xl px-4 pt-2">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[var(--bg-card)]/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md">
            <div>
              <p className="font-display text-sm font-bold text-white">
                {selectedIds.size}{' '}
                {selectedIds.size === 1 ? 'selecionado' : 'selecionados'}
              </p>
              <p className="text-[10px] text-slate-400">Estante • Organizar</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSelectAllVisible}
                className="rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-white/25"
              >
                {allVisibleSelected ? 'Limpar' : 'Todos'}
              </button>
              <button
                type="button"
                onClick={exitSelectionMode}
                className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-400 transition hover:text-white"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Normal Filters (always stay mounted to preserve exact scroll position) */}
      <>
          {/* Type + Favorites Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-2xl border border-white/10 bg-[var(--bg-card)] p-1">
              {TYPE_PILLS.map((pill) => {
                const active = filters.type === pill.value;
                return (
                  <button
                    key={pill.value}
                    type="button"
                    onClick={() => {
                      setFilters((f) => ({ ...f, type: pill.value }));
                      if (pill.value === 'MANGA' && specialStatus === 'BEHIND') {
                        setSpecialStatus('NONE');
                      }
                      if (pill.value !== 'ANIME') {
                        setAnimeFormat('ALL');
                      }
                    }}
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

          {/* Status + Behind + Not Started + Upcoming Pills */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
            {STATUS_PILLS.filter(
              (pill) => !(filters.type === 'MANGA' && pill.value === 'BEHIND')
            ).map((pill) => {
              const active =
                pill.value === 'BEHIND' || pill.value === 'NOT_STARTED' || pill.value === 'UPCOMING'
                  ? specialStatus === pill.value
                  : specialStatus === 'NONE' && filters.status === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => {
                    if (
                      pill.value === 'BEHIND' ||
                      pill.value === 'NOT_STARTED' ||
                      pill.value === 'UPCOMING'
                    ) {
                      setSpecialStatus(pill.value);
                    } else {
                      setSpecialStatus('NONE');
                      setFilters((f) => ({ ...f, status: pill.value as EntryStatus | 'ALL' }));
                    }
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? ''
                      : 'border-white/10 bg-[var(--bg-card)] text-slate-400 hover:text-slate-200'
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
                  {pill.value === 'NOT_STARTED' && notStartedTotalCount > 0 && (
                    <span className="rounded-full bg-white/10 px-1.5 py-0.2 text-[10px] font-bold text-slate-300">
                      {notStartedTotalCount}
                    </span>
                  )}
                  {pill.value === 'UPCOMING' && upcomingTotalCount > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-bold text-amber-400">
                      {upcomingTotalCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Local Search (only when > 6 works) */}
          {entries.length > 6 && (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                inputMode="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar título, estúdio, gênero..."
                className="w-full rounded-xl border border-white/10 bg-[var(--bg-card)] py-2 pr-8 pl-9 text-xs text-white placeholder-slate-400 outline-none focus:border-white/30"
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

          {/* Section Header + Compact Filter & Organize Triggers */}
          {entries.length > 0 && (
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-400">
                  <span className="font-display font-bold text-slate-200">Sua Estante</span>{' '}
                  <span>
                    ({filtered.length} {filtered.length === 1 ? 'obra' : 'obras'})
                  </span>
                </p>

                <div className="flex items-center gap-1.5">
                  {(() => {
                    const hasActiveFormat = filters.type === 'ANIME' && animeFormat !== 'ALL';
                    const hasActiveGenre = genreFilter !== 'ALL';
                    const hasActiveSort = sortBy !== 'recent';
                    const hasActiveExtra =
                      releaseFilter !== 'ALL' || hasActiveFormat || hasActiveGenre || hasActiveSort;
                    const activeCount =
                      (releaseFilter !== 'ALL' ? 1 : 0) +
                      (hasActiveFormat ? 1 : 0) +
                      (hasActiveGenre ? 1 : 0) +
                      (hasActiveSort ? 1 : 0);
                    return (
                      <button
                        type="button"
                        onClick={() => setShowExtraFilters((v) => !v)}
                        aria-expanded={showExtraFilters}
                        aria-label="Filtrar estante"
                        className={`relative inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition ${
                          showExtraFilters || hasActiveExtra
                            ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-400'
                            : 'border-white/10 bg-[var(--bg-card)] text-slate-300 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>
                          {activeCount > 1
                            ? `Filtros (${activeCount})`
                            : hasActiveFormat
                              ? animeFormat === 'MOVIE'
                                ? 'Filmes'
                                : animeFormat === 'OVA_ONA'
                                  ? 'OVA / ONA'
                                  : 'TV'
                              : hasActiveGenre
                                ? (GENRE_LABEL_PT[genreFilter] ?? genreFilter)
                                : hasActiveSort
                                  ? 'Ordem'
                                  : releaseFilter === 'RELEASING'
                                ? 'No ar'
                                : releaseFilter === 'FINISHED'
                                  ? 'Finalizados'
                                  : 'Filtro'}
                        </span>
                      </button>
                    );
                  })()}

                  {filtered.length > 0 && (
                    <button
                      type="button"
                      onClick={() => enterSelectionMode()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-white/25 hover:text-white"
                    >
                      <CheckSquare className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                      <span>Selecionar</span>
                    </button>
                  )}
                </div>
              </div>

              {showExtraFilters && (
                <div className="space-y-2 rounded-2xl border border-white/5 bg-[var(--bg-card)]/60 p-2.5">
                  {(releaseFilter !== 'ALL' ||
                    genreFilter !== 'ALL' ||
                    sortBy !== 'recent' ||
                    animeFormat !== 'ALL' ||
                    searchQuery.trim() !== '') && (
                    <button
                      type="button"
                      onClick={() => {
                        setReleaseFilter('ALL');
                        setGenreFilter('ALL');
                        setAnimeFormat('ALL');
                        setSearchQuery('');
                        onSelectSortBy('recent');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-white/25 hover:text-white"
                    >
                      <X className="h-3 w-3" /> Limpar filtros
                    </button>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { value: 'ALL', label: 'Todos' },
                        { value: 'RELEASING', label: 'Em andamento' },
                        { value: 'FINISHED', label: 'Finalizados' },
                      ] as const
                    ).map((chip) => {
                      const active = releaseFilter === chip.value;
                      return (
                        <button
                          key={chip.value}
                          type="button"
                          onClick={() => setReleaseFilter(chip.value)}
                          className={`rounded-xl border px-3 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                              : 'border-white/10 bg-[var(--bg-card)] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Ordenar
                    </span>
                    {(
                      [
                        { value: 'recent', label: 'Recentes' },
                        { value: 'title', label: 'A–Z' },
                        { value: 'progress', label: 'Progresso' },
                        { value: 'score', label: 'Nota' },
                      ] as const
                    ).map((chip) => {
                      const active = sortBy === chip.value;
                      return (
                        <button
                          key={chip.value}
                          type="button"
                          onClick={() => onSelectSortBy(chip.value)}
                          className={`rounded-xl border px-3 py-1 text-[11px] font-semibold transition ${
                            active
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                              : 'border-white/10 bg-[var(--bg-card)] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>

                  {availableGenres.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Gênero
                      </span>
                      {['ALL', ...availableGenres].map((g) => {
                        const active = genreFilter === g;
                        return (
                          <button
                            key={g}
                            type="button"
                            onClick={() => setGenreFilter(g)}
                            className={`rounded-xl border px-3 py-1 text-[11px] font-semibold transition ${
                              active
                                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                                : 'border-white/10 bg-[var(--bg-card)] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {g === 'ALL' ? 'Todos' : (GENRE_LABEL_PT[g] ?? g)}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {filters.type === 'ANIME' && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-2">
                      {(
                        [
                          { value: 'ALL', label: 'Todos os formatos' },
                          { value: 'TV', label: 'TV' },
                          { value: 'MOVIE', label: 'Filmes' },
                          { value: 'OVA_ONA', label: 'OVA / ONA' },
                        ] as const
                      ).map((chip) => {
                        const active = animeFormat === chip.value;
                        return (
                          <button
                            key={chip.value}
                            type="button"
                            onClick={() => setAnimeFormat(chip.value)}
                            className={`rounded-xl border px-3 py-1 text-[11px] font-semibold transition ${
                              active
                                ? ''
                                : 'border-white/10 bg-[var(--bg-card)] text-slate-400 hover:text-slate-200'
                            }`}
                            style={
                              active
                                ? {
                                    borderColor: 'color-mix(in srgb, var(--accent) 55%, transparent)',
                                    backgroundColor:
                                      'color-mix(in srgb, var(--accent) 16%, transparent)',
                                    color: 'var(--accent)',
                                  }
                                : undefined
                            }
                          >
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>

      {/* Grid or States */}
      {loading ? (
        <SkeletonGrid count={6} />
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-[var(--bg-card)]/60 px-6 py-12 text-center">
          <p className="font-display text-sm font-semibold text-white">
            {entries.length === 0
              ? 'Sua estante está vazia'
              : specialStatus === 'BEHIND'
                ? 'Você está em dia com todos os animes!'
                : specialStatus === 'NOT_STARTED'
                  ? 'Nenhuma obra não iniciada'
                  : specialStatus === 'UPCOMING'
                    ? 'Nenhuma obra aguardando estreia'
                    : 'Nenhuma obra encontrada neste filtro'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {entries.length === 0
              ? 'Explore animes da temporada e mangás em Descobrir para começar.'
              : specialStatus === 'BEHIND'
                ? 'Quando sair um episódio novo que você ainda não marcou, ele aparecerá aqui.'
                : specialStatus === 'NOT_STARTED'
                  ? 'Obras já lançadas com 0 episódios ou capítulos marcados aparecem aqui.'
                  : specialStatus === 'UPCOMING'
                    ? 'Animes futuros adicionados à sua estante aparecerão aqui — e avisaremos quando estrearem!'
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
                selectionMode={selectionMode}
                selected={selectedIds.has(entry.id)}
                onToggleSelect={() => toggleSelectId(entry.id)}
                onLongPress={() => enterSelectionMode(entry.id)}
                onIncrement={() => void onIncrement(entry, media)}
                onDecrement={() => void onDecrement(entry, media)}
                onToggleFavorite={() => void onToggleFavorite(entry)}
                onOpenMenu={() => setMenuEntry(entry)}
                onInspect={media ? () => onInspectMedia(media, entry) : undefined}
              />
            );
          })}
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      {selectionMode && (
        <div className="fixed inset-x-0 bottom-20 z-40 mx-auto max-w-md px-4">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-[var(--bg-card)]/95 p-2.5 shadow-2xl backdrop-blur-md">
            <button
              type="button"
              onClick={() => void handleBulkRemove()}
              disabled={selectedIds.size === 0 || deletingBulk}
              className="on-cover inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white shadow-md transition hover:bg-rose-400 active:scale-95 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>
                {deletingBulk ? 'Removendo...' : `Remover (${selectedIds.size})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleBulkComplete()}
              disabled={selectedIds.size === 0 || deletingBulk}
              className="on-cover inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-md transition hover:bg-emerald-400 active:scale-95 disabled:opacity-40"
            >
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Concluir ({selectedIds.size})</span>
            </button>
          </div>
        </div>
      )}

      {/* Option 1: Quick Actions Sheet */}
      {menuEntry && (
        <QuickActionsSheet
          entry={menuEntry}
          media={mediaMap.get(menuEntry.anilistId) ?? null}
          titleLanguage={titleLanguage}
          onClose={() => setMenuEntry(null)}
          onMarkCompleted={() => void onCompleteMany([menuEntry.id])}
          onEdit={() => setEditingEntry(menuEntry)}
          onToggleFavorite={() => void onToggleFavorite(menuEntry)}
          onStartBulkSelect={() => enterSelectionMode(menuEntry.id)}
          onRemove={() => void onDeleteEntry(menuEntry.id)}
        />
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
