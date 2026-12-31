import { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getCurrentAnimeSeason, type SeasonSelection } from '../../domain/season';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import type { AnimeSeason } from '../../types/media';

interface SeasonPickerModalProps {
  value: SeasonSelection;
  onSelect: (next: SeasonSelection) => void;
  onClose: () => void;
}

const SEASON_CARDS: Array<{ id: AnimeSeason; label: string; months: string }> = [
  { id: 'WINTER', label: 'Inverno', months: 'Jan – Mar' },
  { id: 'SPRING', label: 'Primavera', months: 'Abr – Jun' },
  { id: 'SUMMER', label: 'Verão', months: 'Jul – Set' },
  { id: 'FALL', label: 'Outono', months: 'Out – Dez' },
];

const MIN_YEAR = 1980;

export function SeasonPickerModal({ value, onSelect, onClose }: SeasonPickerModalProps) {
  useModalBackHandler(true, onClose);
  const current = getCurrentAnimeSeason();
  const maxYear = current.year + 2;

  const [draftYear, setDraftYear] = useState(value.year);
  const [draftSeason, setDraftSeason] = useState<AnimeSeason>(value.season);

  const quickYears = [
    current.year + 1,
    current.year,
    current.year - 1,
    current.year - 2,
    current.year - 3,
    current.year - 4,
  ];

  const handleApply = () => {
    onSelect({ season: draftSeason, year: draftYear });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="season-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-white/10 bg-[var(--bg-card)] p-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 id="season-picker-title" className="font-display text-base font-bold text-white">
            Escolher temporada
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Year Stepper */}
        <div className="mt-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Ano
          </span>
          <div className="mt-2 flex items-center justify-between rounded-2xl border border-white/10 bg-[var(--bg-app)] p-1.5">
            <button
              type="button"
              onClick={() => setDraftYear((y) => Math.max(MIN_YEAR, y - 1))}
              disabled={draftYear <= MIN_YEAR}
              aria-label="Ano anterior"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-lg font-extrabold text-white">{draftYear}</span>
            <button
              type="button"
              onClick={() => setDraftYear((y) => Math.min(maxYear, y + 1))}
              disabled={draftYear >= maxYear}
              aria-label="Próximo ano"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Quick Year Chips */}
          <div className="mt-2 grid grid-cols-6 gap-1.5">
            {quickYears.map((yr) => {
              const active = draftYear === yr;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setDraftYear(yr)}
                  className={`rounded-lg border py-1 text-[11px] font-semibold transition ${
                    active
                      ? ''
                      : 'border-white/10 bg-[var(--bg-app)] text-slate-400 hover:text-white'
                  }`}
                  style={
                    active
                      ? {
                          borderColor: 'color-mix(in srgb, var(--accent) 60%, transparent)',
                          backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)',
                          color: 'var(--accent)',
                        }
                      : undefined
                  }
                >
                  {yr}
                </button>
              );
            })}
          </div>
        </div>

        {/* Season 2x2 Grid */}
        <div className="mt-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Estação
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {SEASON_CARDS.map((s) => {
              const active = draftSeason === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setDraftSeason(s.id)}
                  className={`rounded-2xl border px-3 py-2.5 text-left transition active:scale-[0.98] ${
                    active
                      ? ''
                      : 'border-white/10 bg-[var(--bg-app)] text-slate-300 hover:border-white/20 hover:text-white'
                  }`}
                  style={
                    active
                      ? {
                          borderColor: 'color-mix(in srgb, var(--accent) 60%, transparent)',
                          backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)',
                          color: 'var(--accent)',
                        }
                      : undefined
                  }
                >
                  <p className="text-xs font-bold">{s.label}</p>
                  <p className="text-[10px] opacity-75">{s.months}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onSelect(current);
              onClose();
            }}
            className="rounded-xl px-3 py-2 text-xs font-medium text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            Temporada atual
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="rounded-xl px-5 py-2.5 text-xs font-bold shadow-md transition hover:brightness-110 active:scale-95"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            Aplicar
          </button>
        </div>
      </div>
    </div>
  );
}
