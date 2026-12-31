import { useState, type FormEvent } from 'react';
import { Check, Copy, EyeOff, Minus, Plus, Star, Trash2, X } from 'lucide-react';
import { sanitizeCustomUrl } from '../../domain/urlSanitizer';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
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
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const totalUnits = getMediaTotalUnits(media);
  const unitLabel = entry.type === 'ANIME' ? 'Episódio atual' : 'Capítulo atual';
  const displayTitle = resolveMediaTitle(media, titleLanguage, `Obra #${entry.anilistId}`);

  const clampProgress = (val: number) => {
    const safe = Math.max(0, Math.floor(val));
    return totalUnits ? Math.min(safe, totalUnits) : safe;
  };

  const adjustProgress = (delta: number) => {
    setProgress((prev) => {
      const next = clampProgress(prev + delta);
      if (totalUnits && next >= totalUnits) {
        setStatus('COMPLETED');
      } else if (status === 'PLANNING' && next > 0) {
        setStatus('WATCHING');
      }
      return next;
    });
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
        {/* Optional AniList Banner Header */}
        {media?.bannerImage && (
          <div className="relative h-20 w-full shrink-0 overflow-hidden bg-black/50">
            <img
              src={media.bannerImage}
              alt=""
              className="h-full w-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-card)] via-[var(--bg-card)]/35 to-transparent" />
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <span
                className="text-[11px] font-semibold uppercase tracking-wider"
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
              className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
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
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition active:scale-[0.98] ${
                        selected
                          ? ''
                          : 'border-white/10 bg-[var(--bg-app)] text-slate-300 hover:border-white/20 hover:text-white'
                      }`}
                      style={
                        selected
                          ? {
                              borderColor: 'color-mix(in srgb, var(--accent) 60%, transparent)',
                              backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)',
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

            {/* Tactile Progress Stepper */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">{unitLabel}</span>
                {totalUnits && (
                  <span className="text-[11px] text-slate-400">Total: {totalUnits}</span>
                )}
              </div>

              <div className="mt-1.5 flex items-center gap-1.5">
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
                    setProgress(Number.isNaN(val) ? 0 : clampProgress(val));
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
            </div>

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

            {/* Favorite + Manual Blur Toggles */}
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

            {/* Footer */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                Remover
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
                  disabled={saving}
                  className="rounded-xl px-4 py-2 text-xs font-semibold shadow-md transition hover:brightness-110 disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
