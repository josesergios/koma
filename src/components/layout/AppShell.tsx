import type { ReactNode } from 'react';
import {
  BookMarked,
  CalendarClock,
  Compass,
  Download,
  LogIn,
  LogOut,
  Newspaper,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ToastItem } from '../../hooks/useToast';

export type ActiveTab = 'library' | 'radar' | 'discover' | 'news';

interface AppShellProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  user: User | null;
  authLoading: boolean;
  firebaseConfigured: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenSettings: () => void;
  refreshingMetadata?: boolean;
  onRefreshMetadata?: () => void;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  radarBadgeCount: number;
  libraryBadgeCount?: number;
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
  onOpenSettings,
  refreshingMetadata = false,
  onRefreshMetadata,
  canInstallPwa,
  onInstallPwa,
  radarBadgeCount,
  libraryBadgeCount = 0,
  toasts,
  onDismissToast,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-dvh bg-[var(--bg-app)] text-[var(--text-primary)] flex flex-col transition-colors duration-200">
      {/* Minimalist Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-[var(--bg-app)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
          <button
            type="button"
            onClick={() => onTabChange('library')}
            aria-label="Voltar para o início da Estante"
            className="flex items-center gap-2.5 text-left transition active:scale-95 shrink-0"
          >
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl border bg-[var(--bg-card)] shadow-md"
              style={{
                borderColor: 'color-mix(in srgb, var(--accent) 45%, transparent)',
              }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 36 36"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="3"
                  y="3"
                  width="30"
                  height="30"
                  rx="8"
                  stroke="var(--accent)"
                  strokeWidth="2"
                  strokeOpacity="0.45"
                />
                <path
                  d="M11 10V26M11 18.5L23.5 10M15.8 15.5L24.5 26"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-white"
                />
                <circle cx="25.5" cy="10.5" r="2.5" fill="var(--accent)" />
              </svg>
            </div>
            <h1 className="font-display text-lg font-extrabold tracking-tight text-white leading-none">
              Koma<span style={{ color: 'var(--accent)' }}>.</span>
            </h1>
          </button>

          {/* Desktop Horizontal Navigation */}
          <nav
            aria-label="Navegação principal (desktop)"
            className="hidden md:flex items-center gap-1 rounded-2xl border border-white/10 bg-[var(--bg-card)]/75 p-1"
          >
            <DesktopNavButton
              active={activeTab === 'library'}
              onClick={() => onTabChange('library')}
              icon={<BookMarked className="h-4 w-4" />}
              label="Estante"
              badge={libraryBadgeCount > 0 ? libraryBadgeCount : undefined}
            />
            <DesktopNavButton
              active={activeTab === 'radar'}
              onClick={() => onTabChange('radar')}
              icon={<CalendarClock className="h-4 w-4" />}
              label="Agenda"
              badge={radarBadgeCount > 0 ? radarBadgeCount : undefined}
            />
            <DesktopNavButton
              active={activeTab === 'discover'}
              onClick={() => onTabChange('discover')}
              icon={<Compass className="h-4 w-4" />}
              label="Descobrir"
            />
            <DesktopNavButton
              active={activeTab === 'news'}
              onClick={() => onTabChange('news')}
              icon={<Newspaper className="h-4 w-4" />}
              label="Notícias"
            />
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {canInstallPwa && onInstallPwa && (
              <button
                type="button"
                onClick={onInstallPwa}
                aria-label="Instalar aplicativo Koma"
                title="Instalar app no celular"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-[var(--bg-card)] px-2.5 text-xs font-semibold text-white transition hover:border-white/30 active:scale-95"
              >
                <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <span>Instalar</span>
              </button>
            )}

            {onRefreshMetadata && (
              <button
                type="button"
                onClick={onRefreshMetadata}
                disabled={refreshingMetadata}
                aria-label="Atualizar episódios e capas"
                title="Atualizar episódios e capas"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-card)] text-slate-300 transition hover:border-white/25 hover:text-white active:scale-95 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshingMetadata ? 'animate-spin' : ''}`}
                  style={{ color: 'var(--accent)' }}
                />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Personalização, estatísticas e backup"
              title="Personalizar, estatísticas e backup"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-card)] text-slate-300 transition hover:border-white/25 hover:text-white active:scale-95"
            >
              <Sliders className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            </button>

            {authLoading ? (
              <div className="h-9 w-20 animate-pulse rounded-xl bg-[var(--bg-card)]" />
            ) : user ? (
              <div className="flex items-center gap-2">
                <div className="relative" title="Sincronizado na nuvem">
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
                  <span
                    aria-label="Sincronizado na nuvem"
                    className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-app)] bg-emerald-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  title="Sair"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/20 hover:text-white"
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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-28 md:px-6 md:pt-6 md:pb-14">
        {children}
      </main>

      {/* Toast Stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 mx-auto flex max-w-md flex-col gap-2 px-4 md:inset-x-auto md:right-6 md:bottom-6 md:mx-0 md:px-0 md:w-96"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md transition ${
              toast.tone === 'error'
                ? 'border-rose-500/30 bg-rose-950/90 text-rose-100 on-cover'
                : toast.tone === 'success'
                  ? 'border-emerald-500/30 bg-emerald-950/90 text-emerald-100 on-cover'
                  : 'border-white/10 bg-[var(--bg-card)]/95 text-slate-100'
            }`}
          >
            <button
              type="button"
              onClick={() => onDismissToast(toast.id)}
              className="flex-1 text-left"
            >
              {toast.message}
            </button>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  onDismissToast(toast.id);
                }}
                className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-white/25"
              >
                {toast.action.label}
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Fixed Bottom Navigation (Mobile only) */}
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[var(--bg-app)]/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-4 px-2 py-2">
          <NavButton
            active={activeTab === 'library'}
            onClick={() => onTabChange('library')}
            icon={<BookMarked className="h-5 w-5" />}
            label="Estante"
            badge={libraryBadgeCount > 0 ? libraryBadgeCount : undefined}
          />
          <NavButton
            active={activeTab === 'radar'}
            onClick={() => onTabChange('radar')}
            icon={<CalendarClock className="h-5 w-5" />}
            label="Agenda"
            badge={radarBadgeCount > 0 ? radarBadgeCount : undefined}
          />
          <NavButton
            active={activeTab === 'discover'}
            onClick={() => onTabChange('discover')}
            icon={<Compass className="h-5 w-5" />}
            label="Descobrir"
          />
          <NavButton
            active={activeTab === 'news'}
            onClick={() => onTabChange('news')}
            icon={<Newspaper className="h-5 w-5" />}
            label="Notícias"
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

function DesktopNavButton({ active, onClick, icon, label, badge }: NavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
        active
          ? 'shadow-sm'
          : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
      }`}
      style={
        active
          ? {
              backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)',
              color: 'var(--accent)',
            }
          : undefined
      }
    >
      {icon}
      <span>{label}</span>
      {badge !== undefined && (
        <span
          className="inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  );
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
