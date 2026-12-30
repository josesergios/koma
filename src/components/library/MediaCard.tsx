import { CalendarClock, ExternalLink, EyeOff, Minus, Plus, SlidersHorizontal, Star } from 'lucide-react';
import { computeProgressPercent, getBehindEpisodeCount } from '../../domain/entryRules';
import { formatCardReleaseSchedule } from '../../domain/schedule';
import { getSafeHexColor, type LibraryLayout } from '../../domain/theme';
import { getSafeExternalHref } from '../../domain/urlSanitizer';
import type { LibraryEntry } from '../../types/library';
import {
  getMediaTotalUnits,
  isSensitiveMedia,
  resolveMediaTitle,
  type MediaMetadata,
  type MediaReleaseStatus,
  type TitleLanguage,
} from '../../types/media';

interface MediaCardProps {
  entry: LibraryEntry;
  media: MediaMetadata | null;
  dynamicColors: boolean;
  blurAdultCovers: boolean;
  layout: LibraryLayout;
  titleLanguage: TitleLanguage;
  onIncrement: () => void;
  onDecrement?: () => void;
  onToggleFavorite: () => void;
  onEdit: () => void;
  onInspect?: () => void;
}

const SHORT_RELEASE_LABEL: Record<MediaReleaseStatus, string> = {
  RELEASING: 'Em andamento',
  FINISHED: 'Finalizado',
  NOT_YET_RELEASED: 'Em breve',
  CANCELLED: 'Cancelado',
  HIATUS: 'Hiato',
};

