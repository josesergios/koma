import { useState, type FormEvent } from 'react';
import { Check, Copy, Trash2, X } from 'lucide-react';
import { sanitizeCustomUrl } from '../../domain/urlSanitizer';
import type { EntryStatus, LibraryEntry } from '../../types/library';
import { getMediaTotalUnits, type MediaMetadata } from '../../types/media';

interface EditEntryModalProps {
  entry: LibraryEntry;
  media: MediaMetadata | null;
  onClose: () => void;
  onCopyTitle?: (title: string) => void;
  onSave: (updates: {
    status: EntryStatus;
    progress: number;
    isFavorite: boolean;
    customUrl: string | null;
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
  onClose,
  onCopyTitle,
  onSave,
  onDelete,
}: EditEntryModalProps) {
  const [status, setStatus] = useState<EntryStatus>(entry.status);
  const [progress, setProgress] = useState<string>(String(entry.progress));
  const [isFavorite, setIsFavorite] = useState<boolean>(entry.isFavorite);
  const [customUrl, setCustomUrl] = useState<string>(entry.customUrl ?? '');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const totalUnits = getMediaTotalUnits(media);
  const unitLabel = entry.type === 'ANIME' ? 'Episódios' : 'Capítulos';
  const displayTitle = media?.title ?? `Obra #${entry.anilistId}`;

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
      const parsedProgress = Math.max(0, Number.parseInt(progress, 10) || 0);
      await onSave({
        status,
        progress: totalUnits ? Math.min(parsedProgress, totalUnits) : parsedProgress,
        isFavorite,
        customUrl: sanitized.url,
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-entry-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[var(--bg-card)] shadow-2xl">
        {/* Optional AniList Banner Header */}
        {media?.bannerImage && (
          <div className="relative h-24 w-full overflow-hidden bg-black/50">
            <img
              src={media.bannerImage}
              alt=""
              className="h-full w-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-card)] via-[var(--bg-card)]/30 to-transparent" />
          </div>
        )}

        <div className="p-5">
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
            {/* Properly aligned grid with full width for "Acompanhando" */}
            <div className="grid grid-cols-[1.4fr_1fr] items-end gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-300">Status</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as EntryStatus)}
                  className="h-11 w-full rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 text-sm text-white outline-none focus:border-white/30"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="truncate text-xs font-medium text-slate-300">{unitLabel}</span>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    min={0}
                    max={totalUnits ?? undefined}
                    value={progress}
                    onChange={(e) => setProgress(e.target.value)}
                    className={`h-11 w-full rounded-xl border border-white/10 bg-[var(--bg-app)] px-3 text-sm text-white outline-none focus:border-white/30 ${
                      totalUnits ? 'pr-12' : ''
                    }`}
                  />
                  {totalUnits && (
                    <span className="pointer-events-none absolute right-3 text-xs text-slate-500">
                      / {totalUnits}
                    </span>
                  )}
                </div>
              </label>
            </div>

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

            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isFavorite}
                onChange={(e) => setIsFavorite(e.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-[var(--bg-app)]"
                style={{ accentColor: 'var(--accent)' }}
              />
              <span className="text-sm text-slate-200">Marcar como favorito</span>
            </label>

            <div className="flex items-center justify-between pt-2">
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
