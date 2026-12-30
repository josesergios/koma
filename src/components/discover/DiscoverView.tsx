import { useEffect, useState } from 'react';
import { Check, Flame, Plus, Search, TrendingUp, X } from 'lucide-react';
import { fetchRankingMedia, searchMedia } from '../../services/anilist';
import { makeEntryId } from '../../types/library';
import type { MediaMetadata, MediaType } from '../../types/media';
import { SkeletonGrid } from '../ui/SkeletonCard';

interface DiscoverViewProps {
  libraryEntryIds: Set<string>;
  onQuickAdd: (media: MediaMetadata) => Promise<void>;
  onInspectMedia: (media: MediaMetadata) => void;
}

export function DiscoverView({
  libraryEntryIds,
  onQuickAdd,
  onInspectMedia,
}: DiscoverViewProps) {
  const [mediaType, setMediaType] = useState<MediaType>('ANIME');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MediaMetadata[]>([]);
  const [searching, setSearching] = useState(false);

  const [trending, setTrending] = useState<MediaMetadata[]>([]);
  const [popular, setPopular] = useState<MediaMetadata[]>([]);
  const [rankingsLoading, setRankingsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchInput.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    setRankingsLoading(true);
    setError(null);

    Promise.all([
      fetchRankingMedia(mediaType, 'TRENDING_DESC', { perPage: 9 }),
      fetchRankingMedia(mediaType, 'POPULARITY_DESC', { perPage: 9 }),
    ])
      .then(([trendingList, popularList]) => {
        if (!active) return;
        setTrending(trendingList);
        setPopular(popularList);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Erro ao carregar rankings do AniList.');
      })
      .finally(() => {
        if (active) setRankingsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mediaType]);

  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    let active = true;
    setSearching(true);
    setError(null);

    searchMedia(debouncedQuery, mediaType, { perPage: 15 })
      .then((results) => {
        if (active) setSearchResults(results);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Falha na busca do AniList.');
        }
      })
      .finally(() => {
        if (active) setSearching(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, mediaType]);

  return (
    <section className="space-y-5">
      {/* Search + Type Switcher */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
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

        <div className="inline-flex rounded-2xl border border-white/10 bg-[var(--bg-card)] p-1">
          {(['ANIME', 'MANGA'] as const).map((type) => {
            const active = mediaType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setMediaType(type)}
                className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition ${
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
                {type === 'ANIME' ? 'Animes' : 'Mangás'}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/30 bg-rose-950/50 px-4 py-3 text-xs text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Search Results OR Rankings */}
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
  onQuickAdd: (media: MediaMetadata) => Promise<void>;
  onInspectMedia: (media: MediaMetadata) => void;
}

function DiscoverGrid({
  items,
  libraryEntryIds,
  onQuickAdd,
  onInspectMedia,
}: DiscoverGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
      {items.map((media) => {
        const entryId = makeEntryId(media.type, media.id);
        const alreadyAdded = libraryEntryIds.has(entryId);
        return (
          <article
            key={entryId}
            className="group flex flex-col overflow-hidden rounded-2xl border border-white/5 bg-[var(--bg-card)] shadow-lg shadow-black/25 transition hover:border-white/15"
          >
            <div className="relative aspect-[2/3] w-full overflow-hidden bg-black/40">
              <button
                type="button"
                onClick={() => onInspectMedia(media)}
                aria-label={`Ver detalhes de ${media.title}`}
                className="block h-full w-full text-left focus:outline-none"
              >
                {media.coverImage && (
                  <img
                    src={media.coverImage}
                    alt={media.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                  />
                )}
              </button>
              {media.averageScore && (
                <span
                  className="pointer-events-none absolute top-2 right-2 rounded-lg bg-black/80 px-2 py-0.5 text-[10px] font-bold backdrop-blur-sm"
                  style={{ color: 'var(--accent)' }}
                >
                  {media.averageScore}%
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
                  {media.title}
                </button>
                <p className="mt-1 text-[11px] text-slate-400">
                  {media.type === 'ANIME'
                    ? media.episodes
                      ? `${media.episodes} eps`
                      : 'Em lançamento'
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
                    ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 cursor-default'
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
                    Adicionar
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
