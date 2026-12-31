import { useEffect, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronDown,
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
import { formatCardReleaseSchedule, formatMediaLaunchDate } from '../../domain/schedule';
import { fetchRankingMedia, fetchSeasonalAnime, searchMedia } from '../../services/anilist';
import { SeasonPickerModal } from './SeasonPickerModal';
import { makeEntryId } from '../../types/library';
import {
  getAnimeFormatLabel,
  isSensitiveMedia,
  resolveMediaTitle,
  type AnimeFormatFilter,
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
  onQuickRemove: (entryId: string) => Promise<void>;
  onInspectMedia: (media: MediaMetadata) => void;
}

type DiscoverTab = 'seasonal' | 'anime' | 'manga';

const DISCOVER_GENRES: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'Todos' },
  { value: 'Action', label: 'Ação' },
  { value: 'Adventure', label: 'Aventura' },
  { value: 'Comedy', label: 'Comédia' },
  { value: 'Drama', label: 'Drama' },
  { value: 'Fantasy', label: 'Fantasia' },
  { value: 'Mystery', label: 'Mistério' },
  { value: 'Psychological', label: 'Psicológico' },
  { value: 'Romance', label: 'Romance' },
  { value: 'Sci-Fi', label: 'Sci-Fi' },
  { value: 'Slice of Life', label: 'Slice of Life' },
  { value: 'Supernatural', label: 'Sobrenatural' },
  { value: 'Sports', label: 'Esportes' },
  { value: 'Horror', label: 'Terror' },
  { value: 'Thriller', label: 'Suspense' },
];

const SHORT_RELEASE_LABEL: Record<MediaReleaseStatus, string> = {
  RELEASING: 'No ar',
  FINISHED: 'Finalizado',
  NOT_YET_RELEASED: 'Em breve',
  CANCELLED: 'Cancelado',
  HIATUS: 'Hiato',
};

function getReleaseBadgeLabel(media: MediaMetadata): string {
  if (media.status === 'RELEASING' && media.type === 'MANGA') {
    return 'Ativo';
  }
  return SHORT_RELEASE_LABEL[media.status];
}

