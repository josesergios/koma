import { useEffect, useState, type FormEvent } from 'react';
import { Check, ChevronDown, Copy, EyeOff, Minus, Plus, Star, Trash2, X, Zap } from 'lucide-react';
import { sanitizeCustomUrl } from '../../domain/urlSanitizer';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { fetchLatestMangaChapter, getKnownLatestReleasedUnit } from '../../services/latestRelease';
import type { EntryStatus, LibraryEntry } from '../../types/library';
import {
  getMediaTotalUnits,
  resolveMediaTitle,
  type MediaMetadata,
  type TitleLanguage,
} from '../../types/media';

interface EditEntryModalProps {
  entry: LibraryEntry;
  media: MediaMetadata | null;
  titleLanguage?: TitleLanguage;
  onClose: () => void;
  onCopyTitle?: (title: string) => void;
  onSave: (updates: {
    status: EntryStatus;
    progress: number;
    isFavorite: boolean;
    customUrl: string | null;
    rating: number | null;
    notes: string | null;
    blurCover: boolean;
  }) => Promise<void>;
  onDelete: () => Promise<void>;
}

const STATUS_OPTIONS: Array<{ value: EntryStatus; label: string }> = [
  { value: 'WATCHING', label: 'Acompanhando' },
  { value: 'PLANNING', label: 'Na fila' },
  { value: 'PAUSED', label: 'Pausado' },
  { value: 'COMPLETED', label: 'Concluído' },
];

