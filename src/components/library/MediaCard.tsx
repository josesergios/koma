import { useRef, useState, type TouchEvent } from 'react';
import {
  CalendarClock,
  Check,
  ExternalLink,
  Minus,
  MoreHorizontal,
  Plus,
  Star,
} from 'lucide-react';
import { computeProgressPercent, getBehindEpisodeCount } from '../../domain/entryRules';
import {
  formatCardReleaseSchedule,
  formatMediaLaunchDate,
  isLongHiatusRelease,
} from '../../domain/schedule';
import { getSafeHexColor, type LibraryLayout } from '../../domain/theme';
import { getSafeExternalHref } from '../../domain/urlSanitizer';
import type { LibraryEntry } from '../../types/library';
import {
  getAnimeFormatLabel,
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
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
  onLongPress?: () => void;
  onIncrement: () => void;
  onDecrement?: () => void;
  onToggleFavorite: () => void;
  onOpenMenu: () => void;
  onInspect?: () => void;
}

const SHORT_RELEASE_LABEL: Record<MediaReleaseStatus, string> = {
  RELEASING: 'No ar',
  FINISHED: 'Fim',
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

export function MediaCard({
  entry,
  media,
  dynamicColors,
  blurAdultCovers,
  layout,
  titleLanguage,
  selectionMode = false,
  selected = false,
  onToggleSelect,
  onLongPress,
  onIncrement,
  onDecrement,
  onToggleFavorite,
  onOpenMenu,
  onInspect,
}: MediaCardProps) {
  const totalUnits = getMediaTotalUnits(media);
  const isCompleted = entry.status === 'COMPLETED';
  const percent = isCompleted ? 100 : computeProgressPercent(entry.progress, totalUnits);
  const behindCount = getBehindEpisodeCount(entry, media);
  const releaseSchedule = formatCardReleaseSchedule(media);
  const isLongHiatus = isLongHiatusRelease(media);
  const launchDate = formatMediaLaunchDate(media?.startDate);
  const isSensitive = isSensitiveMedia(media);
  const shouldBlur = Boolean(entry.blurCover) || (blurAdultCovers && isSensitive);
  const safeHref = getSafeExternalHref(entry.customUrl);
  const unitShort = entry.type === 'ANIME' ? 'Ep.' : 'Cap.';
  const completedLabel = entry.type === 'ANIME' ? 'Assistido' : 'Lido';
  const isAtMax = totalUnits !== null && entry.progress >= totalUnits;
  const displayTitle = resolveMediaTitle(media, titleLanguage, `Carregando #${entry.anilistId}...`);

  const coverAccent = dynamicColors ? getSafeHexColor(media?.coverColor) : null;
  const activeAccent = coverAccent ?? 'var(--accent)';
  const progressBarColor = isCompleted ? '#10B981' : activeAccent;
  const [brokenCoverUrl, setBrokenCoverUrl] = useState<string | null>(null);
  const showCover = Boolean(media?.coverImage && brokenCoverUrl !== media.coverImage);

  // Touch long-press detection to quickly enter multi-select mode
  const pressTimerRef = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressedRef = useRef(false);

  const clearLongPress = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  const handleTouchStart = (e: TouchEvent) => {
    if (selectionMode || !onLongPress || e.touches.length !== 1) return;
    longPressedRef.current = false;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    clearLongPress();
    pressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(12);
      }
      onLongPress();
    }, 450);
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!touchStartRef.current || e.touches.length !== 1) return;
    const dx = Math.abs(e.touches[0].clientX - touchStartRef.current.x);
    const dy = Math.abs(e.touches[0].clientY - touchStartRef.current.y);
    if (dx > 10 || dy > 10) {
      clearLongPress();
    }
  };

  const handleTouchEnd = () => {
    clearLongPress();
  };

  const handleCardClick = () => {
    if (longPressedRef.current) {
      longPressedRef.current = false;
      return;
    }
    if (selectionMode) {
      onToggleSelect?.();
    }
  };

  const borderStyle = selected
    ? 'var(--accent)'
    : isCompleted
      ? 'rgba(16, 185, 129, 0.35)'
      : coverAccent
        ? `color-mix(in srgb, ${coverAccent} 28%, var(--border-subtle))`
        : 'var(--border-subtle)';

  if (layout === 'list') {
    return (
      <article
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onContextMenu={(e) => e.preventDefault()}
        onClick={selectionMode ? handleCardClick : undefined}
        className={`no-callout flex items-center gap-3 rounded-2xl border bg-[var(--bg-card)] p-2.5 shadow-sm transition ${
          selectionMode ? 'cursor-pointer' : ''
        } ${selected ? 'ring-1 ring-[var(--accent)]' : ''}`}
        style={{ borderColor: borderStyle }}
      >
        {selectionMode && (
          <span
            aria-hidden="true"
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
              selected ? 'border-transparent' : 'border-white/30 bg-black/30'
            }`}
            style={
              selected
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                : undefined
            }
          >
            {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </span>
        )}

        <button
          type="button"
          onClick={selectionMode ? undefined : onInspect}
          disabled={!selectionMode && !media}
          className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-xl bg-black/40 text-left focus:outline-none"
        >
          {showCover && media?.coverImage ? (
            <img
              src={media.coverImage}
              alt={displayTitle}
              loading="lazy"
              draggable={false}
              onError={() => setBrokenCoverUrl(media.coverImage)}
              className={`pointer-events-none h-full w-full object-cover ${shouldBlur ? 'blur-lg scale-110' : ''}`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white/5 p-1 text-center text-[9px] leading-tight text-slate-400">
              {displayTitle.slice(0, 20)}
            </div>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={selectionMode ? undefined : onInspect}
              disabled={!selectionMode && !media}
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
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    isLongHiatus ? 'text-amber-300' : 'text-slate-300'
                  }`}
                >
                  <CalendarClock
                    className="h-3 w-3"
                    style={isLongHiatus ? undefined : { color: 'var(--accent)' }}
                  />
                  {releaseSchedule}
                </span>
              </>
            ) : media ? (
              <>
                <span>•</span>
                <span>{getReleaseBadgeLabel(media)}</span>
              </>
            ) : null}
            {launchDate && (
              <>
                <span>•</span>
                <span>{launchDate}</span>
              </>
            )}
            {isCompleted && (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                <Check className="h-2.5 w-2.5 stroke-[3]" />
                {completedLabel}
              </span>
            )}
            {behindCount > 0 && (
              <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                +{behindCount} {behindCount === 1 ? 'novo' : 'novos'}
              </span>
            )}
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${percent}%`, backgroundColor: progressBarColor }}
            />
          </div>
        </div>

        {!selectionMode && (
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
              onClick={onOpenMenu}
              aria-label="Mais ações"
              title="Mais ações"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 transition hover:text-white"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        )}
      </article>
    );
  }

  const compact = layout === 'grid3';

  return (
    <article
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onContextMenu={(e) => e.preventDefault()}
      onClick={selectionMode ? handleCardClick : undefined}
      className={`no-callout group flex flex-col overflow-hidden rounded-2xl border bg-[var(--bg-card)] shadow-lg shadow-black/20 transition duration-200 ${
        selectionMode ? 'cursor-pointer' : 'hover:-translate-y-0.5'
      } ${selected ? 'ring-2 ring-[var(--accent)]' : ''}`}
      style={{ borderColor: borderStyle }}
    >
      {/* Cover */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-black/40">
        <button
          type="button"
          onClick={selectionMode ? undefined : onInspect}
          disabled={!selectionMode && !media}
          aria-label={
            selectionMode ? `Selecionar ${displayTitle}` : `Ver detalhes de ${displayTitle}`
          }
          className="block h-full w-full text-left focus:outline-none disabled:cursor-default"
        >
          {showCover && media?.coverImage ? (
            <img
              src={media.coverImage}
              alt={displayTitle}
              loading="lazy"
              draggable={false}
              onError={() => setBrokenCoverUrl(media.coverImage)}
              className={`pointer-events-none h-full w-full object-cover transition duration-300 ${
                shouldBlur ? 'blur-xl scale-110' : 'group-hover:scale-[1.03]'
              }`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white/5 p-3 text-center text-xs text-slate-400">
              {displayTitle}
            </div>
          )}
        </button>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />

        {/* Top-left: Selection Checkbox OR Unified Status + Launch Date Pill */}
        {selectionMode ? (
          <div className="pointer-events-none absolute top-2 left-2">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full border-2 shadow-md backdrop-blur-sm transition ${
                selected ? 'border-transparent' : 'border-white/70 bg-black/50'
              }`}
              style={
                selected
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : undefined
              }
            >
              {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
            </span>
          </div>
        ) : (
          <div className="on-cover pointer-events-none absolute top-2 right-10 left-2 flex flex-wrap items-center gap-1">
            {!compact && media && (
              <span
                className={`max-w-full truncate whitespace-nowrap rounded-lg px-1.5 py-0.5 text-[9px] font-bold tracking-tight backdrop-blur-sm ${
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
            )}
            {entry.rating && (
              <span className="rounded-lg bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-400 backdrop-blur-sm">
                ★ {entry.rating}
              </span>
            )}
          </div>
        )}

        {/* Favorite toggle (hidden in selection mode) */}
        {!selectionMode && (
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
            <Star
              className={`h-3.5 w-3.5 ${entry.isFavorite ? 'fill-amber-400 text-amber-400' : ''}`}
            />
          </button>
        )}

        {/* Bottom overlay: Progress + Format/18+ + Completed / Behind tag */}
        <div className="on-cover pointer-events-none absolute inset-x-2 bottom-1.5 flex items-center justify-between gap-1 text-[10px] font-semibold text-white">
          <div className="flex min-w-0 items-center gap-1">
            <span className="truncate">
              {unitShort} {entry.progress}
              {totalUnits ? `/${totalUnits}` : ''}
            </span>
            {!compact && media?.type === 'ANIME' && media.format && media.format !== 'TV' && media.format !== 'TV_SHORT' && (
              <span className="shrink-0 rounded bg-black/70 px-1 py-0.5 text-[8.5px] font-bold text-slate-200">
                {getAnimeFormatLabel(media.format)}
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {!shouldBlur && isSensitive && (
              <span className="rounded bg-rose-600/85 px-1 py-0.5 text-[8.5px] font-extrabold text-white">
                18+
              </span>
            )}
            {isCompleted ? (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/95 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-950 shadow">
                <Check className="h-2.5 w-2.5 stroke-[3]" />
                {!compact && completedLabel}
              </span>
            ) : behindCount > 0 ? (
              <span className="rounded-md bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold text-white shadow">
                +{behindCount} {behindCount === 1 ? 'novo' : 'novos'}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1 w-full bg-white/10">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${percent}%`,
            backgroundColor: progressBarColor,
          }}
        />
      </div>

      {/* Body & Quick Actions */}
      <div className={`flex flex-1 flex-col justify-between gap-2 ${compact ? 'p-2' : 'p-3'}`}>
        <div>
          <button
            type="button"
            onClick={selectionMode ? undefined : onInspect}
            disabled={!selectionMode && !media}
            className={`line-clamp-2 text-left font-semibold leading-snug text-slate-100 transition hover:text-white disabled:cursor-default ${
              compact ? 'text-[11px]' : 'text-xs'
            }`}
          >
            {displayTitle}
          </button>
          {!compact && releaseSchedule ? (
            <p
              className={`mt-1 inline-flex items-center gap-1 text-[10px] font-medium ${
                isLongHiatus ? 'text-amber-300' : 'text-slate-400'
              }`}
            >
              <CalendarClock
                className="h-3 w-3 shrink-0"
                style={isLongHiatus ? undefined : { color: 'var(--accent)' }}
              />
              <span className="truncate">{releaseSchedule}</span>
            </p>
          ) : compact && media?.startDate?.year ? (
            <p className="mt-0.5 text-[10px] text-slate-400">{media.startDate.year}</p>
          ) : null}
        </div>

        {/* Keep exact row height in selectionMode to guarantee 0px layout shift */}
        <div
          aria-hidden={selectionMode}
          className={`flex items-center gap-1.5 ${selectionMode ? 'invisible pointer-events-none' : ''}`}
        >
          <button
            type="button"
            onClick={onIncrement}
            disabled={isAtMax || selectionMode}
            tabIndex={selectionMode ? -1 : undefined}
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
              tabIndex={selectionMode ? -1 : undefined}
              aria-label="Abrir link externo"
              title="Abrir link salvo"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-200 transition hover:border-white/25 hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={onOpenMenu}
            disabled={selectionMode}
            tabIndex={selectionMode ? -1 : undefined}
            aria-label="Mais ações"
            title="Mais ações (editar, favoritar, remover)"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 transition hover:border-white/25 hover:text-white"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
