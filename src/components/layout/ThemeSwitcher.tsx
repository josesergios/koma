import { useEffect, useRef, useState } from 'react';
import { Check, Palette, Sparkles } from 'lucide-react';
import { THEMES, type ThemeId } from '../../domain/theme';

interface ThemeSwitcherProps {
  themeId: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
  dynamicColors: boolean;
  onToggleDynamicColors: () => void;
}

export function ThemeSwitcher({
  themeId,
  onSelectTheme,
  dynamicColors,
  onToggleDynamicColors,
}: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Personalizar tema"
        aria-expanded={open}
        title="Mudar tema"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-card)] text-slate-300 transition hover:border-white/25 hover:text-white active:scale-95"
      >
        <Palette className="h-4 w-4" style={{ color: 'var(--accent)' }} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 rounded-2xl border border-white/10 bg-[var(--bg-card)] p-3 shadow-2xl shadow-black/60 backdrop-blur-xl z-50"
        >
          <p className="px-1.5 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Tema visual
          </p>

          <div className="space-y-1">
            {THEMES.map((t) => {
              const selected = t.id === themeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => onSelectTheme(t.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
                    selected
                      ? 'bg-white/10 text-white'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/20"
                    style={{ backgroundColor: t.bgApp }}
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: t.swatch }}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold leading-tight">{t.name}</p>
                    <p className="text-[10px] text-slate-400">{t.description}</p>
                  </div>
                  {selected && <Check className="h-4 w-4 shrink-0" style={{ color: t.swatch }} />}
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 border-t border-white/10 pt-2.5">
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={dynamicColors}
              onClick={onToggleDynamicColors}
              className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/5"
            >
              <span className="flex items-center gap-2 text-xs font-medium text-slate-200">
                <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Cor dinâmica por capa
              </span>
              <span
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                  dynamicColors ? '' : 'bg-slate-700'
                }`}
                style={dynamicColors ? { backgroundColor: 'var(--accent)' } : undefined}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                    dynamicColors ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
