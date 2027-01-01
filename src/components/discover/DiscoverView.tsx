import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  Flame,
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
import { DISCOVER_GENRES } from '../../domain/genres';
import { fetchRankingMedia, fetchSeasonalAnime, searchMedia } from '../../services/anilist';
import { DiscoverGenreBar } from './DiscoverGenreBar';
import { DiscoverGrid } from './DiscoverGrid';
import { SeasonPickerModal } from './SeasonPickerModal';
import type {
  AnimeFormatFilter,
  MediaMetadata,
  MediaType,
  TitleLanguage,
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
          <DiscoverGenreBar value={seasonGenre} onChange={setSeasonGenre} />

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
                    { value: 'TV', label: 'Séries' },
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
            <DiscoverGenreBar value={rankingGenre} onChange={setRankingGenre} />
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

