import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import {
  formatCardReleaseSchedule,
  formatMediaLaunchDate,
  isLongHiatusRelease,
} from '../../domain/schedule';
import { makeEntryId } from '../../types/library';
import {
  getAnimeFormatLabel,
  isSensitiveMedia,
  resolveMediaTitle,
  type MediaMetadata,
  type MediaReleaseStatus,
  type TitleLanguage,
} from '../../types/media';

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

interface DiscoverGridProps {
  items: MediaMetadata[];
  libraryEntryIds: Set<string>;
  titleLanguage: TitleLanguage;
  blurAdultCovers: boolean;
  onQuickAdd: (media: MediaMetadata) => Promise<void>;
  onQuickRemove: (entryId: string) => Promise<void>;
  onInspectMedia: (media: MediaMetadata) => void;
}

export function DiscoverGrid({
  items,
  libraryEntryIds,
  titleLanguage,
  blurAdultCovers,
  onQuickAdd,
  onQuickRemove,
  onInspectMedia,
}: DiscoverGridProps) {
  const [brokenCovers, setBrokenCovers] = useState<Set<string>>(() => new Set());

  const markCoverBroken = (url: string) => {
    setBrokenCovers((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {items.map((media) => {
        const entryId = makeEntryId(media.type, media.id);
        const alreadyAdded = libraryEntryIds.has(entryId);
        const displayTitle = resolveMediaTitle(media, titleLanguage);
        const isUpcoming = media.status === 'NOT_YET_RELEASED';
        const releaseSchedule = formatCardReleaseSchedule(media);
        const isLongHiatus = isLongHiatusRelease(media);
        const launchDate = formatMediaLaunchDate(media.startDate);
        const isSensitive = isSensitiveMedia(media);
        const shouldBlur = blurAdultCovers && isSensitive;
        const showCover = Boolean(media.coverImage && !brokenCovers.has(media.coverImage));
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
                {showCover && media.coverImage ? (
                  <img
                    src={media.coverImage}
                    alt={displayTitle}
                    loading="lazy"
                    onError={() => markCoverBroken(media.coverImage)}
                    className={`h-full w-full object-cover transition duration-300 ${
                      shouldBlur ? 'blur-xl scale-110' : 'group-hover:scale-[1.03]'
                    }`}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-white/5 p-3 text-center text-xs text-slate-400">
                    {displayTitle}
                  </div>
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
                      <span
                        className={`truncate rounded-lg px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm ${
                          isLongHiatus
                            ? 'bg-amber-500/85 text-white'
                            : 'bg-black/85 text-white'
                        }`}
                      >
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
