import { DISCOVER_GENRES } from '../../domain/genres';

interface DiscoverGenreBarProps {
  value: string;
  onChange: (genre: string) => void;
}

export function DiscoverGenreBar({ value, onChange }: DiscoverGenreBarProps) {
  return (
    <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
      {DISCOVER_GENRES.map((g) => {
        const active = value === g.value;
        return (
          <button
            key={g.value}
            type="button"
            onClick={() => onChange(g.value)}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
              active
                ? ''
                : 'border-white/10 bg-[var(--bg-card)] text-slate-400 hover:text-slate-200'
            }`}
            style={
              active
                ? {
                    borderColor: 'color-mix(in srgb, var(--accent) 55%, transparent)',
                    backgroundColor: 'color-mix(in srgb, var(--accent) 16%, transparent)',
                    color: 'var(--accent)',
                  }
                : undefined
            }
          >
            {g.label}
          </button>
        );
      })}
    </div>
  );
}