export function EditEntryModal({
  entry,
  media,
  titleLanguage = 'romaji',
  onClose,
  onCopyTitle,
  onSave,
  onDelete,
}: EditEntryModalProps) {
  useModalBackHandler(true, onClose);
  const [status, setStatus] = useState<EntryStatus>(entry.status);
  const [progress, setProgress] = useState<number>(entry.progress);
  const [isFavorite, setIsFavorite] = useState<boolean>(entry.isFavorite);
  const [blurCover, setBlurCover] = useState<boolean>(Boolean(entry.blurCover));
  const [customUrl, setCustomUrl] = useState<string>(entry.customUrl ?? '');
  const [rating, setRating] = useState<number | null>(entry.rating ?? null);
  const [notes, setNotes] = useState<string>(entry.notes ?? '');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [showExtra, setShowExtra] = useState<boolean>(() =>
    Boolean(entry.rating || entry.notes || entry.customUrl)
  );
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = window.setTimeout(() => setConfirmDelete(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmDelete]);

  const totalUnits = getMediaTotalUnits(media);
  const knownLatest = getKnownLatestReleasedUnit(media);
  const [latestReleased, setLatestReleased] = useState<number | null>(knownLatest);
  const [loadingLatest, setLoadingLatest] = useState(false);

  useEffect(() => {
    setLatestReleased(knownLatest);
    if (knownLatest !== null || !media || media.type !== 'MANGA') {
      setLoadingLatest(false);
      return;
    }

    const controller = new AbortController();
    setLoadingLatest(true);
    fetchLatestMangaChapter(media, controller.signal)
      .then((ch) => {
        if (!controller.signal.aborted && ch !== null) {
          setLatestReleased(ch);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingLatest(false);
      });

    return () => controller.abort();
  }, [media, knownLatest]);

  const unitLabel = entry.type === 'ANIME' ? 'Episódio atual' : 'Capítulo atual';
  const unitShort = entry.type === 'ANIME' ? 'Ep.' : 'Cap.';
  const displayTitle = resolveMediaTitle(media, titleLanguage, `Obra #${entry.anilistId}`);
  const sliderMax = latestReleased ?? totalUnits;

  const clampProgress = (val: number) => {
    const safe = Math.max(0, Math.floor(val));
    return totalUnits ? Math.min(safe, totalUnits) : safe;
  };

  const applyProgress = (rawVal: number) => {
    const next = clampProgress(rawVal);
    setProgress(next);
    if (totalUnits && next >= totalUnits) {
      setStatus('COMPLETED');
    } else if (status === 'PLANNING' && next > 0) {
      setStatus('WATCHING');
    }
  };

  const adjustProgress = (delta: number) => {
    applyProgress(progress + delta);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(displayTitle);
    } catch {
      // ignore
    }
    setCopied(true);
    onCopyTitle?.(displayTitle);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const sanitized = sanitizeCustomUrl(customUrl);
    if (!sanitized.valid) {
      setUrlError(sanitized.error ?? 'URL inválida.');
      setShowExtra(true);
      return;
    }

    setUrlError(null);
    setSaving(true);
    try {
      await onSave({
        status,
        progress: clampProgress(progress),
        isFavorite,
        customUrl: sanitized.url,
        rating,
        notes: notes.trim() ? notes.trim().slice(0, 500) : null,
        blurCover,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await onDelete();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const extraSummary = [
    rating !== null ? `★ ${rating}/10` : null,
    notes.trim() ? 'Nota' : null,
    customUrl.trim() ? 'Link' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-entry-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/10 bg-[var(--bg-card)] shadow-2xl">
        {/* Compact Sticky Header (no frozen banner cutting content) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[var(--bg-card)] px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <span
              className="text-[10px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--accent)' }}
            >
              {entry.type === 'ANIME' ? 'Anime' : 'Mangá'}
            </span>
            <div className="mt-0.5 flex items-center gap-1.5">
              <h2
                id="edit-entry-title"
                className="truncate font-display text-base font-bold text-white"
              >
                {displayTitle}
              </h2>
              <button
                type="button"
                onClick={() => void handleCopy()}
                aria-label="Copiar nome"
                title="Copiar nome"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          id="edit-entry-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          {/* Status 2x2 Chips */}
          <div>
            <span className="text-xs font-medium text-slate-300">Status</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {STATUS_OPTIONS.map((opt) => {
                const selected = status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatus(opt.value)}
                    className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                      selected
                        ? ''
                        : 'border-white/10 bg-[var(--bg-app)] text-slate-300 hover:border-white/20'
                    }`}
                    style={
                      selected
                        ? {
                            borderColor: 'color-mix(in srgb, var(--accent) 60%, transparent)',
                            backgroundColor: 'color-mix(in srgb, var(--accent) 16%, transparent)',
                            color: 'var(--accent)',
                          }
                        : undefined
                    }
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tactile Progress Stepper + Latest Released Picker */}
          <div className="rounded-2xl border border-white/10 bg-[var(--bg-app)]/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">{unitLabel}</span>
              {latestReleased !== null ? (
                <button
                  type="button"
                  onClick={() => applyProgress(latestReleased)}
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition hover:brightness-110 active:scale-95"
                  style={{
                    borderColor: 'color-mix(in srgb, var(--accent) 50%, transparent)',
                    backgroundColor: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                    color: 'var(--accent)',
                  }}
                >
                  <Zap className="h-3 w-3" />
                  <span>
                    Último ({unitShort} {latestReleased})
                  </span>
                </button>
              ) : loadingLatest ? (
                <span className="text-[11px] text-slate-400">Buscando último...</span>
              ) : totalUnits ? (
                <span className="text-[11px] text-slate-400">Total: {totalUnits}</span>
              ) : null}
            </div>

            <div className="mt-2.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => adjustProgress(-5)}
                disabled={progress <= 0}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-xs font-bold text-slate-300 transition hover:border-white/25 hover:text-white active:scale-95 disabled:opacity-35"
              >
                -5
              </button>
              <button
                type="button"
                onClick={() => adjustProgress(-1)}
                disabled={progress <= 0}
                aria-label="Diminuir 1"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-200 transition hover:border-white/25 hover:text-white active:scale-95 disabled:opacity-35"
              >
                <Minus className="h-4 w-4" />
              </button>

              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={totalUnits ?? undefined}
                value={progress}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  applyProgress(Number.isNaN(val) ? 0 : val);
                }}
                className="h-11 w-full flex-1 rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 text-center text-base font-bold text-white outline-none focus:border-white/30"
              />

              <button
                type="button"
                onClick={() => adjustProgress(1)}
                disabled={totalUnits !== null && progress >= totalUnits}
                aria-label="Aumentar 1"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-bold transition hover:brightness-110 active:scale-95 disabled:opacity-35"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => adjustProgress(5)}
                disabled={totalUnits !== null && progress >= totalUnits}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-xs font-bold text-slate-300 transition hover:border-white/25 hover:text-white active:scale-95 disabled:opacity-35"
              >
                +5
              </button>
            </div>

            {sliderMax !== null && sliderMax > 0 && (
              <div className="mt-3">
                <input
                  type="range"
                  min={0}
                  max={sliderMax}
                  value={Math.min(progress, sliderMax)}
                  onChange={(e) => applyProgress(Number.parseInt(e.target.value, 10))}
                  aria-label={`Escolher ${unitLabel.toLowerCase()} até ${sliderMax}`}
                  className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/10"
                  style={{ accentColor: 'var(--accent)' }}
                />
                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                  <span>0</span>
                  <span>
                    {latestReleased !== null
                      ? `Lançados: ${latestReleased}`
                      : `Total: ${sliderMax}`}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Favorite + Manual Blur Toggles (visible above the fold) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setIsFavorite((v) => !v)}
              aria-pressed={isFavorite}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                isFavorite
                  ? 'border-amber-400/40 bg-amber-400/15 text-amber-400'
                  : 'border-white/10 bg-[var(--bg-app)] text-slate-300 hover:border-white/20'
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
              <span>{isFavorite ? 'Favorito' : 'Favoritar'}</span>
            </button>

            <button
              type="button"
              onClick={() => setBlurCover((v) => !v)}
              aria-pressed={blurCover}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition ${
                blurCover
                  ? ''
                  : 'border-white/10 bg-[var(--bg-app)] text-slate-300 hover:border-white/20'
              }`}
              style={
                blurCover
                  ? {
                      borderColor: 'color-mix(in srgb, var(--accent) 60%, transparent)',
                      backgroundColor: 'color-mix(in srgb, var(--accent) 16%, transparent)',
                      color: 'var(--accent)',
                    }
                  : undefined
              }
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>{blurCover ? 'Capa borrada' : 'Borrar capa'}</span>
            </button>
          </div>

          {/* Collapsible Optional Fields: Rating, Note, External Link */}
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[var(--bg-app)]/50">
            <button
              type="button"
              onClick={() => setShowExtra((v) => !v)}
              aria-expanded={showExtra}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-300 transition hover:text-white"
            >
              <span className="truncate">
                Nota, anotação e link externo
                {!showExtra && extraSummary && (
                  <span className="ml-2 font-normal text-slate-400">({extraSummary})</span>
                )}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                  showExtra ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showExtra && (
              <div className="space-y-4 border-t border-white/10 p-3.5">
                {/* Personal Rating 1..10 */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-300">Sua nota (opcional)</span>
                    {rating !== null && (
                      <button
                        type="button"
                        onClick={() => setRating(null)}
                        className="text-[11px] text-slate-400 hover:text-white"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                      const selected = rating === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setRating(selected ? null : num)}
                          className={`h-8 rounded-lg border text-xs font-bold transition ${
                            selected
                              ? ''
                              : 'border-white/10 bg-[var(--bg-app)] text-slate-400 hover:text-white'
                          }`}
                          style={
                            selected
                              ? {
                                  borderColor: 'var(--accent)',
                                  backgroundColor: 'var(--accent)',
                                  color: 'var(--accent-contrast)',
                                }
                              : undefined
                          }
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Short Personal Note */}
                <label className="block">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-300">Anotação pessoal</span>
                    <span className="text-[10px] text-slate-500">{notes.length}/500</span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={500}
                    placeholder="Ex.: Parei no arco de Shibuya, melhor abertura..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="mt-1.5 w-full resize-none rounded-xl border border-white/10 bg-[var(--bg-app)] p-3 text-xs text-white placeholder-slate-500 outline-none focus:border-white/30"
                  />
                </label>

                {/* External Link */}
                <label className="block">
                  <span className="text-xs font-medium text-slate-300">
                    Link direto externo (opcional)
                  </span>
                  <input
                    type="url"
                    placeholder="https://crunchyroll.com/..."
                    value={customUrl}
                    onChange={(e) => {
                      setCustomUrl(e.target.value);
                      if (urlError) setUrlError(null);
                    }}
                    className="mt-1.5 h-11 w-full rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 text-sm text-white placeholder-slate-500 outline-none focus:border-white/30"
                  />
                  {urlError && <p className="mt-1 text-xs text-rose-400">{urlError}</p>}
                </label>
              </div>
            )}
          </div>
        </form>

        {/* Sticky Footer ALWAYS visible */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[var(--bg-app)]/70 px-5 py-3">
          <button
            type="button"
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                return;
              }
              void handleDelete();
            }}
            disabled={saving}
            aria-label={confirmDelete ? 'Confirmar remoção da estante' : 'Remover da estante'}
            title={confirmDelete ? 'Toque novamente para remover' : 'Remover da estante'}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition disabled:opacity-50 ${
              confirmDelete
                ? 'border-rose-500/60 bg-rose-500/25 px-3 text-rose-200'
                : 'w-10 border-rose-500/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
            }`}
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            {confirmDelete && <span>Confirmar?</span>}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="edit-entry-form"
              disabled={saving}
              className="rounded-xl px-5 py-2 text-xs font-semibold shadow-md transition hover:brightness-110 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
