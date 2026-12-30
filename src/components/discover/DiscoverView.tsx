import { useEffect, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Flame,
  Plus,
  Search,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  formatSeasonLabel,
  getCurrentAnimeSeason,
  shiftAnimeSeason,
  type SeasonSelection,
} from '../../domain/season';
import { formatCardReleaseSchedule } from '../../domain/schedule';
import { fetchRankingMedia, fetchSeasonalAnime, searchMedia } from '../../services/anilist';
import { makeEntryId } from '../../types/library';
import {
  isSensitiveMedia,
  resolveMediaTitle,
  type MediaMetadata,
  type MediaReleaseStatus,
  type MediaType,
  type TitleLanguage,
} from '../../types/media';
import { SkeletonGrid } from '../ui/SkeletonCard';

interface DiscoverViewProps {
  libraryEntryIds: Set<string>;
  titleLanguage: TitleLanguage;
  blurAdultCovers: boolean;
  onQuickAdd: (media: MediaMetadata) => Promise<void>;
  onInspectMedia: (media: MediaMetadata) => void;
}

type DiscoverMode = 'seasonal' | 'rankings';

const SEASON_GENRES: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'Action', label: 'Ação' },
  { value: 'Adventure', label: 'Aventura' },
  { value: 'Comedy', label: 'Comédia' },
  { value: 'Drama', label: 'Drama' },
  { value: 'Fantasy', label: 'Fantasia' },
  { value: 'Romance', label: 'Romance' },
  { value: 'Sci-Fi', label: 'Sci-Fi' },
  { value: 'Slice of Life', label: 'Slice of Life' },
  { value: 'Supernatural', label: 'Sobrenatural' },
];

const SHORT_RELEASE_LABEL: Record<MediaReleaseStatus, string> = {
  RELEASING: 'Em andamento',
  FINISHED: 'Finalizado',
  NOT_YET_RELEASED: 'Em breve',
  CANCELLED: 'Cancelado',
  HIATUS: 'Hiato',
};

