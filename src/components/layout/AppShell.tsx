import type { ReactNode } from 'react';
import { BookMarked, Compass, LogIn, LogOut, Radio } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ThemeId } from '../../domain/theme';
import type { ToastItem } from '../../hooks/useToast';
import { ThemeSwitcher } from './ThemeSwitcher';

export type ActiveTab = 'library' | 'radar' | 'discover';

interface AppShellProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  user: User | null;
  authLoading: boolean;
  firebaseConfigured: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  themeId: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
  dynamicColors: boolean;
  onToggleDynamicColors: () => void;
  radarBadgeCount: number;
  toasts: ToastItem[];
  onDismissToast: (id: number) => void;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onTabChange,
  user,
  authLoading,
  firebaseConfigured,
  onSignIn,
  onSignOut,
  themeId,
  onSelectTheme,
  dynamicColors,
  onToggleDynamicColors,
  radarBadgeCount,
  toasts,
  onDismissToast,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-dvh bg-[var(--bg-app)] text-slate-100 flex flex-col transition-colors duration-200">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-[var(--bg-app)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl font-display text-base font-extrabold shadow-lg"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              K
            </div>
            <div>
              <h1 className="font-display text-lg font-extrabold tracking-tight text-white leading-none">
                Koma<span style={{ color: 'var(--accent)' }}>.</span>
              </h1>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {user ? 'Sincronizado na nuvem' : 'Modo local'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeSwitcher
              themeId={themeId}
              onSelectTheme={onSelectTheme}
              dynamicColors={dynamicColors}
              onToggleDynamicColors={onToggleDynamicColors}
            />

            {authLoading ? (
              <div className="h-9 w-24 animate-pulse rounded-xl bg-[var(--bg-card)]" />
            ) : user ? (
              <div className="flex items-center gap-2">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'Usuário'}
                    className="h-8 w-8 rounded-full border border-white/15 object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--accent) 20%, transparent)',
                      color: 'var(--accent)',
                    }}
                  >
                    {(user.displayName ?? user.email ?? 'U')[0].toUpperCase()}
                  </div>
                )}
                <button
                  type="button"
                  onClick={onSignOut}
                  title="Sair"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/20 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sair</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-md transition hover:brightness-110 active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{firebaseConfigured ? 'Entrar' : 'Configurar'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-4 pb-28">{children}</main>

      {/* Toast Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 mx-auto flex max-w-md flex-col gap-2 px-4"
      >
        {toasts.map((toast) => (
          <button
            key={toast.id}
            type="button"
            onClick={() => onDismissToast(toast.id)}
            className={`pointer-events-auto rounded-2xl border px-4 py-2.5 text-left text-xs font-medium shadow-xl backdrop-blur-md transition ${
              toast.tone === 'error'
                ? 'border-rose-500/30 bg-rose-950/90 text-rose-100'
                : toast.tone === 'success'
                  ? 'border-emerald-500/30 bg-emerald-950/90 text-emerald-100'
                  : 'border-white/10 bg-[var(--bg-card)]/95 text-slate-100'
            }`}
          >
            {toast.message}
          </button>
        ))}
      </div>

      {/* Fixed Bottom Navigation */}
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[var(--bg-app)]/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-3 px-2 py-2">
          <NavButton
            active={activeTab === 'library'}
            onClick={() => onTabChange('library')}
            icon={<BookMarked className="h-5 w-5" />}
            label="Estante"
          />
          <NavButton
            active={activeTab === 'radar'}
            onClick={() => onTabChange('radar')}
            icon={<Radio className="h-5 w-5" />}
            label="Radar"
            badge={radarBadgeCount > 0 ? radarBadgeCount : undefined}
          />
          <NavButton
            active={activeTab === 'discover'}
            onClick={() => onTabChange('discover')}
            icon={<Compass className="h-5 w-5" />}
            label="Descobrir"
          />
        </div>
      </nav>
    </div>
  );
}

interface NavButtonProps {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
  badge?: number;
}

function NavButton({ active, onClick, icon, label, badge }: NavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-xs font-medium transition ${
        active ? '' : 'text-slate-400 hover:text-slate-200'
      }`}
      style={active ? { color: 'var(--accent)' } : undefined}
    >
      <span className="relative">
        {icon}
        {badge !== undefined && (
          <span
            className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </span>
      <span>{label}</span>
    </button>
  );
}
