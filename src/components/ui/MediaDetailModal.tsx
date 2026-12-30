import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Languages,
  Plus,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { getSafeExternalHref } from '../../domain/urlSanitizer';
import { getCachedSynopsisPt, translateSynopsisToPt } from '../../services/translate';
import type { LibraryEntry } from '../../types/library';
import type { MediaMetadata, MediaReleaseStatus } from '../../types/media';

interface MediaDetailModalProps {
  media: MediaMetadata;
  entry?: LibraryEntry | null;
  onClose: () => void;
  onCopyTitle: (title: string) => void;
  onQuickAdd?: (media: MediaMetadata) => Promise<void>;
  onOpenEdit?: (entry: LibraryEntry) => void;
}

const RELEASE_STATUS_LABEL: Record<MediaReleaseStatus, string> = {
  RELEASING: 'Em lançamento',
  FINISHED: 'Finalizado',
  NOT_YET_RELEASED: 'Em breve',
  CANCELLED: 'Cancelado',
  HIATUS: 'Em hiato',
};

export function MediaDetailModal({
  media,
  entry,
  onClose,
  onCopyTitle,
  onQuickAdd,
  onOpenEdit,
}: MediaDetailModalProps) {
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const [translatedSynopsis, setTranslatedSynopsis] = useState<string | null>(() =>
    getCachedSynopsisPt(media.id)
  );
  const [showOriginal, setShowOriginal] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translateFailed, setTranslateFailed] = useState(false);

  useEffect(() => {
    const original = media.description;
    if (!original) return;

    const cached = getCachedSynopsisPt(media.id);
    if (cached) {
      setTranslatedSynopsis(cached);
      setTranslating(false);
      setTranslateFailed(false);
      return;
    }

    let active = true;
    setTranslating(true);
    setTranslateFailed(false);

    translateSynopsisToPt(media.id, original)
      .then((pt) => {
        if (active) setTranslatedSynopsis(pt);
      })
      .catch(() => {
        if (active) setTranslateFailed(true);
      })
      .finally(() => {
        if (active) setTranslating(false);
      });

    return () => {
      active = false;
    };
  }, [media.id, media.description]);

  const handleRetryTranslate = async () => {
    if (!media.description) return;
    setTranslating(true);
    setTranslateFailed(false);
    try {
      const pt = await translateSynopsisToPt(media.id, media.description);
      setTranslatedSynopsis(pt);
      setShowOriginal(false);
    } catch {
      setTranslateFailed(true);
    } finally {
      setTranslating(false);
    }
  };

  const safeAniListUrl = getSafeExternalHref(media.siteUrl);
  const safeCustomUrl = getSafeExternalHref(entry?.customUrl);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(media.title);
      } else {
        const el = document.createElement('textarea');
        el.value = media.title;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopied(true);
      onCopyTitle(media.title);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopyTitle(media.title);
    }
  };

  const handleAdd = async () => {
    if (!onQuickAdd) return;
    setAdding(true);
    try {
      await onQuickAdd(media);
    } finally {
      setAdding(false);
    }
  };

  const unitsText =
    media.type === 'ANIME'
      ? media.episodes
        ? `${media.episodes} episódios`
        : 'Episódios em aberto'
      : media.chapters
        ? `${media.chapters} capítulos`
        : 'Capítulos em aberto';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/10 bg-[var(--bg-card)] shadow-2xl">
        {/* Banner + Close */}
        <div className="relative h-28 w-full shrink-0 overflow-hidden bg-black/50 sm:h-36">
          {media.bannerImage ? (
            <img
              src={media.bannerImage}
              alt=""
              className="h-full w-full object-cover opacity-80"
            />
          ) : media.coverImage ? (
            <img
              src={media.coverImage}
              alt=""
              className="h-full w-full scale-110 object-cover opacity-35 blur-md"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-card)] via-[var(--bg-card)]/40 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-slate-200 backdrop-blur-md transition hover:bg-black/80 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 pb-5">
          {/* Header with Cover + Title */}
          <div className="-mt-12 flex items-end gap-3.5 relative">
            <div className="aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-black/50 shadow-xl">
              {media.coverImage && (
                <img
                  src={media.coverImage}
                  alt={media.title}
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <div className="min-w-0 flex-1 pb-0.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                <span style={{ color: 'var(--accent)' }}>
                  {media.type === 'ANIME' ? 'Anime' : 'Mangá'}
                </span>
                <span className="text-slate-500">•</span>
                <span className="text-slate-300">{RELEASE_STATUS_LABEL[media.status]}</span>
              </div>

              <h2
                id="media-detail-title"
                className="mt-1 font-display text-base font-extrabold leading-snug text-white sm:text-lg"
              >
                {media.title}
              </h2>

              {media.nativeTitle && (
                <p className="mt-0.5 truncate text-xs text-slate-400">{media.nativeTitle}</p>
              )}
            </div>
          </div>

          {/* Quick Info Row */}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            {media.averageScore !== null && (
              <span className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[var(--bg-app)] px-2.5 py-1 font-semibold text-amber-300">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {media.averageScore}%
              </span>
            )}
            <span className="rounded-xl border border-white/10 bg-[var(--bg-app)] px-2.5 py-1 text-slate-200">
              {unitsText}
            </span>
            {media.nextAiringEpisode && (
              <span
                className="rounded-xl px-2.5 py-1 font-semibold"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)',
                  color: 'var(--accent)',
                }}
              >
                Próx.: Ep. {media.nextAiringEpisode.episode}
              </span>
            )}
          </div>

          {/* Copy Name + External Links */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[var(--bg-app)] px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-white/30 active:scale-95"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Nome copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  Copiar nome
                </>
              )}
            </button>

            {safeAniListUrl && (
              <a
                href={safeAniListUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                AniList
              </a>
            )}

            {safeCustomUrl && (
              <a
                href={safeCustomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Meu link
              </a>
            )}
          </div>

          {/* Genres */}
          {media.genres.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {media.genres.map((genre) => (
                <span
                  key={genre}
                  className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-slate-300"
                >
                  {genre}
                </span>
              ))}
            </div>
          )}

          {/* Synopsis */}
          <div className="mt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Sinopse{' '}
                {translating && (
                  <span className="ml-1 font-normal normal-case text-slate-500">
                    (traduzindo...)
                  </span>
                )}
              </h3>

              {media.description && translatedSynopsis && (
                <button
                  type="button"
                  onClick={() => setShowOriginal((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[var(--bg-app)] px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
                >
                  <Languages className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                  {showOriginal ? 'Ver em PT' : 'Ver original'}
                </button>
              )}

              {media.description && !translatedSynopsis && translateFailed && !translating && (
                <button
                  type="button"
                  onClick={() => void handleRetryTranslate()}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[var(--bg-app)] px-2 py-1 text-[11px] font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
                >
                  <Languages className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                  Traduzir
                </button>
              )}
            </div>

            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {!media.description
                ? 'Sinopse indisponível no AniList para esta obra.'
                : showOriginal || !translatedSynopsis
                  ? media.description
                  : translatedSynopsis}
            </p>
          </div>
        </div>

        {/* Footer Action */}
        <div className="flex items-center justify-end gap-2 border-t border-white/10 bg-[var(--bg-app)]/60 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/5"
          >
            Fechar
          </button>

          {entry && onOpenEdit ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenEdit(entry);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-md transition hover:brightness-110"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Editar na estante
            </button>
          ) : !entry && onQuickAdd ? (
            <button
              type="button"
              disabled={adding}
              onClick={() => void handleAdd()}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-md transition hover:brightness-110 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {adding ? 'Adicionando...' : 'Adicionar à estante'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
