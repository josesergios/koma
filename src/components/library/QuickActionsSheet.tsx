import { useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { resolveStremioDeepLink } from '../../services/stremio';
import type { LibraryEntry } from '../../types/library';
import {
  getMediaTotalUnits,
  resolveMediaTitle,
  type MediaMetadata,
  type TitleLanguage,
} from '../../types/media';

interface QuickActionsSheetProps {
  entry: LibraryEntry;
  media: MediaMetadata | null;
  titleLanguage: TitleLanguage;
  onClose: () => void;
  onMarkCompleted?: () => void;
  onEdit: () => void;
  onToggleFavorite: () => void;
  onStartBulkSelect: () => void;
  onRemove: () => void;
}

export function QuickActionsSheet({
  entry,
  media,
  titleLanguage,
  onClose,
  onMarkCompleted,
  onEdit,
  onToggleFavorite,
  onStartBulkSelect,
  onRemove,
}: QuickActionsSheetProps) {
  useModalBackHandler(true, onClose);
  const [openingStremio, setOpeningStremio] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const title = resolveMediaTitle(media, titleLanguage, `Obra #${entry.anilistId}`);
  const total = getMediaTotalUnits(media);
  const unit = entry.type === 'ANIME' ? 'Ep.' : 'Cap.';
  const progressLabel =
    entry.progress === 0
      ? 'Ainda não iniciado'
      : `${unit} ${entry.progress}${total ? ` / ${total}` : ''}`;

  const handleOpenStremio = async () => {
    setOpeningStremio(true);
    try {
      const deepLink = await resolveStremioDeepLink({
        id: entry.anilistId,
        title,
        englishTitle: media?.englishTitle ?? null,
        romajiTitle: media?.romajiTitle ?? null,
      });
      onClose();
      window.location.href = deepLink;
    } finally {
      setOpeningStremio(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Ações rápidas para ${title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-white/10 bg-[var(--bg-card)] p-4 shadow-2xl">
        {/* Mini Media Header */}
        <div className="flex items-center gap-3 pb-3 border-b border-white/10">
          <div className="h-12 w-9 shrink-0 overflow-hidden rounded-lg bg-black/40">
            {media?.coverImage && (
              <img src={media.coverImage} alt={title} className="h-full w-full object-cover" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-bold text-white">{title}</p>
            <p className="text-[11px] text-slate-400">{progressLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Actions */}
        <div className="mt-2 flex flex-col gap-1">
          {entry.status !== 'COMPLETED' && onMarkCompleted && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onMarkCompleted();
              }}
              className="flex w-full items-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-left text-xs font-semibold text-emerald-400 transition hover:bg-emerald-500/20 active:scale-[0.99]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Marcar como concluído</span>
            </button>
          )}

          {entry.type === 'ANIME' && (
            <button
              type="button"
              disabled={openingStremio}
              onClick={() => void handleOpenStremio()}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-xs font-semibold text-[#C4B5FD] transition hover:bg-[#7B5BF5]/15 active:scale-[0.99] disabled:opacity-60"
            >
              <ExternalLink className="h-4 w-4 shrink-0 text-[#A78BFA]" />
              <span>{openingStremio ? 'Abrindo Stremio...' : 'Abrir no Stremio'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit();
            }}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-xs font-semibold text-slate-200 transition hover:bg-white/5 active:scale-[0.99]"
          >
            <SlidersHorizontal className="h-4 w-4 text-slate-400" />
            <span>Editar progresso e status</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onToggleFavorite();
            }}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-xs font-semibold text-slate-200 transition hover:bg-white/5 active:scale-[0.99]"
          >
            <Star
              className={`h-4 w-4 ${
                entry.isFavorite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
              }`}
            />
            <span>{entry.isFavorite ? 'Remover dos favoritos' : 'Favoritar'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onStartBulkSelect();
            }}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-xs font-semibold text-slate-200 transition hover:bg-white/5 active:scale-[0.99]"
          >
            <CheckSquare className="h-4 w-4 text-slate-400" />
            <span>Selecionar vários</span>
          </button>

          <div className="my-1 border-t border-white/10" />

          <button
            type="button"
            onClick={() => {
              if (!confirmRemove) {
                setConfirmRemove(true);
                return;
              }
              onClose();
              onRemove();
            }}
            className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-xs font-semibold transition active:scale-[0.99] ${
              confirmRemove
                ? 'border border-rose-500/50 bg-rose-500/20 text-rose-200'
                : 'text-rose-400 hover:bg-rose-500/10'
            }`}
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            <span>
              {confirmRemove ? 'Toque novamente para confirmar' : 'Remover da estante'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