export function DiscoverView({
  libraryEntryIds,
  titleLanguage,
  blurAdultCovers,
  onQuickAdd,
  onQuickRemove,
  onInspectMedia,
}: DiscoverViewProps) {
  const [tab, setTab] = useState<DiscoverTab>('seasonal');
  const [searchType, setSearchType] = useState<MediaType>('ANIME');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MediaMetadata[]>([]);
  const [searching, setSearching] = useState(false);

  const [seasonSel, setSeasonSel] = useState<SeasonSelection>(() => getCurrentAnimeSeason());
  const [seasonPickerOpen, setSeasonPickerOpen] = useState(false);
  const [seasonGenre, setSeasonGenre] = useState<string>('ALL');
  const [seasonalItems, setSeasonalItems] = useState<MediaMetadata[]>([]);
  const [seasonalPage, setSeasonalPage] = useState(1);
  const [seasonalHasMore, setSeasonalHasMore] = useState(false);
  const [seasonalLoading, setSeasonalLoading] = useState(true);
  const [seasonalLoadingMore, setSeasonalLoadingMore] = useState(false);

  const [trending, setTrending] = useState<MediaMetadata[]>([]);
  const [trendingPage, setTrendingPage] = useState(1);
  const [trendingHasMore, setTrendingHasMore] = useState(false);
  const [trendingLoadingMore, setTrendingLoadingMore] = useState(false);

  const [popular, setPopular] = useState<MediaMetadata[]>([]);
  const [popularPage, setPopularPage] = useState(1);
  const [popularHasMore, setPopularHasMore] = useState(false);
  const [popularLoadingMore, setPopularLoadingMore] = useState(false);

  const [animeFormat, setAnimeFormat] = useState<AnimeFormatFilter>('ALL');
  const [rankingGenre, setRankingGenre] = useState<string>('ALL');

  const [rankingsLoading, setRankingsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const activeMediaType: MediaType = debouncedQuery
    ? searchType
    : tab === 'manga'
      ? 'MANGA'
      : 'ANIME';

  const handleSelectTab = (next: DiscoverTab) => {
    setTab(next);
    setSearchType(next === 'manga' ? 'MANGA' : 'ANIME');
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchInput.trim()), 450);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (tab !== 'seasonal' || debouncedQuery) return;
    const controller = new AbortController();
    setSeasonalLoading(true);
    setSeasonalPage(1);
    setError(null);

    fetchSeasonalAnime(seasonSel.season, seasonSel.year, {
      genre: seasonGenre,
      page: 1,
      perPage: 24,
      signal: controller.signal,
    })
      .then((list) => {
        if (!controller.signal.aborted) {
          setSeasonalItems(list);
          setSeasonalHasMore(list.length >= 24);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Erro ao carregar temporada.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setSeasonalLoading(false);
      });

    return () => controller.abort();
  }, [tab, seasonSel, seasonGenre, debouncedQuery, retryKey]);

  useEffect(() => {
    if (tab === 'seasonal' || debouncedQuery) return;
    const rankingType: MediaType = tab === 'manga' ? 'MANGA' : 'ANIME';
    const formatFilter: AnimeFormatFilter = tab === 'anime' ? animeFormat : 'ALL';
    const controller = new AbortController();
    setRankingsLoading(true);
    setTrendingPage(1);
    setPopularPage(1);
    setError(null);

    Promise.all([
      fetchRankingMedia(rankingType, 'TRENDING_DESC', {
        formatFilter,
        genre: rankingGenre,
        page: 1,
        perPage: 20,
        signal: controller.signal,
      }),
      fetchRankingMedia(rankingType, 'POPULARITY_DESC', {
        formatFilter,
        genre: rankingGenre,
        page: 1,
        perPage: 20,
        signal: controller.signal,
      }),
    ])
      .then(([trendingList, popularList]) => {
        if (controller.signal.aborted) return;
        setTrending(trendingList);
        setTrendingHasMore(trendingList.length >= 20);
        setPopular(popularList);
        setPopularHasMore(popularList.length >= 20);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Erro ao carregar rankings do AniList.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setRankingsLoading(false);
      });

    return () => controller.abort();
  }, [tab, animeFormat, rankingGenre, debouncedQuery, retryKey]);

  const appendUnique = (prev: MediaMetadata[], next: MediaMetadata[]): MediaMetadata[] => {
    const seen = new Set(prev.map((m) => m.id));
    return [...prev, ...next.filter((m) => !seen.has(m.id))];
  };

  const handleLoadMoreSeasonal = async () => {
    const nextPage = seasonalPage + 1;
    setSeasonalLoadingMore(true);
    try {
      const list = await fetchSeasonalAnime(seasonSel.season, seasonSel.year, {
        genre: seasonGenre,
        page: nextPage,
        perPage: 24,
      });
      setSeasonalItems((prev) => appendUnique(prev, list));
      setSeasonalPage(nextPage);
      setSeasonalHasMore(list.length >= 24);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar mais animes.');
    } finally {
      setSeasonalLoadingMore(false);
    }
  };

  const handleLoadMoreRanking = async (kind: 'TRENDING_DESC' | 'POPULARITY_DESC') => {
    const rankingType: MediaType = tab === 'manga' ? 'MANGA' : 'ANIME';
    const formatFilter: AnimeFormatFilter = tab === 'anime' ? animeFormat : 'ALL';
    const isTrending = kind === 'TRENDING_DESC';
    const nextPage = (isTrending ? trendingPage : popularPage) + 1;
    if (isTrending) setTrendingLoadingMore(true);
    else setPopularLoadingMore(true);

    try {
      const list = await fetchRankingMedia(rankingType, kind, {
        formatFilter,
        genre: rankingGenre,
        page: nextPage,
        perPage: 20,
      });
      if (isTrending) {
        setTrending((prev) => appendUnique(prev, list));
        setTrendingPage(nextPage);
        setTrendingHasMore(list.length >= 20);
      } else {
        setPopular((prev) => appendUnique(prev, list));
        setPopularPage(nextPage);
        setPopularHasMore(list.length >= 20);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar mais resultados.');
    } finally {
      if (isTrending) setTrendingLoadingMore(false);
      else setPopularLoadingMore(false);
    }
  };

  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    setError(null);

    searchMedia(debouncedQuery, searchType, { perPage: 15, signal: controller.signal })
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
  }, [debouncedQuery, searchType, retryKey]);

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
          placeholder={`Buscar ${activeMediaType === 'ANIME' ? 'animes' : 'mangás'}...`}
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

      {/* Option B: Single-Row 3-Tab Switcher (Temporada | Animes | Mangás) OR Search Type Toggle */}
      {!debouncedQuery ? (
        <div className="grid w-full grid-cols-3 rounded-2xl border border-white/10 bg-[var(--bg-card)] p-1">
          {(
            [
              { id: 'seasonal', label: 'Temporada' },
              { id: 'anime', label: 'Animes' },
              { id: 'manga', label: 'Mangás' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`rounded-xl py-2 text-xs font-semibold transition ${
                  active ? 'shadow-sm' : 'text-slate-400 hover:text-slate-200'
                }`}
                style={
                  active
                    ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                    : undefined
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="inline-flex rounded-2xl border border-white/10 bg-[var(--bg-card)] p-1">
          {(['ANIME', 'MANGA'] as const).map((type) => {
            const active = searchType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setSearchType(type)}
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
              onQuickRemove={onQuickRemove}
              onInspectMedia={onInspectMedia}
            />
          )}
        </div>
      ) : tab === 'seasonal' ? (
        <div className="space-y-3.5">
          {/* Option 1: Single Compact Season Row */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSeasonPickerOpen(true)}
              aria-label="Selecionar temporada e ano"
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[var(--bg-card)] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:border-white/25 active:scale-[0.98]"
            >
              <CalendarDays className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>{formatSeasonLabel(seasonSel)}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            <div className="inline-flex rounded-xl border border-white/10 bg-[var(--bg-card)] p-0.5">
              {(
                [
                  { label: 'Atual', target: currentSeason },
                  { label: 'Próxima', target: nextSeason },
                ] as const
              ).map((shortcut) => {
                const isSelected =
                  seasonSel.season === shortcut.target.season &&
                  seasonSel.year === shortcut.target.year;
                return (
                  <button
                    key={shortcut.label}
                    type="button"
                    onClick={() => setSeasonSel(shortcut.target)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                      isSelected
                        ? 'bg-white/10 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {shortcut.label}
                  </button>
                );
              })}
            </div>
          </div>

          {seasonPickerOpen && (
            <SeasonPickerModal
              value={seasonSel}
              onSelect={setSeasonSel}
              onClose={() => setSeasonPickerOpen(false)}
            />
          )}

          {/* Genre Filter Pills */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {DISCOVER_GENRES.map((g) => {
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
            <>
              <DiscoverGrid
                items={seasonalItems}
                libraryEntryIds={libraryEntryIds}
                titleLanguage={titleLanguage}
                blurAdultCovers={blurAdultCovers}
                onQuickAdd={onQuickAdd}
                onQuickRemove={onQuickRemove}
                onInspectMedia={onInspectMedia}
              />
              {seasonalHasMore && (
                <button
                  type="button"
                  disabled={seasonalLoadingMore}
                  onClick={() => void handleLoadMoreSeasonal()}
                  className="w-full rounded-2xl border border-white/10 bg-[var(--bg-card)] py-2.5 text-xs font-semibold text-slate-200 transition hover:border-white/25 hover:text-white active:scale-[0.99] disabled:opacity-50"
                >
                  {seasonalLoadingMore ? 'Carregando...' : 'Carregar mais da temporada'}
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-2.5">
            {tab === 'anime' && (
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
                {(
                  [
                    { value: 'ALL', label: 'Todos' },
                    { value: 'TV', label: 'TV' },
                    { value: 'MOVIE', label: 'Filmes' },
                    { value: 'OVA_ONA', label: 'OVA / ONA' },
                  ] as const
                ).map((pill) => {
                  const active = animeFormat === pill.value;
                  return (
                    <button
                      key={pill.value}
                      type="button"
                      onClick={() => setAnimeFormat(pill.value)}
                      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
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
                      {pill.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Genre Filter Pills for Animes & Mangás */}
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
              {DISCOVER_GENRES.map((g) => {
                const active = rankingGenre === g.value;
                return (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => setRankingGenre(g.value)}
                    className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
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
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>

          {(() => {
            const genreLabel =
              rankingGenre !== 'ALL'
                ? DISCOVER_GENRES.find((g) => g.value === rankingGenre)?.label
                : null;
            const baseLabel =
              tab === 'manga'
                ? 'Mangás'
                : animeFormat === 'MOVIE'
                  ? 'Filmes'
                  : animeFormat === 'TV'
                    ? 'Animes de TV'
                    : animeFormat === 'OVA_ONA'
                      ? 'OVAs e ONAs'
                      : 'Animes';
            const titlePrefix = genreLabel ? `${baseLabel} • ${genreLabel}` : baseLabel;

            return (
              <>
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Flame className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    <h2 className="font-display text-sm font-bold text-white">
                      {titlePrefix} em Alta
                    </h2>
                  </div>
                  {rankingsLoading ? (
                    <SkeletonGrid count={6} />
                  ) : trending.length === 0 ? (
                    <p className="rounded-2xl border border-white/5 bg-[var(--bg-card)]/60 p-6 text-center text-xs text-slate-400">
                      Nenhum resultado encontrado para esta combinação de filtros.
                    </p>
                  ) : (
                    <>
                      <DiscoverGrid
                        items={trending}
                        libraryEntryIds={libraryEntryIds}
                        titleLanguage={titleLanguage}
                        blurAdultCovers={blurAdultCovers}
                        onQuickAdd={onQuickAdd}
                        onQuickRemove={onQuickRemove}
                        onInspectMedia={onInspectMedia}
                      />
                      {trendingHasMore && (
                        <button
                          type="button"
                          disabled={trendingLoadingMore}
                          onClick={() => void handleLoadMoreRanking('TRENDING_DESC')}
                          className="w-full rounded-2xl border border-white/10 bg-[var(--bg-card)] py-2.5 text-xs font-semibold text-slate-200 transition hover:border-white/25 hover:text-white active:scale-[0.99] disabled:opacity-50"
                        >
                          {trendingLoadingMore ? 'Carregando...' : 'Carregar mais em Alta'}
                        </button>
                      )}
                    </>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    <h2 className="font-display text-sm font-bold text-white">
                      {titlePrefix} Populares
                    </h2>
                  </div>
                  {rankingsLoading ? (
                    <SkeletonGrid count={6} />
                  ) : popular.length === 0 ? (
                    <p className="rounded-2xl border border-white/5 bg-[var(--bg-card)]/60 p-6 text-center text-xs text-slate-400">
                      Nenhum resultado popular encontrado para esta combinação.
                    </p>
                  ) : (
                    <>
                      <DiscoverGrid
                        items={popular}
                        libraryEntryIds={libraryEntryIds}
                        titleLanguage={titleLanguage}
                        blurAdultCovers={blurAdultCovers}
                        onQuickAdd={onQuickAdd}
                        onQuickRemove={onQuickRemove}
                        onInspectMedia={onInspectMedia}
                      />
                      {popularHasMore && (
                        <button
                          type="button"
                          disabled={popularLoadingMore}
                          onClick={() => void handleLoadMoreRanking('POPULARITY_DESC')}
                          className="w-full rounded-2xl border border-white/10 bg-[var(--bg-card)] py-2.5 text-xs font-semibold text-slate-200 transition hover:border-white/25 hover:text-white active:scale-[0.99] disabled:opacity-50"
                        >
                          {popularLoadingMore ? 'Carregando...' : 'Carregar mais Populares'}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </>
            );
          })()}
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
  onQuickRemove: (entryId: string) => Promise<void>;
  onInspectMedia: (media: MediaMetadata) => void;
}

function DiscoverGrid({
  items,
  libraryEntryIds,
  titleLanguage,
  blurAdultCovers,
  onQuickAdd,
  onQuickRemove,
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
        const launchDate = formatMediaLaunchDate(media.startDate);
        const isSensitive = isSensitiveMedia(media);
        const shouldBlur = blurAdultCovers && isSensitive;
        const formatTag =
          media.type === 'ANIME' && media.format && media.format !== 'TV' && media.format !== 'TV_SHORT'
            ? getAnimeFormatLabel(media.format)
            : null;
        const subtitle = media.studio
          ? media.studio
          : media.type === 'ANIME'
            ? media.format === 'MOVIE'
              ? 'Filme'
              : media.episodes
                ? `${media.episodes} eps`
                : 'Em andamento'
            : media.chapters
              ? `${media.chapters} caps`
              : 'Em publicação';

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

              {/* Top-left release status + launch date */}
              <span
                className={`on-cover pointer-events-none absolute top-2 left-2 truncate whitespace-nowrap rounded-lg px-1.5 py-0.5 text-[9px] font-bold tracking-tight backdrop-blur-sm ${
                  media.averageScore ? 'max-w-[calc(100%-3.5rem)]' : 'max-w-[calc(100%-1rem)]'
                } ${
                  media.status === 'RELEASING'
                    ? 'bg-emerald-500/85 text-white'
                    : media.status === 'NOT_YET_RELEASED'
                      ? 'bg-amber-500/85 text-white'
                      : 'bg-black/75 text-white'
                }`}
              >
                <span className="uppercase">{getReleaseBadgeLabel(media)}</span>
                {launchDate && <span className="font-semibold opacity-90"> · {launchDate}</span>}
              </span>

              {media.averageScore && (
                <span className="on-cover pointer-events-none absolute top-2 right-2 rounded-lg bg-black/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                  {media.averageScore}%
                </span>
              )}

              {(releaseSchedule || formatTag || (!shouldBlur && isSensitive)) && (
                <div className="on-cover pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-between gap-1">
                  <div className="flex min-w-0 items-center gap-1">
                    {releaseSchedule && (
                      <span className="truncate rounded-lg bg-black/85 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                        {releaseSchedule}
                      </span>
                    )}
                    {formatTag && (
                      <span className="shrink-0 rounded-md bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-slate-100 backdrop-blur-sm">
                        {formatTag}
                      </span>
                    )}
                  </div>
                  {!shouldBlur && isSensitive && (
                    <span className="shrink-0 rounded-md bg-rose-600/85 px-1.5 py-0.5 text-[9px] font-extrabold text-white backdrop-blur-sm">
                      18+
                    </span>
                  )}
                </div>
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
                <p className="mt-1 truncate text-[11px] text-slate-400">{subtitle}</p>
              </div>

              <button
                type="button"
                onClick={() =>
                  void (alreadyAdded ? onQuickRemove(entryId) : onQuickAdd(media))
                }
                aria-label={
                  alreadyAdded
                    ? `Remover ${displayTitle} da estante`
                    : `Adicionar ${displayTitle} à estante`
                }
                title={alreadyAdded ? 'Toque para remover da estante' : 'Adicionar à estante'}
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition active:scale-[0.97] ${
                  alreadyAdded
                    ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300'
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
