import { useEffect, useMemo, useState } from 'react';
import { Bell, BellOff, CalendarClock, ExternalLink } from 'lucide-react';
import { buildRadarReleases } from '../../domain/schedule';
import { getSafeExternalHref } from '../../domain/urlSanitizer';
import type { EnrichedLibraryEntry } from '../../types/library';

interface RadarViewProps {
  items: EnrichedLibraryEntry[];
  pushSupported: boolean;
  pushEnabled: boolean;
  pushBusy: boolean;
  isSignedIn: boolean;
  onTogglePush: () => void;
  onInspectEntryId: (entryId: string) => void;
}

export function RadarView({
  items,
  pushSupported,
  pushEnabled,
  pushBusy,
  isSignedIn,
  onTogglePush,
  onInspectEntryId,
}: RadarViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const releases = useMemo(() => buildRadarReleases(items, nowMs), [items, nowMs]);

  return (
    <section className="space-y-4">
      {/* Push Notification Banner */}
      <div className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-[var(--bg-card)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)',
              color: 'var(--accent)',
            }}
          >
            {pushEnabled ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-white">
              Alertas de Lançamento (Web Push)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {!pushSupported
                ? 'Seu navegador não suporta Web Push. Instale o PWA no celular para receber alertas.'
                : !isSignedIn
                  ? 'Entre com sua conta Google para sincronizar e ativar alertas neste dispositivo.'
                  : pushEnabled
                    ? 'Ativo neste dispositivo. Avisaremos quando novos episódios das obras em acompanhamento saírem.'
                    : 'Ative para receber notificação no celular assim que sair um episódio novo.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onTogglePush}
          disabled={!pushSupported || pushBusy}
          className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
            pushEnabled
              ? 'border border-white/15 bg-[var(--bg-app)] text-slate-200 hover:border-rose-500/40 hover:text-rose-200'
              : 'shadow-md hover:brightness-110'
          }`}
          style={
            !pushEnabled
              ? {
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }
              : undefined
          }
        >
          {pushBusy ? 'Processando...' : pushEnabled ? 'Desativar' : 'Ativar alertas'}
        </button>
      </div>

      {/* Releases List */}
      {releases.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-[var(--bg-card)]/60 px-6 py-12 text-center">
          <CalendarClock className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 font-display text-sm font-semibold text-white">
            Nenhum anime em lançamento na sua estante
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Adicione animes da temporada atual em Descobrir para ver a contagem regressiva aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {releases.map((item) => {
            const href = getSafeExternalHref(item.customUrl) ?? getSafeExternalHref(item.siteUrl);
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
                    </span>
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-lg bg-[var(--bg-app)] px-2.5 py-1 font-medium text-slate-300">
                      {item.weekdayLabel} • {item.timeLabel}
                    </span>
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
      )}
    </section>
  );
}
