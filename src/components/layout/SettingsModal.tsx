import { useRef, useState, type ChangeEvent } from 'react';
import {
  BarChart3,
  Check,
  Download,
  EyeOff,
  LayoutGrid,
  List,
  Palette,
  RefreshCw,
  Smartphone,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { parseBackupJson, serializeBackup } from '../../domain/backup';
import { computeLibraryStats } from '../../domain/stats';
import {
  THEMES,
  type LibraryLayout,
  type LibrarySort,
  type ThemeId,
} from '../../domain/theme';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import type { EnrichedLibraryEntry, LibraryEntry } from '../../types/library';
import type { TitleLanguage } from '../../types/media';
import type { UpsertEntryInput } from '../../services/firestore';

interface SettingsModalProps {
  onClose: () => void;
  themeId: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
  dynamicColors: boolean;
  onToggleDynamicColors: () => void;
  blurAdultCovers: boolean;
  onToggleBlurAdultCovers: () => void;
  showRecommendations: boolean;
  onToggleShowRecommendations: () => void;
  libraryLayout: LibraryLayout;
  onSelectLayout: (layout: LibraryLayout) => void;
  titleLanguage: TitleLanguage;
  onSelectTitleLanguage: (lang: TitleLanguage) => void;
  sortBy: LibrarySort;
  onSelectSortBy: (sort: LibrarySort) => void;
  entries: LibraryEntry[];
  enrichedEntries: EnrichedLibraryEntry[];
  metadataLoading: boolean;
  onRefreshMetadata: () => void;
  onImportEntries: (items: UpsertEntryInput[]) => Promise<void>;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
  pwaInstalled?: boolean;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
}

type ModalSection = 'appearance' | 'stats';

export function SettingsModal({
  onClose,
  themeId,
  onSelectTheme,
  dynamicColors,
  onToggleDynamicColors,
  blurAdultCovers,
  onToggleBlurAdultCovers,
  showRecommendations,
  onToggleShowRecommendations,
  libraryLayout,
  onSelectLayout,
  titleLanguage,
  onSelectTitleLanguage,
  sortBy,
  onSelectSortBy,
  entries,
  enrichedEntries,
  metadataLoading,
  onRefreshMetadata,
  onImportEntries,
  onNotify,
  pwaInstalled,
  canInstallPwa,
  onInstallPwa,
}: SettingsModalProps) {
  useModalBackHandler(true, onClose);
  const [section, setSection] = useState<ModalSection>('appearance');
  const [importing, setImporting] = useState(false);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stats = computeLibraryStats(enrichedEntries);

  const handleExport = () => {
    const json = serializeBackup(entries);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `koma-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(`Backup exportado (${entries.length} obras).`, 'success');
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImporting(true);
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed.valid) {
        onNotify(parsed.error ?? 'Backup inválido.', 'error');
        return;
      }
      await onImportEntries(parsed.entries);
      onNotify(`${parsed.entries.length} obra(s) importada(s) com sucesso!`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao importar backup.', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Personalização e Estatísticas"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/10 bg-[var(--bg-card)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="inline-flex rounded-xl border border-white/10 bg-[var(--bg-app)] p-1">
            <button
              type="button"
              onClick={() => setSection('appearance')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                section === 'appearance' ? '' : 'text-slate-400 hover:text-slate-200'
              }`}
              style={
                section === 'appearance'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : undefined
              }
            >
              <Palette className="h-3.5 w-3.5" />
              Aparência
            </button>
            <button
              type="button"
              onClick={() => setSection('stats')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                section === 'stats' ? '' : 'text-slate-400 hover:text-slate-200'
              }`}
              style={
                section === 'stats'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                  : undefined
              }
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Perfil &amp; Backup
            </button>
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

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {section === 'appearance' ? (
            <>
              {/* Themes */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Tema de cores
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {THEMES.map((t) => {
                    const selected = t.id === themeId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTheme(t.id)}
                        className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                          selected
                            ? 'border-white/30 bg-white/10'
                            : 'border-white/10 bg-[var(--bg-app)] hover:border-white/20'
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
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
                          {t.name}
                        </span>
                        {selected && (
                          <Check className="h-3.5 w-3.5 shrink-0" style={{ color: t.swatch }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Cover Color + Privacy Toggles */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onToggleDynamicColors}
                  className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-[var(--bg-app)] px-3.5 py-3 text-left"
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                    <Sparkles className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    Cor dinâmica por capa nos cards
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                      dynamicColors ? '' : 'bg-slate-600'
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

                <button
                  type="button"
                  onClick={onToggleBlurAdultCovers}
                  className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-[var(--bg-app)] px-3.5 py-3 text-left"
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                    <EyeOff className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    Blur em capas +18 / Ecchi
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                      blurAdultCovers ? '' : 'bg-slate-600'
                    }`}
                    style={blurAdultCovers ? { backgroundColor: 'var(--accent)' } : undefined}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                        blurAdultCovers ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </div>
              <div>
                <button
                  type="button"
                  onClick={onToggleShowRecommendations}
                  className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-[var(--bg-app)] px-3.5 py-3 text-left"
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                    <Sparkles className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    Recomendações nos detalhes
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                      showRecommendations ? '' : 'bg-slate-600'
                    }`}
                    style={showRecommendations ? { backgroundColor: 'var(--accent)' } : undefined}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                        showRecommendations ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {/* Library Layout */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Layout da Estante
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'grid2', label: 'Grade 2x', icon: LayoutGrid },
                      { id: 'grid3', label: 'Compacto', icon: LayoutGrid },
                      { id: 'list', label: 'Lista', icon: List },
                    ] as const
                  ).map((opt) => {
                    const active = libraryLayout === opt.id;
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSelectLayout(opt.id)}
                        className={`flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs font-semibold transition ${
                          active
                            ? ''
                            : 'border-white/10 bg-[var(--bg-app)] text-slate-300 hover:border-white/20'
                        }`}
                        style={
                          active
                            ? {
                                borderColor: 'color-mix(in srgb, var(--accent) 60%, transparent)',
                                backgroundColor: 'color-mix(in srgb, var(--accent) 16%, transparent)',
                                color: 'var(--accent)',
                              }
                            : undefined
                        }
                      >
                        <Icon className="h-4 w-4" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title Language */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Idioma dos títulos
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'romaji', label: 'Romaji' },
                      { id: 'english', label: 'Inglês' },
                      { id: 'native', label: 'Japonês' },
                    ] as const
                  ).map((opt) => {
                    const active = titleLanguage === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSelectTitleLanguage(opt.id)}
                        className={`rounded-xl border py-2 text-xs font-semibold transition ${
                          active
                            ? ''
                            : 'border-white/10 bg-[var(--bg-app)] text-slate-300 hover:border-white/20'
                        }`}
                        style={
                          active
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

              {/* Sort Order */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Ordenação da Estante
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'recent', label: 'Recentes' },
                      { id: 'title', label: 'Alfabética (A–Z)' },
                      { id: 'progress', label: 'Maior progresso' },
                      { id: 'score', label: 'Melhor nota' },
                    ] as const
                  ).map((opt) => {
                    const active = sortBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSelectSortBy(opt.id)}
                        className={`rounded-xl border py-2 text-xs font-semibold transition ${
                          active
                            ? ''
                            : 'border-white/10 bg-[var(--bg-app)] text-slate-300 hover:border-white/20'
                        }`}
                        style={
                          active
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

              {/* Install PWA App */}
              {!pwaInstalled && (
                <div className="rounded-2xl border border-white/10 bg-[var(--bg-app)] p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Smartphone className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                      <div>
                        <p className="text-xs font-semibold text-white">Instalar app no celular</p>
                        <p className="text-[11px] text-slate-400">
                          Abrir em tela cheia como aplicativo nativo
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (canInstallPwa && onInstallPwa) {
                          onInstallPwa();
                        } else {
                          setShowInstallHelp((v) => !v);
                        }
                      }}
                      className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition hover:brightness-110 active:scale-95"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      {canInstallPwa ? 'Instalar' : showInstallHelp ? 'Ocultar' : 'Como instalar'}
                    </button>
                  </div>
                  {showInstallHelp && !canInstallPwa && (
                    <p className="mt-2.5 border-t border-white/10 pt-2.5 text-[11px] leading-relaxed text-slate-300">
                      <strong>Android (Chrome):</strong> toque no menu <strong>⋮</strong> no canto
                      superior direito e escolha <strong>Instalar app</strong> ou{' '}
                      <strong>Adicionar à tela inicial</strong> (não funciona em aba anônima).
                      <br />
                      <strong>iPhone (Safari):</strong> toque em <strong>Compartilhar</strong> e
                      depois em <strong>Adicionar à Tela de Início</strong>.
                    </p>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Personal Stats */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Resumo da sua estante
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  <StatBox label="Obras na estante" value={String(stats.totalEntries)} sub={`${stats.animeCount} animes • ${stats.mangaCount} mangás`} />
                  <StatBox label="Episódios vistos" value={String(stats.totalEpisodes)} sub={`~${stats.estimatedHoursWatched}h assistidas`} />
                  <StatBox label="Capítulos lidos" value={String(stats.totalChapters)} sub={`${stats.completedCount} concluídos`} />
                  <StatBox label="Sua nota média" value={stats.averageRating ? `${stats.averageRating}/10` : '—'} sub="baseado nas suas notas" />
                </div>
              </div>

              {stats.topGenres.length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Gêneros favoritos
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {stats.topGenres.map((g) => (
                      <span
                        key={g.genre}
                        className="rounded-full border border-white/10 bg-[var(--bg-app)] px-3 py-1 text-xs font-medium text-slate-200"
                      >
                        {g.genre} <span className="text-slate-400">({g.count})</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Backup Export / Import */}
              <div className="border-t border-white/10 pt-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Backup JSON
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Exporte sua estante para guardar uma cópia local ou importe um backup anterior.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleExport}
                    disabled={entries.length === 0}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[var(--bg-app)] py-2.5 text-xs font-semibold text-slate-200 transition hover:border-white/25 disabled:opacity-40"
                  >
                    <Download className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    Exportar JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={importing}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold shadow-sm transition hover:brightness-110 disabled:opacity-50"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    <Upload className="h-4 w-4" />
                    {importing ? 'Importando...' : 'Importar JSON'}
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleImportFile(e)}
                  className="hidden"
                />

                {entries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onRefreshMetadata();
                      onNotify('Atualizando capas e episódios do AniList...', 'info');
                    }}
                    disabled={metadataLoading}
                    className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[var(--bg-app)] py-2.5 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:text-white disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${metadataLoading ? 'animate-spin' : ''}`} />
                    <span>
                      {metadataLoading ? 'Sincronizando...' : 'Atualizar capas e metadados'}
                    </span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[var(--bg-app)] p-3">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className="mt-1 font-display text-xl font-extrabold text-white">{value}</p>
      <p className="mt-0.5 text-[10px] text-slate-400">{sub}</p>
    </div>
  );
}
