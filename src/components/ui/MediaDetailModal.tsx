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
  SlidersHorizontal,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { formatCardReleaseSchedule, formatMediaLaunchDate } from '../../domain/schedule';
import { formatRelativeTime, NEWS_UPDATED_EVENT } from '../news/NewsView';
import { findNewsForMedia } from '../../domain/newsMatch';
import { getSafeExternalHref } from '../../domain/urlSanitizer';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { fetchLatestMangaChapter, getKnownLatestReleasedUnit } from '../../services/latestRelease';
import { resolveStremioDeepLink } from '../../services/stremio';
import { getCachedSynopsisPt, translateSynopsisToPt } from '../../services/translate';
import { makeEntryId, type LibraryEntry } from '../../types/library';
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
  const [translating, setTranslating] = useState(false);
  const [translateFailed, setTranslateFailed] = useState(false);

  const displayTitle = resolveMediaTitle(media, titleLanguage);
  const isBlurredByPolicy = Boolean(entry?.blurCover) || (blurAdultCovers && isSensitiveMedia(media));
  const shouldBlur = isBlurredByPolicy && !revealed;

  useEffect(() => {
    setRevealed(false);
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
  const releaseSchedule = formatCardReleaseSchedule(media);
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
        {/* Pinned Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes"
          className="on-cover absolute top-3 right-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md transition hover:bg-black/85"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Scrollable Content (Banner + Header + Body inside same scroll container so nothing clips) */}
        <div className="flex-1 overflow-y-auto">
          {/* Banner */}
          <div className="relative h-28 w-full overflow-hidden bg-black/50 sm:h-36">
            {media.bannerImage ? (
              <img
                src={media.bannerImage}
                alt=""
                className={`h-full w-full object-cover opacity-80 transition ${
                  shouldBlur ? 'blur-2xl scale-110' : ''
                }`}
              />
            ) : media.coverImage ? (
              <img
                src={media.coverImage}
                alt=""
                className="h-full w-full scale-110 object-cover opacity-35 blur-md"
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-card)] via-[var(--bg-card)]/40 to-transparent" />
          </div>

          <div className="px-5 pb-5">
            {/* Header with Cover + Title */}
            <div className="-mt-10 flex items-end gap-3.5 relative z-10">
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

              <div className="min-w-0 flex-1 pt-2 pb-0.5">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider leading-tight">
                  <span style={{ color: 'var(--accent)' }}>
                    {media.type === 'ANIME'
                      ? (getAnimeFormatLabel(media.format) ?? 'Anime')
                      : 'Mangá'}
                  </span>
                  <span className="text-slate-500">•</span>
                  <span className="text-slate-300">{RELEASE_STATUS_LABEL[media.status]}</span>
                  {isSensitiveMedia(media) && (
                    <span className="rounded-md border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-300">
                      18+
                    </span>
                  )}
                  {media.studio && (
                    <>
                      <span className="text-slate-500">•</span>
                      <span className="truncate text-slate-300">{media.studio}</span>
                    </>
                  )}
                </div>

                <h2
                  id="media-detail-title"
                  className="mt-1 font-display text-base font-extrabold leading-snug text-white sm:text-lg"
                >
                  {displayTitle}
                </h2>

                {media.nativeTitle && media.nativeTitle !== displayTitle && (
                  <p className="mt-0.5 truncate text-xs text-slate-400">{media.nativeTitle}</p>
                )}
              </div>
            </div>

          {/* Quick Info Row */}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            {media.averageScore !== null && (
              <span className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[var(--bg-app)] px-2.5 py-1 font-semibold text-amber-400">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {media.averageScore}%
              </span>
            )}

            {launchDate && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-app)] px-2.5 py-1 text-slate-200">
                <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                {media.status === 'NOT_YET_RELEASED'
                  ? (releaseSchedule ?? `Estreia ${launchDate}`)
                  : `Lançado em ${launchDate}`}
              </span>
            )}

            {latestReleased !== null ? (
              <span
                className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 font-semibold"
                style={{
                  borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
                  backgroundColor: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                  color: 'var(--accent)',
                }}
              >
                <Zap className="h-3.5 w-3.5" />
                {media.status === 'FINISHED'
                  ? unitsText
                  : `Último lançado: ${unitShort} ${latestReleased}`}
              </span>
            ) : (
              <span className="rounded-xl border border-white/10 bg-[var(--bg-app)] px-2.5 py-1 text-slate-200">
                {unitsText}
              </span>
            )}

            {media.status === 'RELEASING' && releaseSchedule && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-app)] px-2.5 py-1 text-slate-200">
                <CalendarClock className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                {releaseSchedule}
              </span>
            )}

            {entry?.status === 'COMPLETED' ? (
              <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-400">
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                {media.type === 'ANIME' ? 'Assistido' : 'Lido'}
                {entry.progress > 0 ? ` (${unitShort} ${entry.progress})` : ''}
              </span>
            ) : entry && entry.progress > 0 ? (
              <span className="rounded-xl border border-white/10 bg-[var(--bg-app)] px-2.5 py-1 font-medium text-slate-300">
                Seu progresso: {unitShort} {entry.progress}
              </span>
            ) : null}

            {entry?.rating && (
              <span
                className="rounded-xl px-2.5 py-1 font-semibold"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)',
                  color: 'var(--accent)',
                }}
              >
                Sua nota: {entry.rating}/10
              </span>
            )}
          </div>

          {/* Copy Name + Trailer + External Links */}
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

            {safeTrailerUrl && (
              <a
                href={safeTrailerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:text-white"
              >
                <Play className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Trailer
              </a>
            )}

            {media.type === 'ANIME' && (
              <button
                type="button"
                disabled={openingStremio}
                onClick={() => void handleOpenStremio()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#7B5BF5]/45 bg-[#7B5BF5]/15 px-3 py-2 text-xs font-semibold text-[#C4B5FD] transition hover:border-[#7B5BF5]/70 hover:bg-[#7B5BF5]/25 active:scale-95 disabled:opacity-60"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#A78BFA]" />
                {openingStremio ? 'Abrindo...' : 'Stremio'}
              </button>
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
          {media.relations.length > 0 && (
            <div className="mt-5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Obras relacionadas
              </h3>
              <div className="no-scrollbar mt-2 flex gap-2.5 overflow-x-auto pb-1">
                {media.relations.map((rel) => {
                  const relEntryId = makeEntryId(rel.type, rel.id);
                  const inLibrary = libraryEntryIds.has(relEntryId);
                  return (
                    <div
                      key={`${rel.relationType}_${relEntryId}`}
                      className="flex w-28 shrink-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-[var(--bg-app)]"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectRelation?.(rel)}
                        className="relative aspect-[2/3] w-full overflow-hidden bg-black/40 text-left"
                      >
                        {rel.coverImage && (
                          <img
                            src={rel.coverImage}
                            alt={rel.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        )}
                        <span className="absolute bottom-1 left-1 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          {RELATION_LABELS[rel.relationType] ?? rel.relationType}
                        </span>
                      </button>
                      <div className="flex flex-1 flex-col justify-between gap-1.5 p-2">
                        <p className="line-clamp-2 text-[11px] font-semibold leading-tight text-slate-200">
                          {rel.title}
                        </p>
                        {onQuickAdd && (
                          <button
                            type="button"
                            disabled={inLibrary && !onQuickRemove}
                            onClick={() => {
                              if (inLibrary && onQuickRemove) {
                                void onQuickRemove(relEntryId);
                              } else {
                                void onQuickAdd({ id: rel.id, type: rel.type, title: rel.title });
                              }
                            }}
                            className={`inline-flex w-full items-center justify-center gap-1 rounded-lg py-1 text-[10px] font-semibold transition ${
                              inLibrary
                                ? 'bg-emerald-500/15 text-emerald-400 hover:bg-rose-500/15 hover:text-rose-300'
                                : 'bg-white/10 text-slate-200 hover:bg-white/20'
                            }`}
                          >
                            {inLibrary ? (
                              <>
                                <Check className="h-3 w-3" /> Na estante
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" /> Adicionar
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recommendations (toggle in Settings) */}
          {showRecommendations && (media.recommendations?.length ?? 0) > 0 && (
            <div className="mt-5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quem curtiu também recomenda
              </h3>
              <div className="no-scrollbar mt-2 flex gap-2.5 overflow-x-auto pb-1">
                {(media.recommendations ?? []).map((rel) => {
                  const relEntryId = makeEntryId(rel.type, rel.id);
                  const inLibrary = libraryEntryIds.has(relEntryId);
                  return (
                    <div
                      key={`${rel.relationType}_${relEntryId}`}
                      className="flex w-28 shrink-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-[var(--bg-app)]"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectRelation?.(rel)}
                        className="relative aspect-[2/3] w-full overflow-hidden bg-black/40 text-left"
                      >
                        {rel.coverImage && (
                          <img
                            src={rel.coverImage}
                            alt={rel.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        )}
                        <span className="absolute bottom-1 left-1 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          {rel.type === 'ANIME' ? 'Anime' : 'Mangá'}
                        </span>
                      </button>
                      <div className="flex flex-1 flex-col justify-between gap-1.5 p-2">
                        <p className="line-clamp-2 text-[11px] font-semibold leading-tight text-slate-200">
                          {rel.title}
                        </p>
                        {onQuickAdd && (
                          <button
                            type="button"
                            disabled={inLibrary && !onQuickRemove}
                            onClick={() => {
                              if (inLibrary && onQuickRemove) {
                                void onQuickRemove(relEntryId);
                              } else {
                                void onQuickAdd({ id: rel.id, type: rel.type, title: rel.title });
                              }
                            }}
                            className={`inline-flex w-full items-center justify-center gap-1 rounded-lg py-1 text-[10px] font-semibold transition ${
                              inLibrary
                                ? 'bg-emerald-500/15 text-emerald-400 hover:bg-rose-500/15 hover:text-rose-300'
                                : 'bg-white/10 text-slate-200 hover:bg-white/20'
                            }`}
                          >
                            {inLibrary ? (
                              <>
                                <Check className="h-3 w-3" /> Na estante
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" /> Adicionar
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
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
