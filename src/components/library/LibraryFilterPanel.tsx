import { X } from 'lucide-react';
import { getGenreLabelPt } from '../../domain/genres';
import type { LibrarySort } from '../../domain/theme';
import type { AnimeFormatFilter, MediaType } from '../../types/media';

export type LibraryReleaseFilter = 'ALL' | 'RELEASING' | 'FINISHED';

interface LibraryFilterPanelProps {
  mediaTypeFilter: MediaType | 'ALL';
  releaseFilter: LibraryReleaseFilter;
  animeFormat: AnimeFormatFilter;
  genreFilter: string;
  availableGenres: string[];
  sortBy: LibrarySort;
  searchQuery: string;
  onSelectRelease: (value: LibraryReleaseFilter) => void;
  onSelectAnimeFormat: (value: AnimeFormatFilter) => void;
  onSelectGenre: (value: string) => void;
  onSelectSortBy: (value: LibrarySort) => void;
  onClearAll: () => void;
}

export function LibraryFilterPanel({
  mediaTypeFilter,
  releaseFilter,
  animeFormat,
  genreFilter,
  availableGenres,
  sortBy,
  searchQuery,
  onSelectRelease,
  onSelectAnimeFormat,
  onSelectGenre,
  onSelectSortBy,
  onClearAll,
}: LibraryFilterPanelProps) {
  const hasAnyFilter =
    releaseFilter !== 'ALL' ||
    genreFilter !== 'ALL' ||
    sortBy !== 'recent' ||
    animeFormat !== 'ALL' ||
    searchQuery.trim() !== '';

  return (
    <div className="space-y-2 rounded-2xl border border-white/5 bg-[var(--bg-card)]/60 p-2.5">
      {hasAnyFilter && (
        <button
          type="button"
          onClick={onClearAll}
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
              onClick={() => onSelectRelease(chip.value)}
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
                onClick={() => onSelectGenre(g)}
                className={`rounded-xl border px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                    : 'border-white/10 bg-[var(--bg-card)] text-slate-400 hover:text-slate-200'
                }`}
              >
                {g === 'ALL' ? 'Todos' : getGenreLabelPt(g)}
              </button>
            );
          })}
        </div>
      )}

      {mediaTypeFilter === 'ANIME' && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-2">
          {(
            [
              { value: 'ALL', label: 'Todos os formatos' },
              { value: 'TV', label: 'Séries' },
              { value: 'MOVIE', label: 'Filmes' },
              { value: 'OVA_ONA', label: 'OVA / ONA' },
            ] as const
          ).map((chip) => {
            const active = animeFormat === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => onSelectAnimeFormat(chip.value)}
                className={`rounded-xl border px-3 py-1 text-[11px] font-semibold transition ${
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
                {chip.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
