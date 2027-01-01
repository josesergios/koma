import { useMemo, useState } from 'react';
import { CalendarDays, Share2, Star } from 'lucide-react';
import {
  computeAnnualReport,
  formatAnnualShareText,
  getAvailableReportYears,
} from '../../domain/annualStats';
import type { EnrichedLibraryEntry } from '../../types/library';
import type { TitleLanguage } from '../../types/media';

interface AnnualReportCardProps {
  enrichedEntries: EnrichedLibraryEntry[];
  titleLanguage: TitleLanguage;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

export function AnnualReportCard({
  enrichedEntries,
  titleLanguage,
  onNotify,
}: AnnualReportCardProps) {
  const currentYear = new Date().getFullYear();
  const years = useMemo(
    () => getAvailableReportYears(enrichedEntries, currentYear),
    [enrichedEntries, currentYear]
  );
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const activeYear = years.includes(selectedYear) ? selectedYear : currentYear;

  const report = useMemo(
    () => computeAnnualReport(enrichedEntries, activeYear, titleLanguage),
    [enrichedEntries, activeYear, titleLanguage]
  );

  const handleShare = async () => {
    const text = formatAnnualShareText(report);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: `Meu ${report.year} no Koma`, text });
        return;
      } catch {
        // User cancelled or share unavailable; fall back to copy
      }
    }
    try {
      await navigator.clipboard?.writeText(text);
      onNotify('Resumo do ano copiado!', 'success');
    } catch {
      onNotify('Não foi possível copiar o resumo.', 'error');
    }
  };

  const formatParts = [
    report.animeFormats.seriesCount > 0
      ? `${report.animeFormats.seriesCount} ${report.animeFormats.seriesCount === 1 ? 'série' : 'séries'}`
      : null,
    report.animeFormats.movieCount > 0
      ? `${report.animeFormats.movieCount} ${report.animeFormats.movieCount === 1 ? 'filme' : 'filmes'}`
      : null,
    report.animeFormats.otherCount > 0 ? `${report.animeFormats.otherCount} OVA/ONA` : null,
  ].filter(Boolean);

  return (
    <div
      className="space-y-3.5 rounded-2xl border p-3.5"
      style={{
        borderColor: 'color-mix(in srgb, var(--accent) 40%, transparent)',
        background:
          'linear-gradient(155deg, color-mix(in srgb, var(--accent) 14%, transparent), var(--bg-app) 68%)',
      }}
    >
      {/* Header + Year Switcher */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p
            className="text-[10px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--accent)' }}
          >
            Relatório anual
          </p>
          <h3 className="mt-0.5 font-display text-sm font-extrabold text-white">
            Seu {report.year} no Koma
          </h3>
        </div>

        {years.length > 1 && (
          <div className="inline-flex items-center gap-0.5 rounded-xl border border-white/10 bg-[var(--bg-card)] p-0.5 text-[11px] font-semibold">
            {years.slice(0, 3).map((y) => {
              const active = y === activeYear;
              return (
                <button
                  key={y}
                  type="button"
                  onClick={() => setSelectedYear(y)}
                  className={`rounded-lg px-2 py-0.5 transition ${
                    active ? '' : 'text-slate-400 hover:text-slate-200'
                  }`}
                  style={
                    active
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                      : undefined
                  }
                >
                  {y}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {report.completedCount === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[var(--bg-card)]/60 p-3.5 text-center">
          <p className="text-xs font-semibold text-slate-200">
            Nenhuma obra concluída em {report.year} ainda
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Assim que marcar um anime ou mangá como Concluído, suas estatísticas e capas favoritas
            do ano aparecem aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Primary Metrics */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-white/10 bg-[var(--bg-card)]/80 p-2.5">
              <p className="text-[10px] text-slate-400">Concluídos</p>
              <p className="mt-0.5 font-display text-lg font-extrabold leading-none text-white">
                {report.completedCount}
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                {report.animeCount} animes • {report.mangaCount} mangás
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[var(--bg-card)]/80 p-2.5">
              <p className="text-[10px] text-slate-400">Tempo &amp; volume</p>
              <p className="mt-0.5 font-display text-lg font-extrabold leading-none text-white">
                ~{report.estimatedHoursWatched}h
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                {report.totalEpisodes} eps • {report.totalChapters} caps
              </p>
            </div>
          </div>

          {/* Best Month + Format Split */}
          {(report.bestMonth || formatParts.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {report.bestMonth && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[var(--bg-card)]/80 px-2.5 py-1 text-slate-200">
                  <CalendarDays className="h-3 w-3" style={{ color: 'var(--accent)' }} />
                  Pico: <strong>{report.bestMonth.monthName}</strong> ({report.bestMonth.count})
                </span>
              )}
              {formatParts.length > 0 && (
                <span className="rounded-lg border border-white/10 bg-[var(--bg-card)]/80 px-2.5 py-1 text-slate-300">
                  {formatParts.join(' • ')}
                </span>
              )}
            </div>
          )}

          {/* Top 3 Covers of the Year */}
          {report.topRated.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold uppercase tracking-wider text-slate-400">
                  Destaques do ano
                </span>
                {report.averageRating !== null && (
                  <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                    <Star className="h-3 w-3 fill-amber-300 text-amber-300" />
                    Média {report.averageRating}/10
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {report.topRated.map((work) => (
                  <div
                    key={work.entryId}
                    className="relative aspect-[2/3] overflow-hidden rounded-xl border border-white/10 bg-black/50"
                  >
                    {work.coverImage && (
                      <img
                        src={work.coverImage}
                        alt={work.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/95 via-black/55 to-transparent" />
                    {work.rating !== null && (
                      <span className="on-cover absolute top-1.5 right-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        ★ {work.rating}
                      </span>
                    )}
                    <p className="on-cover absolute inset-x-1.5 bottom-1.5 line-clamp-2 text-[10px] font-bold leading-tight text-white">
                      {work.title}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top 3 Genres with Proportional Bars */}
          {report.topGenres.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Gêneros que dominaram
              </p>
              <div className="space-y-1.5">
                {report.topGenres.map((g) => (
                  <div key={g.genre} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-200">{g.label}</span>
                      <span className="text-slate-400">{g.count}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${g.percent}%`, backgroundColor: 'var(--accent)' }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rating Distribution (only if user rated works this year) */}
          {report.ratedCount > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Suas notas ({report.ratedCount})
              </p>
              <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                <div className="rounded-lg border border-white/10 bg-[var(--bg-card)]/80 py-1.5">
                  <p className="font-bold text-emerald-400">{report.ratingBuckets.high}</p>
                  <p className="text-slate-400">9–10 ★</p>
                </div>
                <div className="rounded-lg border border-white/10 bg-[var(--bg-card)]/80 py-1.5">
                  <p className="font-bold text-amber-300">{report.ratingBuckets.mid}</p>
                  <p className="text-slate-400">7–8 ★</p>
                </div>
                <div className="rounded-lg border border-white/10 bg-[var(--bg-card)]/80 py-1.5">
                  <p className="font-bold text-slate-300">{report.ratingBuckets.low}</p>
                  <p className="text-slate-400">1–6 ★</p>
                </div>
              </div>
            </div>
          )}

          {/* Share Button */}
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 py-2 text-xs font-semibold text-white transition hover:bg-white/15 active:scale-[0.99]"
          >
            <Share2 className="h-3.5 w-3.5" />
            Compartilhar resumo do ano
          </button>
        </div>
      )}
    </div>
  );
}
