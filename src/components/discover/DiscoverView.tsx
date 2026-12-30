import { useEffect, useState } from 'react';
import { Check, Flame, Plus, Search, TrendingUp, X } from 'lucide-react';
import { fetchRankingMedia, searchMedia } from '../../services/anilist';
import { makeEntryId } from '../../types/library';
import type { MediaMetadata, MediaType } from '../../types/media';
import { SkeletonGrid } from '../ui/SkeletonCard';

interface DiscoverViewProps {
  libraryEntryIds: Set<string>;
  onQuickAdd: (media: MediaMetadata) => Promise<void>;
}

export function DiscoverView({ libraryEntryIds, onQuickAdd }: DiscoverViewProps) {
  const [mediaType, setMediaType] = useState<MediaType>('ANIME');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MediaMetadata[]>([]);
  const [searching, setSearching] = useState(false);

  const [trending, setTrending] = useState<MediaMetadata[]>([]);
  const [popular, setPopular] = useState<MediaMetadata[]>([]);
  const [rankingsLoading, setRankingsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Debounce search input (400ms)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchInput.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Fetch rankings when mediaType changes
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

  // Execute search when debouncedQuery or mediaType changes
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
            className="w-full rounded-2xl border border-white/10 bg-[#151C2C] py-3 pr-10 pl-10 text-sm text-white placeholder-slate-400 outline-none transition focus:border-[#6366F1]"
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

        <div className="inline-flex rounded-2xl border border-white/10 bg-[#151C2C] p-1">
          {(['ANIME', 'MANGA'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setMediaType(type)}
              className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition ${
                mediaType === type
                  ? 'bg-[#6366F1] text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {type === 'ANIME' ? 'Animes' : 'Mangás'}
            </button>
          ))}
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
            <p className="rounded-2xl border border-white/5 bg-[#151C2C]/60 p-6 text-center text-xs text-slate-400">
              Nenhuma obra encontrada. Tente outro título.
            </p>
          ) : (
            <DiscoverGrid
              items={searchResults}
              libraryEntryIds={libraryEntryIds}
              onQuickAdd={onQuickAdd}
            />
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#06B6D4]" />
              <h2 className="font-display text-sm font-bold text-white">Em Alta</h2>
            </div>
            {rankingsLoading ? (
              <SkeletonGrid count={6} />
            ) : (
              <DiscoverGrid
                items={trending}
                libraryEntryIds={libraryEntryIds}
                onQuickAdd={onQuickAdd}
              />
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#6366F1]" />
              <h2 className="font-display text-sm font-bold text-white">Populares</h2>
            </div>
            {rankingsLoading ? (
              <SkeletonGrid count={6} />
            ) : (
              <DiscoverGrid
                items={popular}
                libraryEntryIds={libraryEntryIds}
                onQuickAdd={onQuickAdd}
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
}

function DiscoverGrid({ items, libraryEntryIds, onQuickAdd }: DiscoverGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
      {items.map((media) => {
        const entryId = makeEntryId(media.type, media.id);
        const alreadyAdded = libraryEntryIds.has(entryId);
        return (
          <article
            key={entryId}
            className="flex flex-col overflow-hidden rounded-2xl border border-white/5 bg-[#151C2C] shadow-lg shadow-black/20"
          >
            <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
              {media.coverImage && (
                <img
                  src={media.coverImage}
                  alt={media.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              )}
              {media.averageScore && (
                <span className="absolute top-2 right-2 rounded-lg bg-[#0B0F19]/85 px-2 py-0.5 text-[10px] font-bold text-[#06B6D4] backdrop-blur-sm">
                  {media.averageScore}%
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
              <div>
                <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-slate-100">
                  {media.title}
                </h3>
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
                    : 'bg-[#6366F1] text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-500'
                }`}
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