export function DiscoverView({
  libraryEntryIds,
  titleLanguage,
  blurAdultCovers,
  onQuickAdd,
  onInspectMedia,
}: DiscoverViewProps) {
  const [mode, setMode] = useState<DiscoverMode>('seasonal');
  const [mediaType, setMediaType] = useState<MediaType>('ANIME');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MediaMetadata[]>([]);
  const [searching, setSearching] = useState(false);

  const [seasonSel, setSeasonSel] = useState<SeasonSelection>(() => getCurrentAnimeSeason());
  const [seasonGenre, setSeasonGenre] = useState<string>('ALL');
  const [seasonalItems, setSeasonalItems] = useState<MediaMetadata[]>([]);
  const [seasonalLoading, setSeasonalLoading] = useState(true);

  const [trending, setTrending] = useState<MediaMetadata[]>([]);
  const [popular, setPopular] = useState<MediaMetadata[]>([]);
  const [rankingsLoading, setRankingsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchInput.trim()), 450);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (mode !== 'seasonal' || debouncedQuery) return;
    const controller = new AbortController();
    setSeasonalLoading(true);
    setError(null);

    fetchSeasonalAnime(seasonSel.season, seasonSel.year, {
      genre: seasonGenre,
      perPage: 24,
      signal: controller.signal,
    })
      .then((list) => {
        if (!controller.signal.aborted) setSeasonalItems(list);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Erro ao carregar temporada.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setSeasonalLoading(false);
      });

    return () => controller.abort();
  }, [mode, seasonSel, seasonGenre, debouncedQuery, retryKey]);

  useEffect(() => {
    if (mode !== 'rankings' || debouncedQuery) return;
    const controller = new AbortController();
    setRankingsLoading(true);
    setError(null);

    Promise.all([
      fetchRankingMedia(mediaType, 'TRENDING_DESC', { perPage: 9, signal: controller.signal }),
      fetchRankingMedia(mediaType, 'POPULARITY_DESC', { perPage: 9, signal: controller.signal }),
    ])
      .then(([trendingList, popularList]) => {
        if (controller.signal.aborted) return;
        setTrending(trendingList);
        setPopular(popularList);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Erro ao carregar rankings do AniList.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setRankingsLoading(false);
      });

    return () => controller.abort();
  }, [mode, mediaType, debouncedQuery, retryKey]);

  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    setError(null);

    searchMedia(debouncedQuery, mediaType, { perPage: 15, signal: controller.signal })
      .then((results) => {
        if (!controller.signal.aborted) setSearchResults(results);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Falha na busca do AniList.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setSearching(false);
      });

    return () => controller.abort();
  }, [debouncedQuery, mediaType, retryKey]);

  const currentSeason = getCurrentAnimeSeason();
  const nextSeason = shiftAnimeSeason(currentSeason, 1);

  return (
    <section className="space-y-4">
      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          inputMode="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={`Buscar ${mediaType === 'ANIME' ? 'animes' : 'mangás'} no AniList...`}
          className="w-full rounded-2xl border border-white/10 bg-[var(--bg-card)] py-3 pr-10 pl-10 text-sm text-white placeholder-slate-400 outline-none transition focus:border-white/30"
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => setSearchInput('')}
            aria-label="Limpar busca"
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Mode Switcher + Type Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!debouncedQuery && (
          <div className="inline-flex rounded-2xl border border-white/10 bg-[var(--bg-card)] p-1">
            <button
              type="button"
              onClick={() => setMode('seasonal')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === 'seasonal' ? 'shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
              style={
                mode === 'seasonal'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : undefined
              }
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Temporada
            </button>
            <button
              type="button"
              onClick={() => setMode('rankings')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === 'rankings' ? 'shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
              style={
                mode === 'rankings'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : undefined
              }
            >
              <Flame className="h-3.5 w-3.5" />
              Rankings
            </button>
          </div>
        )}

        {(debouncedQuery || mode === 'rankings') && (
          <div className="inline-flex rounded-2xl border border-white/10 bg-[var(--bg-card)] p-1">
            {(['ANIME', 'MANGA'] as const).map((type) => {
              const active = mediaType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setMediaType(type)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    active ? 'shadow-sm' : 'text-slate-400 hover:text-slate-200'
                  }`}
                  style={
                    active
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                      : undefined
                  }
                >
                  {type === 'ANIME' ? 'Animes' : 'Mangás'}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="on-cover flex items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-950/60 px-4 py-3 text-xs text-rose-100"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setRetryKey((k) => k + 1)}
            className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/25"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Content */}
      {debouncedQuery ? (
        <div className="space-y-3">
          <h2 className="font-display text-sm font-bold text-slate-200">
            Resultados para &ldquo;{debouncedQuery}&rdquo;
          </h2>
          {searching ? (
            <SkeletonGrid count={6} />
          ) : searchResults.length === 0 ? (
            <p className="rounded-2xl border border-white/5 bg-[var(--bg-card)]/60 p-6 text-center text-xs text-slate-400">
              Nenhuma obra encontrada. Tente outro título.
            </p>
          ) : (
            <DiscoverGrid
              items={searchResults}
              libraryEntryIds={libraryEntryIds}
              titleLanguage={titleLanguage}
              blurAdultCovers={blurAdultCovers}
              onQuickAdd={onQuickAdd}
              onInspectMedia={onInspectMedia}
            />
          )}
        </div>
      ) : mode === 'seasonal' ? (
        <div className="space-y-4">
          {/* Season Navigator */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[var(--bg-card)] p-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSeasonSel((s) => shiftAnimeSeason(s, -1))}
                aria-label="Temporada anterior"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-28 text-center font-display text-sm font-bold text-white">
                {formatSeasonLabel(seasonSel)}
              </span>
              <button
                type="button"
                onClick={() => setSeasonSel((s) => shiftAnimeSeason(s, 1))}
                aria-label="Próxima temporada"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSeasonSel(currentSeason)}
                className="rounded-lg border border-white/10 bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white"
              >
                Atual
              </button>
              <button
                type="button"
                onClick={() => setSeasonSel(nextSeason)}
                className="rounded-lg border border-white/10 bg-[var(--bg-app)] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white"
              >
                Próxima
              </button>
            </div>
          </div>

          {/* Genre Filter Pills */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
            {SEASON_GENRES.map((g) => {
              const active = seasonGenre === g.value;
              return (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => setSeasonGenre(g.value)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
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
                  {g.label}
                </button>
              );
            })}
          </div>

          {seasonalLoading ? (
            <SkeletonGrid count={6} />
          ) : seasonalItems.length === 0 ? (
            <p className="rounded-2xl border border-white/5 bg-[var(--bg-card)]/60 p-6 text-center text-xs text-slate-400">
              Nenhum anime encontrado para este filtro na temporada.
            </p>
          ) : (
            <DiscoverGrid
              items={seasonalItems}
              libraryEntryIds={libraryEntryIds}
              titleLanguage={titleLanguage}
              blurAdultCovers={blurAdultCovers}
              onQuickAdd={onQuickAdd}
              onInspectMedia={onInspectMedia}
            />
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <h2 className="font-display text-sm font-bold text-white">Em Alta</h2>
            </div>
            {rankingsLoading ? (
              <SkeletonGrid count={6} />
            ) : (
              <DiscoverGrid
                items={trending}
                libraryEntryIds={libraryEntryIds}
                titleLanguage={titleLanguage}
                blurAdultCovers={blurAdultCovers}
                onQuickAdd={onQuickAdd}
                onInspectMedia={onInspectMedia}
              />
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <h2 className="font-display text-sm font-bold text-white">Populares</h2>
            </div>
            {rankingsLoading ? (
              <SkeletonGrid count={6} />
            ) : (
              <DiscoverGrid
                items={popular}
                libraryEntryIds={libraryEntryIds}
                titleLanguage={titleLanguage}
                blurAdultCovers={blurAdultCovers}
                onQuickAdd={onQuickAdd}
                onInspectMedia={onInspectMedia}
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}

interface DiscoverGridProps {
  items: MediaMetadata[];
  libraryEntryIds: Set<string>;
  titleLanguage: TitleLanguage;
  blurAdultCovers: boolean;
  onQuickAdd: (media: MediaMetadata) => Promise<void>;
  onInspectMedia: (media: MediaMetadata) => void;
}

function DiscoverGrid({
  items,
  libraryEntryIds,
  titleLanguage,
  blurAdultCovers,
  onQuickAdd,
  onInspectMedia,
}: DiscoverGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
      {items.map((media) => {
        const entryId = makeEntryId(media.type, media.id);
        const alreadyAdded = libraryEntryIds.has(entryId);
        const displayTitle = resolveMediaTitle(media, titleLanguage);
        const isUpcoming = media.status === 'NOT_YET_RELEASED';
        const releaseSchedule = formatCardReleaseSchedule(media);
        const shouldBlur = blurAdultCovers && isSensitiveMedia(media);

        return (
          <article
            key={entryId}
            className="group flex flex-col overflow-hidden rounded-2xl border border-white/5 bg-[var(--bg-card)] shadow-lg shadow-black/20 transition hover:border-white/15"
          >
            <div className="relative aspect-[2/3] w-full overflow-hidden bg-black/40">
              <button
                type="button"
                onClick={() => onInspectMedia(media)}
                aria-label={`Ver detalhes de ${displayTitle}`}
                className="block h-full w-full text-left focus:outline-none"
              >
                {media.coverImage && (
                  <img
                    src={media.coverImage}
                    alt={displayTitle}
                    loading="lazy"
                    className={`h-full w-full object-cover transition duration-300 ${
                      shouldBlur ? 'blur-xl scale-110' : 'group-hover:scale-[1.03]'
                    }`}
                  />
                )}
              </button>

              {shouldBlur && (
                <span className="on-cover pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md">
                    <EyeOff className="h-3 w-3" />
                    +18
                  </span>
                </span>
              )}

              {/* Top-left release status */}
              <span
                className={`on-cover pointer-events-none absolute top-2 left-2 rounded-lg px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide backdrop-blur-sm ${
                  media.status === 'RELEASING'
                    ? 'bg-emerald-500/85 text-white'
                    : media.status === 'NOT_YET_RELEASED'
                      ? 'bg-amber-500/85 text-white'
                      : 'bg-black/75 text-white'
                }`}
              >
                {SHORT_RELEASE_LABEL[media.status]}
              </span>

              {media.averageScore && (
                <span className="on-cover pointer-events-none absolute top-2 right-2 rounded-lg bg-black/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                  {media.averageScore}%
                </span>
              )}

              {releaseSchedule && (
                <span className="on-cover pointer-events-none absolute bottom-2 left-2 rounded-lg bg-black/85 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                  {releaseSchedule}
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
              <div>
                <button
                  type="button"
                  onClick={() => onInspectMedia(media)}
                  className="line-clamp-2 text-left text-xs font-semibold leading-snug text-slate-100 transition hover:text-white"
                >
                  {displayTitle}
                </button>
                <p className="mt-1 truncate text-[11px] text-slate-400">
                  {media.studio
                    ? media.studio
                    : media.type === 'ANIME'
                      ? media.episodes
                        ? `${media.episodes} eps`
                        : 'Em andamento'
                      : media.chapters
                        ? `${media.chapters} caps`
                        : 'Em publicação'}
                </p>
              </div>

              <button
                type="button"
                disabled={alreadyAdded}
                onClick={() => void onQuickAdd(media)}
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition active:scale-[0.97] ${
                  alreadyAdded
                    ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 cursor-default'
                    : 'shadow-sm hover:brightness-110'
                }`}
                style={
                  !alreadyAdded
                    ? {
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }
                    : undefined
                }
              >
                {alreadyAdded ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Na estante
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    {isUpcoming ? 'Na fila' : 'Adicionar'}
                  </>
                )}
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
