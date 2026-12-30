import { ExternalLink, Plus, SlidersHorizontal, Star } from 'lucide-react';
import { computeProgressPercent } from '../../domain/entryRules';
import { getSafeHexColor } from '../../domain/theme';
import { getSafeExternalHref } from '../../domain/urlSanitizer';
import type { LibraryEntry } from '../../types/library';
import { getMediaTotalUnits, type MediaMetadata } from '../../types/media';

interface MediaCardProps {
  entry: LibraryEntry;
  media: MediaMetadata | null;
  dynamicColors: boolean;
  onIncrement: () => void;
  onToggleFavorite: () => void;
  onEdit: () => void;
  onInspect?: () => void;
}

export function MediaCard({
  entry,
  media,
  dynamicColors,
  onIncrement,
  onToggleFavorite,
  onEdit,
  onInspect,
}: MediaCardProps) {
  const totalUnits = getMediaTotalUnits(media);
  const percent = computeProgressPercent(entry.progress, totalUnits);
  const safeHref = getSafeExternalHref(entry.customUrl);
  const unitShort = entry.type === 'ANIME' ? 'Ep.' : 'Cap.';
  const isAtMax = totalUnits !== null && entry.progress >= totalUnits;

  const coverAccent = dynamicColors ? getSafeHexColor(media?.coverColor) : null;
  const activeAccent = coverAccent ?? 'var(--accent)';

  return (
    <article
      className="group flex flex-col overflow-hidden rounded-2xl border bg-[var(--bg-card)] shadow-lg shadow-black/30 transition duration-200 hover:-translate-y-0.5"
      style={{
        borderColor: coverAccent
          ? `color-mix(in srgb, ${coverAccent} 28%, rgba(255,255,255,0.06))`
          : 'rgba(255,255,255,0.07)',
      }}
    >
      {/* Cover */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-black/40">
        <button
          type="button"
          onClick={onInspect}
          disabled={!media}
          aria-label={`Ver detalhes de ${media?.title ?? `Obra #${entry.anilistId}`}`}
          className="block h-full w-full text-left focus:outline-none disabled:cursor-default"
        >
          {media?.coverImage ? (
            <img
              src={media.coverImage}
              alt={media.title}
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white/5 p-3 text-center text-xs text-slate-400">
              {media?.title ?? `#${entry.anilistId}`}
            </div>
          )}
        </button>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />

        {/* Type badge */}
        <span className="absolute top-2 left-2 rounded-lg bg-black/75 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-200 backdrop-blur-sm">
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
              : 'bg-black/65 text-slate-300 hover:text-amber-300'
          }`}
        >
          <Star className={`h-4 w-4 ${entry.isFavorite ? 'fill-amber-400' : ''}`} />
        </button>

        {/* Progress label overlaid at bottom */}
        <div className="absolute inset-x-2.5 bottom-2 flex items-center justify-between gap-1 text-[11px] font-semibold text-white">
          <span>
            {unitShort} {entry.progress}
            {totalUnits ? ` / ${totalUnits}` : ''}
          </span>
          {media?.status === 'RELEASING' && media.nextAiringEpisode && (
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm"
              style={{
                backgroundColor: `color-mix(in srgb, ${activeAccent} 22%, rgba(0,0,0,0.6))`,
                color: '#FFFFFF',
              }}
            >
              Ep {media.nextAiringEpisode.episode}
            </span>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1 w-full bg-white/10">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${percent}%`,
            backgroundColor: activeAccent,
          }}
        />
      </div>

      {/* Body & Quick Actions */}
      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
        <button
          type="button"
          onClick={onInspect}
          disabled={!media}
          className="line-clamp-2 text-left text-xs font-semibold leading-snug text-slate-100 transition hover:text-white disabled:cursor-default"
        >
          {media?.title ?? `Carregando #${entry.anilistId}...`}
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onIncrement}
            disabled={isAtMax}
            className="flex flex-1 items-center justify-center gap-1 rounded-xl border py-2 text-xs font-bold transition hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:border-white/5 disabled:bg-white/5 disabled:text-slate-500"
            style={
              !isAtMax
                ? coverAccent
                  ? {
                      backgroundColor: `color-mix(in srgb, ${coverAccent} 20%, transparent)`,
                      borderColor: `color-mix(in srgb, ${coverAccent} 45%, transparent)`,
                      color: '#FFFFFF',
                    }
                  : {
                      backgroundColor: 'var(--accent)',
                      borderColor: 'transparent',
                      color: 'var(--accent-contrast)',
                    }
                : undefined
            }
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
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-200 transition hover:border-white/25 hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={onEdit}
            aria-label="Editar obra"
            title="Editar status, progresso ou link"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 transition hover:border-white/25 hover:text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
