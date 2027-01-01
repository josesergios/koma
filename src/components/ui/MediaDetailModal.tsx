import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CalendarDays,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Languages,
  Play,
  Plus,
  Share2,
  SlidersHorizontal,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { getGenreLabelPt } from '../../domain/genres';
import {
  formatDetailReleaseSchedule,
  formatMediaLaunchDate,
  isLongHiatusRelease,
} from '../../domain/schedule';
import { formatRelativeTime, NEWS_UPDATED_EVENT } from '../news/NewsView';
import { findNewsForMedia } from '../../domain/newsMatch';
import { getSafeExternalHref } from '../../domain/urlSanitizer';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { MediaRelationCarousel } from './MediaRelationCarousel';
import { fetchLatestMangaChapter, getKnownLatestReleasedUnit } from '../../services/latestRelease';
import { resolveStremioDeepLink } from '../../services/stremio';
import { getCachedSynopsisPt, translateSynopsisToPt } from '../../services/translate';
import { type LibraryEntry } from '../../types/library';
import {
  getAnimeFormatLabel,
  isSensitiveMedia,
  resolveMediaTitle,
  type MediaMetadata,
  type MediaRelationItem,
  type MediaReleaseStatus,
  type TitleLanguage,
} from '../../types/media';

interface NewsLite {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  publishedAt: string;
}

const NEWS_MAX_AGE_MS = 10 * 60 * 1000;
let newsPromise: Promise<NewsLite[]> | null = null;
let newsLoadedAt = 0;
if (typeof window !== 'undefined') {
  // Refresh when the News tab fetched a newer feed.
  window.addEventListener(NEWS_UPDATED_EVENT, () => {
    newsPromise = null;
  });
}
function loadNewsOnce(): Promise<NewsLite[]> {
  if (newsPromise && Date.now() - newsLoadedAt > NEWS_MAX_AGE_MS) newsPromise = null;
  if (!newsPromise) {
    newsLoadedAt = Date.now();
    newsPromise = fetch(`${import.meta.env.BASE_URL}news.json`)
      .then((r) => (r.ok ? r.json() : { articles: [] }))
      .then((d: { articles?: NewsLite[] }) => (Array.isArray(d.articles) ? d.articles : []))
      .catch(() => {
        newsPromise = null;
        return [];
      });
  }
  return newsPromise;
}

interface MediaDetailModalProps {
  media: MediaMetadata;
  entry?: LibraryEntry | null;
  libraryEntryIds: Set<string>;
  titleLanguage: TitleLanguage;
  blurAdultCovers?: boolean;
  onClose: () => void;
  onCopyTitle: (title: string) => void;
  onQuickAdd?: (media: Pick<MediaMetadata, 'id' | 'type' | 'title'>) => Promise<void>;
  onQuickRemove?: (entryId: string) => Promise<void>;
  onOpenEdit?: (entry: LibraryEntry) => void;
  onSelectRelation?: (relation: MediaRelationItem) => void;
  showRecommendations?: boolean;
}

const RELEASE_STATUS_LABEL: Record<MediaReleaseStatus, string> = {
  RELEASING: 'Em lançamento',
  FINISHED: 'Finalizado',
  NOT_YET_RELEASED: 'Em breve',
  CANCELLED: 'Cancelado',
  HIATUS: 'Em hiato',
};

const RELATION_LABELS: Record<string, string> = {
  SEQUEL: 'Sequência',
  PREQUEL: 'Prequela',
  ADAPTATION: 'Adaptação',
  SOURCE: 'Obra original',
  SIDE_STORY: 'História paralela',
  SPIN_OFF: 'Spin-off',
  PARENT: 'Principal',
};

