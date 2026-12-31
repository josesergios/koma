import { Check, Plus } from 'lucide-react';
import { makeEntryId } from '../../types/library';
import type { MediaMetadata, MediaRelationItem } from '../../types/media';

interface MediaRelationCarouselProps {
  title: string;
  items: MediaRelationItem[];
  libraryEntryIds: Set<string>;
  getBadgeLabel: (item: MediaRelationItem) => string;
  onSelect?: (relation: MediaRelationItem) => void;
  onQuickAdd?: (media: Pick<MediaMetadata, 'id' | 'type' | 'title'>) => Promise<void>;
  onQuickRemove?: (entryId: string) => Promise<void>;
}

export function MediaRelationCarousel({
  title,
  items,
  libraryEntryIds,
  getBadgeLabel,
  onSelect,
  onQuickAdd,
  onQuickRemove,
}: MediaRelationCarouselProps) {
  if (items.length === 0) return null;

  return (
    <div className="mt-5">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {title}
      </h3>
      <div className="no-scrollbar mt-2 flex gap-2.5 overflow-x-auto pb-1">
        {items.map((rel) => {
          const relEntryId = makeEntryId(rel.type, rel.id);
          const inLibrary = libraryEntryIds.has(relEntryId);
          return (
            <div
              key={`${rel.relationType}_${relEntryId}`}
              className="flex w-28 shrink-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-[var(--bg-app)]"
            >
              <button
                type="button"
                onClick={() => onSelect?.(rel)}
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
                  {getBadgeLabel(rel)}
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
  );
}
