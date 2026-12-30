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
}

export function RadarView({
  items,
  pushSupported,
  pushEnabled,
  pushBusy,
  isSignedIn,
  onTogglePush,
}: RadarViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Refresh countdown labels every 30 seconds
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const releases = useMemo(() => buildRadarReleases(items, nowMs), [items, nowMs]);

  return (
    <section className="space-y-4">
      {/* Push Notification Banner */}
      <div className="flex flex-col gap-3 rounded-3xl border border-white/10 bg-gradient-to-br from-[#151C2C] to-[#111827] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
              pushEnabled
                ? 'bg-[#06B6D4]/20 text-[#06B6D4]'
                : 'bg-[#6366F1]/15 text-[#6366F1]'
            }`}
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
              ? 'border border-white/15 bg-[#0B0F19] text-slate-200 hover:border-rose-500/40 hover:text-rose-200'
              : 'bg-[#6366F1] text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-500'
          }`}
        >
          {pushBusy ? 'Processando...' : pushEnabled ? 'Desativar' : 'Ativar alertas'}
        </button>
      </div>

      {/* Releases List */}
      {releases.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-[#151C2C]/60 px-6 py-12 text-center">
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
                className="flex items-center gap-3.5 rounded-2xl border border-white/5 bg-[#151C2C] p-3 transition hover:border-white/15"
              >
                <div className="aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                  {item.coverImage && (
                    <img
                      src={item.coverImage}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-display text-sm font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Episódio <span className="font-semibold text-[#06B6D4]">#{item.episode}</span>
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-lg bg-[#0B0F19] px-2.5 py-1 font-medium text-slate-300">
                      {item.weekdayLabel} • {item.timeLabel}
                    </span>
                    <span className="rounded-lg bg-[#6366F1]/15 px-2.5 py-1 font-semibold text-indigo-300">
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
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#0B0F19] text-slate-300 transition hover:border-[#06B6D4]/50 hover:text-[#06B6D4]"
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