export function MediaDetailModal({
  media,
  entry,
  libraryEntryIds,
  titleLanguage,
  blurAdultCovers = true,
  onClose,
  onCopyTitle,
  onQuickAdd,
  onQuickRemove,
  onOpenEdit,
  onSelectRelation,
  showRecommendations = true,
}: MediaDetailModalProps) {
  useModalBackHandler(true, onClose);
  const [newsList, setNewsList] = useState<NewsLite[]>([]);
  useEffect(() => {
    let alive = true;
    void loadNewsOnce().then((list) => {
      if (alive) setNewsList(list);
    });
    return () => {
      alive = false;
    };
  }, []);
  const relatedNews = useMemo(
    () => findNewsForMedia(newsList, [media.romajiTitle, media.englishTitle, media.title]),
    [newsList, media.romajiTitle, media.englishTitle, media.title]
  );
  const [copied, setCopied] = useState(false);
  const [adding, setAdding] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [translatedSynopsis, setTranslatedSynopsis] = useState<string | null>(() =>
    getCachedSynopsisPt(media.id)
  );
  const [showOriginal, setShowOriginal] = useState(false);
  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translateFailed, setTranslateFailed] = useState(false);

  const displayTitle = resolveMediaTitle(media, titleLanguage);
  const isBlurredByPolicy = Boolean(entry?.blurCover) || (blurAdultCovers && isSensitiveMedia(media));
  const shouldBlur = isBlurredByPolicy && !revealed;

  useEffect(() => {
    setRevealed(false);
    setSynopsisExpanded(false);
  }, [media.id]);

  useEffect(() => {
    const original = media.description;
    setShowOriginal(false);
    if (!original) {
      setTranslatedSynopsis(null);
      return;
    }

    const cached = getCachedSynopsisPt(media.id);
    if (cached) {
      setTranslatedSynopsis(cached);
      setTranslating(false);
      setTranslateFailed(false);
      return;
    }

    let active = true;
    setTranslatedSynopsis(null);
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

  const [openingStremio, setOpeningStremio] = useState(false);

  const handleOpenStremio = async () => {
    setOpeningStremio(true);
    try {
      const deepLink = await resolveStremioDeepLink(media);
      window.location.href = deepLink;
    } finally {
      setOpeningStremio(false);
    }
  };

  const knownLatest = getKnownLatestReleasedUnit(media);
  const [latestReleased, setLatestReleased] = useState<number | null>(knownLatest);

  useEffect(() => {
    setLatestReleased(knownLatest);
    if (knownLatest !== null || media.type !== 'MANGA') return;

    const controller = new AbortController();
    fetchLatestMangaChapter(media, controller.signal).then((ch) => {
      if (!controller.signal.aborted && ch !== null) {
        setLatestReleased(ch);
      }
    });
    return () => controller.abort();
  }, [media, knownLatest]);

  const launchDate = formatMediaLaunchDate(media.startDate);
  const releaseSchedule = formatDetailReleaseSchedule(media);
  const isLongHiatus = isLongHiatusRelease(media);
  const unitShort = media.type === 'ANIME' ? 'Ep.' : 'Cap.';

  const safeCustomUrl = getSafeExternalHref(entry?.customUrl);
  const safeTrailerUrl = getSafeExternalHref(media.trailerUrl);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(displayTitle);
      } else {
        const el = document.createElement('textarea');
        el.value = displayTitle;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopied(true);
      onCopyTitle(displayTitle);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopyTitle(displayTitle);
    }
  };

  const handleAdd = async () => {
    if (!onQuickAdd) return;
    setAdding(true);
    try {
      await onQuickAdd({ id: media.id, type: media.type, title: displayTitle });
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

  const handleShare = async () => {
    const url = getSafeExternalHref(media.siteUrl);
    if (!url) return;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: displayTitle, url });
        return;
      } catch {
        // User cancelled or share failed; fall back to copy
      }
    }
    onCopyTitle(url);
  };

  const synopsisText = !media.description
    ? 'Sinopse indisponível no AniList para esta obra.'
    : showOriginal || !translatedSynopsis
      ? media.description
      : translatedSynopsis;
  const isLongSynopsis = Boolean(media.description && synopsisText.length > 240);
  const formatLabel =
    media.type === 'ANIME' ? (getAnimeFormatLabel(media.format) ?? 'Anime') : 'Mangá';
  const isCaughtUp =
    latestReleased !== null &&
    entry &&
    entry.progress >= latestReleased &&
    entry.status !== 'COMPLETED';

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
      <div className="relative flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/10 bg-[var(--bg-card)] shadow-2xl">
        {/* Pinned Clean Top Header Bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[var(--bg-card)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
            <span
              className="shrink-0 rounded-md border px-1.5 py-0.5"
              style={{
                borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                backgroundColor: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                color: 'var(--accent)',
              }}
            >
              {formatLabel}
            </span>
            {isSensitiveMedia(media) && (
              <span className="shrink-0 rounded-md border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-300">
                18+
              </span>
            )}
            <span className="truncate text-slate-300">
              {RELEASE_STATUS_LABEL[media.status]}
              {media.studio ? ` • ${media.studio}` : ''}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-200 transition hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {/* Compact Hero: Cover + Title + Unified Metadata */}
          <div className="flex items-start gap-3.5">
            <div className="relative aspect-[2/3] w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-black/50 shadow-xl">
              {media.coverImage && (
                <img
                  src={media.coverImage}
                  alt={displayTitle}
                  className={`h-full w-full object-cover transition ${
                    shouldBlur ? 'blur-xl scale-110' : ''
                  }`}
                />
              )}
              {isBlurredByPolicy && (
                <button
                  type="button"
                  onClick={() => setRevealed((v) => !v)}
                  aria-label={revealed ? 'Ocultar capa' : 'Revelar capa'}
                  className="on-cover absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-lg bg-black/80 py-1 text-[10px] font-bold text-white backdrop-blur-md transition hover:bg-black"
                >
                  {revealed ? (
                    <>
                      <EyeOff className="h-3 w-3" /> Ocultar
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" /> Revelar
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <h2
                  id="media-detail-title"
                  className="font-display text-base font-extrabold leading-snug text-white sm:text-lg"
                >
                  {displayTitle}
                </h2>
                {media.nativeTitle && media.nativeTitle !== displayTitle && (
                  <p className="mt-0.5 truncate text-xs text-slate-400">{media.nativeTitle}</p>
                )}
              </div>

              {/* Single compact metadata line */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300">
                {media.averageScore !== null && (
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {media.averageScore}%
                  </span>
                )}
                {launchDate && (
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                    {media.status === 'NOT_YET_RELEASED'
                      ? (releaseSchedule ?? `Estreia ${launchDate}`)
                      : launchDate}
                  </span>
                )}
                {media.status === 'RELEASING' && releaseSchedule && (
                  <span
                    className={`inline-flex items-center gap-1 ${
                      isLongHiatus ? 'font-semibold text-amber-300' : 'text-slate-300'
                    }`}
                  >
                    <CalendarClock
                      className="h-3.5 w-3.5"
                      style={isLongHiatus ? undefined : { color: 'var(--accent)' }}
                    />
                    {releaseSchedule}
                  </span>
                )}
              </div>

              {/* Unified Progress + Latest Released Pill */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {entry?.status === 'COMPLETED' ? (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-400">
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    {media.type === 'ANIME' ? 'Assistido' : 'Lido'}
                    {entry.progress > 0 ? ` (${unitShort} ${entry.progress})` : ''}
                  </span>
                ) : entry && entry.progress > 0 && latestReleased !== null ? (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold"
                    style={{
                      borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                      backgroundColor: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>
                      {unitShort} {entry.progress} / {latestReleased}
                    </span>
                    {isCaughtUp && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                        Em dia
                      </span>
                    )}
                  </span>
                ) : latestReleased !== null ? (
                  <span
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold"
                    style={{
                      borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                      backgroundColor: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    {media.status === 'FINISHED'
                      ? unitsText
                      : `Último: ${unitShort} ${latestReleased}`}
                  </span>
                ) : (
                  <span className="rounded-lg border border-white/10 bg-[var(--bg-app)] px-2.5 py-1 text-slate-300">
                    {entry && entry.progress > 0
                      ? `${unitShort} ${entry.progress}`
                      : unitsText}
                  </span>
                )}

                {entry?.rating && (
                  <span
                    className="rounded-lg px-2 py-1 font-semibold"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)',
                      color: 'var(--accent)',
                    }}
                  >
                    ★ {entry.rating}/10
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Actions Row */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {media.type === 'ANIME' && (
              <button
                type="button"
                disabled={openingStremio}
                onClick={() => void handleOpenStremio()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#7B5BF5]/45 bg-[#7B5BF5]/15 px-3 py-2 text-xs font-semibold text-[#C4B5FD] transition hover:border-[#7B5BF5]/70 hover:bg-[#7B5BF5]/25 active:scale-95 disabled:opacity-60"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#A78BFA]" />
                {openingStremio ? 'Abrindo...' : 'Stremio'}
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-white/25 active:scale-95"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  Copiar
                </>
              )}
            </button>

            {media.siteUrl && (
              <button
                type="button"
                onClick={() => void handleShare()}
                aria-label={`Compartilhar ${displayTitle}`}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-white/25 active:scale-95"
              >
                <Share2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Enviar
              </button>
            )}

            {safeTrailerUrl && (
              <a
                href={safeTrailerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:text-white"
              >
                <Play className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Trailer
              </a>
            )}

            {safeCustomUrl && (
              <a
                href={safeCustomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Meu link
              </a>
            )}
          </div>

          {/* Official Streaming Platforms (Informational only) */}
          {media.type === 'ANIME' && media.streamingPlatforms && media.streamingPlatforms.length > 0 && (
            <div className="mt-4 rounded-2xl border border-white/10 bg-[var(--bg-app)] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Streaming oficial
                </p>
                <span className="text-[10px] text-slate-500">Informativo</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {media.streamingPlatforms.map((platform) => (
                  <span
                    key={platform.site}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-slate-200"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: platform.color || 'var(--accent)' }}
                    />
                    {platform.site}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-slate-500">
                A disponibilidade pode variar conforme a região.
              </p>
            </div>
          )}

          {/* Personal Note */}
          {entry?.notes && (
            <div className="mt-4 rounded-2xl border border-white/10 bg-[var(--bg-app)] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Sua anotação
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">{entry.notes}</p>
            </div>
          )}

          {/* Genres in Portuguese */}
          {media.genres.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {media.genres.map((genre) => (
                <span
                  key={genre}
                  className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-slate-300"
                >
                  {getGenreLabelPt(genre)}
                </span>
              ))}
            </div>
          )}

          {/* Collapsible Synopsis */}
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

            <p
              className={`mt-1.5 text-xs leading-relaxed text-slate-300 ${
                isLongSynopsis && !synopsisExpanded ? 'line-clamp-4' : ''
              }`}
            >
              {synopsisText}
            </p>
            {isLongSynopsis && (
              <button
                type="button"
                onClick={() => setSynopsisExpanded((v) => !v)}
                className="mt-1 text-xs font-semibold transition hover:brightness-110"
                style={{ color: 'var(--accent)' }}
              >
                {synopsisExpanded ? 'Ler menos' : 'Ler mais'}
              </button>
            )}
          </div>

          {relatedNews.length > 0 && (
            <div className="mt-5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Notícias sobre esta obra
              </h3>
              <ul className="mt-2 space-y-1.5">
                {relatedNews.map((n) => {
                  const href = getSafeExternalHref(n.url);
                  if (!href) return null;
                  return (
                    <li key={n.id}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 py-2 transition hover:border-white/25"
                      >
                        <p className="line-clamp-2 text-xs font-semibold text-slate-200">
                          {n.title}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-500">
                          {n.source} • {formatRelativeTime(n.publishedAt)}
                        </p>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Related Works (Sequels, Prequels, Manga Adaptation) */}
          <MediaRelationCarousel
            title="Obras relacionadas"
            items={media.relations}
            libraryEntryIds={libraryEntryIds}
            getBadgeLabel={(rel) => RELATION_LABELS[rel.relationType] ?? rel.relationType}
            onSelect={onSelectRelation}
            onQuickAdd={onQuickAdd}
            onQuickRemove={onQuickRemove}
          />

          {/* Recommendations (toggle in Settings) */}
          {showRecommendations && (
            <MediaRelationCarousel
              title="Quem curtiu também recomenda"
              items={media.recommendations ?? []}
              libraryEntryIds={libraryEntryIds}
              getBadgeLabel={(rel) => (rel.type === 'ANIME' ? 'Anime' : 'Mangá')}
              onSelect={onSelectRelation}
              onQuickAdd={onQuickAdd}
              onQuickRemove={onQuickRemove}
            />
          )}
        </div>

        {/* Clean Single-Line Footer */}
        <div className="shrink-0 border-t border-white/10 bg-[var(--bg-app)]/70 px-5 py-3">
          {entry && onOpenEdit ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenEdit(entry);
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold shadow-md transition hover:brightness-110"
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
              className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold shadow-md transition hover:brightness-110 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {adding ? 'Adicionando...' : 'Adicionar à estante'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl border border-white/10 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-white/5"
            >
              Fechar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