export function MediaCard({
  entry,
  media,
  dynamicColors,
  blurAdultCovers,
  layout,
  titleLanguage,
  onIncrement,
  onDecrement,
  onToggleFavorite,
  onEdit,
  onInspect,
}: MediaCardProps) {
  const totalUnits = getMediaTotalUnits(media);
  const percent = computeProgressPercent(entry.progress, totalUnits);
  const behindCount = getBehindEpisodeCount(entry, media);
  const releaseSchedule = formatCardReleaseSchedule(media);
  const shouldBlur = blurAdultCovers && isSensitiveMedia(media);
  const safeHref = getSafeExternalHref(entry.customUrl);
  const unitShort = entry.type === 'ANIME' ? 'Ep.' : 'Cap.';
  const isAtMax = totalUnits !== null && entry.progress >= totalUnits;
  const displayTitle = resolveMediaTitle(media, titleLanguage, `Carregando #${entry.anilistId}...`);

  const coverAccent = dynamicColors ? getSafeHexColor(media?.coverColor) : null;
  const activeAccent = coverAccent ?? 'var(--accent)';

  if (layout === 'list') {
    return (
      <article
        className="flex items-center gap-3 rounded-2xl border bg-[var(--bg-card)] p-2.5 shadow-sm transition"
        style={{
          borderColor: coverAccent
            ? `color-mix(in srgb, ${coverAccent} 28%, var(--border-subtle))`
            : 'var(--border-subtle)',
        }}
      >
        <button
          type="button"
          onClick={onInspect}
          disabled={!media}
          className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-xl bg-black/40 text-left focus:outline-none"
        >
          {media?.coverImage && (
            <img
              src={media.coverImage}
              alt={displayTitle}
              loading="lazy"
              className={`h-full w-full object-cover ${shouldBlur ? 'blur-lg scale-110' : ''}`}
            />
          )}
          {shouldBlur && (
            <span className="on-cover absolute inset-0 flex items-center justify-center bg-black/30 text-white">
              <EyeOff className="h-4 w-4" />
            </span>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onInspect}
              disabled={!media}
              className="truncate text-left font-display text-sm font-bold text-white hover:underline"
            >
              {displayTitle}
            </button>
            {entry.rating && (
              <span className="shrink-0 rounded-md bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">
                ★ {entry.rating}
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
            <span className="font-semibold text-slate-200">
              {unitShort} {entry.progress}
              {totalUnits ? ` / ${totalUnits}` : ''}
            </span>
            {releaseSchedule ? (
              <>
                <span>•</span>
                <span className="inline-flex items-center gap-1 font-medium text-slate-300">
                  <CalendarClock className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                  {releaseSchedule}
                </span>
              </>
            ) : media ? (
              <>
                <span>•</span>
                <span>{SHORT_RELEASE_LABEL[media.status]}</span>
              </>
            ) : null}
            {behindCount > 0 && (
              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                +{behindCount} {behindCount === 1 ? 'novo' : 'novos'}
              </span>
            )}
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${percent}%`, backgroundColor: activeAccent }}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {onDecrement && (
            <button
              type="button"
              onClick={onDecrement}
              disabled={entry.progress <= 0}
              aria-label="Diminuir 1"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 transition hover:text-white disabled:opacity-35"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onIncrement}
            disabled={isAtMax}
            className="flex h-8 items-center justify-center gap-0.5 rounded-xl px-2.5 text-xs font-bold transition hover:brightness-110 active:scale-95 disabled:opacity-35"
            style={{
              backgroundColor: activeAccent,
              color: coverAccent ? '#FFFFFF' : 'var(--accent-contrast)',
            }}
          >
            <Plus className="h-3.5 w-3.5" />1
          </button>
          <button
            type="button"
            onClick={onEdit}
            aria-label="Editar"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 transition hover:text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </article>
    );
  }

  const compact = layout === 'grid3';

  return (
    <article
      className="group flex flex-col overflow-hidden rounded-2xl border bg-[var(--bg-card)] shadow-lg shadow-black/20 transition duration-200 hover:-translate-y-0.5"
      style={{
        borderColor: coverAccent
          ? `color-mix(in srgb, ${coverAccent} 28%, var(--border-subtle))`
          : 'var(--border-subtle)',
      }}
    >
      {/* Cover */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-black/40">
        <button
          type="button"
          onClick={onInspect}
          disabled={!media}
          aria-label={`Ver detalhes de ${displayTitle}`}
          className="block h-full w-full text-left focus:outline-none disabled:cursor-default"
        >
          {media?.coverImage ? (
            <img
              src={media.coverImage}
              alt={displayTitle}
              loading="lazy"
              className={`h-full w-full object-cover transition duration-300 ${
                shouldBlur ? 'blur-xl scale-110' : 'group-hover:scale-[1.03]'
              }`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white/5 p-3 text-center text-xs text-slate-400">
              {displayTitle}
            </div>
          )}
          {shouldBlur && (
            <span className="on-cover pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
              <span className="inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md">
                <EyeOff className="h-3 w-3" />
                +18
              </span>
            </span>
          )}
        </button>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />

        {/* Top-left badges: Release status + Rating */}
        <div className="on-cover pointer-events-none absolute top-2 left-2 flex flex-wrap items-center gap-1 pr-9">
          {!compact && media && (
            <span
              className={`rounded-lg px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide backdrop-blur-sm ${
                media.status === 'RELEASING'
                  ? 'bg-emerald-500/85 text-white'
                  : media.status === 'NOT_YET_RELEASED'
                    ? 'bg-amber-500/85 text-white'
                    : 'bg-black/75 text-white'
              }`}
            >
              {SHORT_RELEASE_LABEL[media.status]}
            </span>
          )}
          {entry.rating && (
            <span className="rounded-lg bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-400 backdrop-blur-sm">
              ★ {entry.rating}
            </span>
          )}
        </div>

        {/* Favorite toggle */}
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={entry.isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          className={`on-cover absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-xl backdrop-blur-sm transition active:scale-90 ${
            entry.isFavorite
              ? 'bg-amber-400/25 text-amber-400'
              : 'bg-black/65 text-white hover:text-amber-300'
          }`}
        >
          <Star className={`h-3.5 w-3.5 ${entry.isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
        </button>

        {/* Bottom overlay: Progress + Behind count */}
        <div className="on-cover pointer-events-none absolute inset-x-2 bottom-1.5 flex items-center justify-between gap-1 text-[10px] font-semibold text-white">
          <span>
            {unitShort} {entry.progress}
            {totalUnits ? `/${totalUnits}` : ''}
          </span>
          {behindCount > 0 && (
            <span className="rounded-md bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold text-white shadow">
              +{behindCount} {behindCount === 1 ? 'novo' : 'novos'}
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
      <div className={`flex flex-1 flex-col justify-between gap-2 ${compact ? 'p-2' : 'p-3'}`}>
        <div>
          <button
            type="button"
            onClick={onInspect}
            disabled={!media}
            className={`line-clamp-2 text-left font-semibold leading-snug text-slate-100 transition hover:text-white disabled:cursor-default ${
              compact ? 'text-[11px]' : 'text-xs'
            }`}
          >
            {displayTitle}
          </button>
          {!compact && releaseSchedule && (
            <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
              <CalendarClock className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
              <span>{releaseSchedule}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onIncrement}
            disabled={isAtMax}
            className="flex flex-1 items-center justify-center gap-0.5 rounded-xl border py-1.5 text-xs font-bold transition hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:border-white/5 disabled:bg-white/5 disabled:text-slate-500"
            style={
              !isAtMax
                ? coverAccent
                  ? {
                      backgroundColor: `color-mix(in srgb, ${coverAccent} 22%, transparent)`,
                      borderColor: `color-mix(in srgb, ${coverAccent} 45%, transparent)`,
                      color: 'var(--text-primary)',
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

          {!compact && safeHref && (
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
            title="Editar status, progresso ou nota"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 transition hover:border-white/25 hover:text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
