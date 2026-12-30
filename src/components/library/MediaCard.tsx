import { ExternalLink, Plus, SlidersHorizontal, Star } from 'lucide-react';
import { computeProgressPercent } from '../../domain/entryRules';
import { getSafeExternalHref } from '../../domain/urlSanitizer';
import type { LibraryEntry } from '../../types/library';
import { getMediaTotalUnits, type MediaMetadata } from '../../types/media';

interface MediaCardProps {
  entry: LibraryEntry;
  media: MediaMetadata | null;
  onIncrement: () => void;
  onToggleFavorite: () => void;
  onEdit: () => void;
}

export function MediaCard({
  entry,
  media,
  onIncrement,
  onToggleFavorite,
  onEdit,
}: MediaCardProps) {
  const totalUnits = getMediaTotalUnits(media);
  const percent = computeProgressPercent(entry.progress, totalUnits);
  const safeHref = getSafeExternalHref(entry.customUrl);
  const unitShort = entry.type === 'ANIME' ? 'Ep.' : 'Cap.';
  const isAtMax = totalUnits !== null && entry.progress >= totalUnits;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/5 bg-[#151C2C] shadow-lg shadow-black/20 transition hover:border-white/15">
      {/* Cover */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-900">
        {media?.coverImage ? (
          <img
            src={media.coverImage}
            alt={media.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-slate-800/80 p-3 text-center text-xs text-slate-400">
            {media?.title ?? `#${entry.anilistId}`}
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B0F19]/95 via-[#0B0F19]/40 to-transparent" />

        {/* Type badge */}
        <span className="absolute top-2 left-2 rounded-lg bg-[#0B0F19]/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-200 backdrop-blur-sm">
          {entry.type === 'ANIME' ? 'Anime' : 'Mangá'}
        </span>

        {/* Favorite toggle */}
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={entry.isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          className={`absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-xl backdrop-blur-sm transition active:scale-90 ${
            entry.isFavorite
              ? 'bg-amber-400/20 text-amber-400'
              : 'bg-[#0B0F19]/70 text-slate-300 hover:text-amber-300'
          }`}
        >
          <Star className={`h-4 w-4 ${entry.isFavorite ? 'fill-amber-400' : ''}`} />
        </button>

        {/* Progress label overlaid at bottom */}
        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between text-[11px] font-semibold text-white">
          <span>
            {unitShort} {entry.progress}
            {totalUnits ? ` / ${totalUnits}` : ''}
          </span>
          {media?.status === 'RELEASING' && media.nextAiringEpisode && (
            <span className="rounded-md bg-[#06B6D4]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#06B6D4]">
              Ep {media.nextAiringEpisode.episode} em breve
            </span>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1 w-full bg-slate-800">
        <div
          className="h-full bg-gradient-to-r from-[#6366F1] to-[#06B6D4] transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Body & Quick Actions */}
      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
        <h3 className="line-clamp-2 text-xs font-semibold leading-snug text-slate-100">
          {media?.title ?? `Carregando #${entry.anilistId}...`}
        </h3>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onIncrement}
            disabled={isAtMax}
            className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#6366F1] py-2 text-xs font-bold text-white shadow-sm shadow-indigo-500/20 transition hover:bg-indigo-500 active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
          >
            <Plus className="h-3.5 w-3.5" />1
          </button>

          {safeHref && (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Abrir link externo"
              title="Abrir link salvo"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#0B0F19] text-[#06B6D4] transition hover:border-[#06B6D4]/40 hover:bg-[#06B6D4]/10"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={onEdit}
            aria-label="Editar obra"
            title="Editar status, progresso ou link"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#0B0F19] text-slate-300 transition hover:border-white/25 hover:text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
