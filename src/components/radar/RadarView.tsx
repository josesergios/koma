import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, BellOff, CalendarClock, ExternalLink, Play, Plus } from 'lucide-react';
import { resolveStremioDeepLink } from '../../services/stremio';
import { buildRadarReleases, type RadarReleaseItem } from '../../domain/schedule';
import { getSafeExternalHref } from '../../domain/urlSanitizer';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import type { EnrichedLibraryEntry } from '../../types/library';

interface RadarViewProps {
  items: EnrichedLibraryEntry[];
  pushSupported: boolean;
  pushEnabled: boolean;
  pushBusy: boolean;
  pushPermission: NotificationPermission;
  isSignedIn: boolean;
  onTogglePush: () => void;
  onInspectEntryId: (entryId: string) => void;
  onIncrementEntryId: (entryId: string) => void;
}

function getCalendarDateKey(airingAtMs: number): string {
  const d = new Date(airingAtMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDayGroupMeta(
  airingAtMs: number,
  nowMs: number,
  weekdayLabel: string
): { label: string; isLongBreak: boolean } {
  const airing = new Date(airingAtMs);
  const today = new Date(nowMs);
  const tomorrow = new Date(nowMs + 86_400_000);
  const ddmm = `${String(airing.getDate()).padStart(2, '0')}/${String(airing.getMonth() + 1).padStart(2, '0')}`;
  const diffDays = Math.floor((airingAtMs - nowMs) / 86_400_000);
  const isLongBreak = diffDays >= 30;

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(airing, today)) return { label: `Hoje • ${weekdayLabel}, ${ddmm}`, isLongBreak: false };
  if (sameDay(airing, tomorrow)) return { label: `Amanhã • ${weekdayLabel}, ${ddmm}`, isLongBreak: false };
  return {
    label: isLongBreak ? `${weekdayLabel}, ${ddmm} • Pausa longa` : `${weekdayLabel}, ${ddmm}`,
    isLongBreak,
  };
}

export function RadarView({
  items,
  pushSupported,
  pushEnabled,
  pushBusy,
  pushPermission,
  isSignedIn,
  onTogglePush,
  onInspectEntryId,
  onIncrementEntryId,
}: RadarViewProps) {
  const [confirmItem, setConfirmItem] = useState<RadarReleaseItem | null>(null);
  const closeConfirm = useCallback(() => setConfirmItem(null), []);
  useModalBackHandler(confirmItem !== null, closeConfirm);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const groupedReleases = useMemo(() => {
    const releases = buildRadarReleases(items, nowMs);
    const groups: Array<{
      key: string;
      label: string;
      isLongBreak: boolean;
      items: RadarReleaseItem[];
    }> = [];

    for (const item of releases) {
      const key = getCalendarDateKey(item.airingAtMs);
      const last = groups[groups.length - 1];
      if (last && last.key === key) {
        last.items.push(item);
      } else {
        const meta = getDayGroupMeta(item.airingAtMs, nowMs, item.weekdayLabel);
        groups.push({ key, label: meta.label, isLongBreak: meta.isLongBreak, items: [item] });
      }
    }
    return groups;
  }, [items, nowMs]);

  const isDenied = pushSupported && pushPermission === 'denied';

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-white">Agenda de Lançamentos</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Horário local • Próximos episódios da sua estante
          </p>
        </div>

        {pushEnabled && (
          <button
            type="button"
            onClick={onTogglePush}
            disabled={pushBusy}
            title="Toque para desativar alertas neste dispositivo"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-[var(--bg-card)] px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-rose-500/40 hover:text-rose-200 active:scale-95 disabled:opacity-50"
          >
            <Bell className="h-3.5 w-3.5 text-slate-300" />
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>{pushBusy ? 'Aguarde...' : 'Alertas ativos'}</span>
          </button>
        )}
      </div>

      {/* Push Notification Banner (only shown when alerts are not yet active) */}
      {!pushEnabled && (
        <div className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-[var(--bg-card)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)',
                color: 'var(--accent)',
              }}
            >
              <BellOff className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Alertas de Lançamento (Web Push)
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                {!pushSupported
                  ? 'Seu navegador não suporta Web Push. Instale o PWA no celular para receber alertas.'
                  : !isSignedIn
                    ? 'Entre com sua conta Google para sincronizar e ativar alertas neste dispositivo.'
                    : isDenied
                      ? 'As notificações foram bloqueadas no navegador. Toque no ícone de ajustes à esquerda do endereço (josesergios.github.io) → Permissões → Notificações → Permitir e recarregue.'
                      : 'Ative para receber notificação no celular assim que sair um episódio novo.'}
              </p>
            </div>
          </div>

          {!isDenied && (
            <button
              type="button"
              onClick={onTogglePush}
              disabled={!pushSupported || pushBusy}
              className="shrink-0 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-md transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              {pushBusy ? 'Processando...' : 'Ativar alertas'}
            </button>
          )}
        </div>
      )}

      {/* Grouped Releases by Day */}
      {groupedReleases.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-[var(--bg-card)]/60 px-6 py-12 text-center">
          <CalendarClock className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 font-display text-sm font-semibold text-white">
            Nenhum anime em lançamento na sua estante
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Adicione animes da temporada atual em Descobrir para ver o calendário aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedReleases.map((group) => (
            <div key={group.key} className="space-y-2.5">
              <h3
                className={`font-display text-xs font-bold uppercase tracking-wider ${
                  group.isLongBreak ? 'text-amber-400' : 'text-slate-400'
                }`}
              >
                {group.label}
              </h3>

              <div className="space-y-2.5">
                {group.items.map((item) => {
                  const href = getSafeExternalHref(item.customUrl);
                  return (
                    <article
                      key={item.entryId}
                      className="flex items-center gap-3.5 rounded-2xl border border-white/5 bg-[var(--bg-card)] p-3 transition hover:border-white/15"
                    >
                      <button
                        type="button"
                        onClick={() => onInspectEntryId(item.entryId)}
                        aria-label={`Ver detalhes de ${item.title}`}
                        className="aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-xl bg-black/40 text-left focus:outline-none"
                      >
                        {item.coverImage && (
                          <img
                            src={item.coverImage}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition hover:scale-105"
                          />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onInspectEntryId(item.entryId)}
                          className="block max-w-full truncate text-left font-display text-sm font-bold text-white transition hover:underline"
                        >
                          {item.title}
                        </button>
                        <p className="mt-0.5 text-xs text-slate-300">
                          Episódio{' '}
                          <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                            #{item.episode}
                          </span>{' '}
                          • {item.timeLabel}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className="rounded-lg px-2.5 py-1 font-semibold"
                            style={{
                              backgroundColor: 'color-mix(in srgb, var(--accent) 16%, transparent)',
                              color: 'var(--accent)',
                            }}
                          >
                            Em {item.countdownLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            // item.episode is the next (unreleased) episode.
                            if (item.progress + 1 >= item.episode) {
                              setConfirmItem(item);
                            } else {
                              onIncrementEntryId(item.entryId);
                            }
                          }}
                          aria-label={`Marcar +1 episódio de ${item.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 transition hover:border-white/25 hover:text-white"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const link = await resolveStremioDeepLink({
                              id: item.anilistId,
                              title: item.title,
                              englishTitle: item.englishTitle,
                              romajiTitle: item.romajiTitle,
                            });
                            window.location.href = link;
                          }}
                          aria-label={`Abrir ${item.title} no Stremio`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 transition hover:border-white/25 hover:text-white"
                        >
                          <Play className="h-4 w-4" />
                        </button>
                      </div>

                      {href && (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Abrir ${item.title}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[var(--bg-app)] text-slate-300 transition hover:border-white/25 hover:text-white"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      {confirmItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar episódio ainda não lançado"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmItem(null);
          }}
        >
          <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[var(--bg-card)] p-5">
            <h3 className="font-display text-base font-bold text-white">Episódio ainda não saiu</h3>
            <p className="mt-2 text-sm text-slate-300">
              O episódio {confirmItem.progress + 1} de{' '}
              <span className="font-semibold text-white">{confirmItem.title}</span> vai ao ar em{' '}
              {confirmItem.countdownLabel}. Marcar como assistido mesmo assim?
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="rounded-xl border border-white/10 py-2.5 text-sm font-semibold text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onIncrementEntryId(confirmItem.entryId);
                  setConfirmItem(null);
                }}
                className="rounded-xl py-2.5 text-sm font-semibold text-black"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Marcar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
