import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ExternalLink, Newspaper, RefreshCw, Search, X } from 'lucide-react';
import { getSafeExternalHref } from '../../domain/urlSanitizer';

interface NewsViewProps {
  onNotify?: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

export interface NewsArticleItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  image: string | null;
  source: string;
  sourceId: 'intoxianime' | 'jbox' | 'animeunited' | 'anmtv';
  publishedAt: string;
}

interface NewsFeedPayload {
  updatedAt: string;
  articles: NewsArticleItem[];
}

type SourceFilter = 'ALL' | 'intoxianime' | 'jbox' | 'animeunited';

const SOURCE_PILLS: Array<{ id: SourceFilter; label: string }> = [
  { id: 'ALL', label: 'Todas' },
  { id: 'intoxianime', label: 'IntoxiAnime' },
  { id: 'jbox', label: 'JBox' },
  { id: 'animeunited', label: 'Anime United' },
];

const NEWS_CACHE_KEY = 'koma:news-cache:v1';

function readCachedNews(): NewsFeedPayload | null {
  try {
    const raw = localStorage.getItem(NEWS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NewsFeedPayload;
    return parsed && Array.isArray(parsed.articles) ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedNews(payload: NewsFeedPayload): void {
  try {
    localStorage.setItem(NEWS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export const NEWS_UPDATED_EVENT = 'koma:news-updated';

export function formatRelativeTime(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60_000));
  if (diffMin < 60) return `Há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ontem';
  if (diffDays < 7) return `Há ${diffDays} dias`;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(new Date(ts));
}

export function NewsView({ onNotify }: NewsViewProps) {
  const [payload, setPayload] = useState<NewsFeedPayload | null>(() => readCachedNews());
  const [loading, setLoading] = useState<boolean>(() => !readCachedNews());
  const [refreshing, setRefreshing] = useState(false);
  const [refreshDone, setRefreshDone] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const prevUpdatedAtRef = useRef<string | null>(payload?.updatedAt ?? null);
  const doneTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (doneTimerRef.current) window.clearTimeout(doneTimerRef.current);
    };
  }, []);

  const markImageBroken = useCallback((url: string) => {
    setBrokenImages((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  }, []);

  const fetchNews = useCallback(
    async (isManual = false) => {
      const startedAt = Date.now();
      if (isManual) {
        setRefreshing(true);
        setRefreshDone(false);
        if (doneTimerRef.current) window.clearTimeout(doneTimerRef.current);
      }
      setError(null);
      try {
        const base = `${import.meta.env.BASE_URL}news.json`;
        const url = isManual ? `${base}?t=${Date.now()}` : base;
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error('Feed de notícias indisponível no momento.');
        const data = (await res.json()) as NewsFeedPayload;

        if (isManual) {
          const elapsed = Date.now() - startedAt;
          if (elapsed < 450) {
            await new Promise((r) => window.setTimeout(r, 450 - elapsed));
          }
        }

        if (data && Array.isArray(data.articles)) {
          const hasNewUpdate =
            prevUpdatedAtRef.current !== null && data.updatedAt !== prevUpdatedAtRef.current;
          prevUpdatedAtRef.current = data.updatedAt;
          setPayload(data);
          writeCachedNews(data);
          window.dispatchEvent(new Event(NEWS_UPDATED_EVENT));

          if (isManual) {
            setRefreshDone(true);
            doneTimerRef.current = window.setTimeout(() => setRefreshDone(false), 2200);
            onNotify?.(
              hasNewUpdate
                ? `Notícias atualizadas (${data.articles.length} matérias)!`
                : `Notícias em dia (${data.articles.length} matérias)`,
              'success'
            );
          }
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Não foi possível carregar as notícias.';
        if (!readCachedNews()) {
          setError(message);
        } else if (isManual) {
          onNotify?.('Sem conexão para atualizar agora.', 'error');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    void fetchNews(false);
  }, [fetchNews]);

  const articles = useMemo(() => {
    const list = payload?.articles ?? [];
    const bySource =
      sourceFilter === 'ALL' ? list : list.filter((a) => a.sourceId === sourceFilter);
    const q = searchQuery
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (!q) return bySource;
    return bySource.filter((a) => {
      const hay = `${a.title} ${a.summary} ${a.source}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return hay.includes(q);
    });
  }, [payload, sourceFilter, searchQuery]);

  const featured = articles[0] ?? null;
  const rest = articles.slice(1);

  return (
    <section className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-white">Notícias de Animes</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {payload?.updatedAt
              ? `Atualizado ${formatRelativeTime(payload.updatedAt).toLowerCase()} • Fontes oficiais`
              : 'Novidades de animes e mangás em PT-BR e global'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchNews(true)}
          disabled={refreshing}
          aria-label="Atualizar notícias"
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition active:scale-95 disabled:opacity-70 ${
            refreshDone
              ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-400'
              : 'border-white/10 bg-[var(--bg-card)] text-slate-200 hover:border-white/25'
          }`}
        >
          {refreshDone ? (
            <>
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Em dia</span>
            </>
          ) : (
            <>
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Buscando...' : 'Atualizar'}</span>
            </>
          )}
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar notícias por título ou obra..."
          aria-label="Buscar notícias"
          className="w-full rounded-2xl border border-white/10 bg-[var(--bg-card)] py-2 pr-9 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-white/25 focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Limpar busca"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Source Filter Pills */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
        {SOURCE_PILLS.filter(
          (pill) =>
            pill.id === 'ALL' ||
            (payload?.articles ?? []).some((article) => article.sourceId === pill.id)
        ).map((pill) => {
          const active = sourceFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setSourceFilter(pill.id)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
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
              {pill.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div
          role="alert"
          className="on-cover flex items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-950/60 px-4 py-3 text-xs text-rose-100"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void fetchNews(true)}
            className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <div className="h-52 animate-pulse rounded-3xl bg-[var(--bg-card)]" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-[var(--bg-card)]" />
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-[var(--bg-card)]/60 px-6 py-12 text-center">
          <Newspaper className="mx-auto h-8 w-8 text-slate-500" />
          <p className="mt-3 font-display text-sm font-semibold text-white">
            {searchQuery.trim()
              ? `Nenhuma notícia encontrada para "${searchQuery.trim()}"`
              : 'Nenhuma notícia disponível nesta fonte'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {searchQuery.trim()
              ? 'Tente outro termo ou limpe a busca para ver todas as matérias.'
              : 'Tente selecionar "Todas" ou toque em Atualizar em alguns instantes.'}
          </p>
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              Limpar busca
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Featured Article */}
          {featured && (() => {
            const safeUrl = getSafeExternalHref(featured.url);
            if (!safeUrl) return null;
            return (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group block overflow-hidden rounded-3xl border border-white/10 bg-[var(--bg-card)] shadow-lg transition hover:border-white/25"
              >
                <div className="relative h-40 w-full overflow-hidden bg-black/40">
                  {featured.image && !brokenImages.has(featured.image) ? (
                    <img
                      src={featured.image}
                      alt={featured.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() => featured.image && markImageBroken(featured.image)}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-white/5 to-transparent">
                      <Newspaper className="h-10 w-10 text-slate-600" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  <span className="on-cover absolute bottom-2.5 left-3 rounded-lg border border-white/15 bg-black/75 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur-sm">
                    {featured.source}
                  </span>
                </div>

                <div className="p-4">
                  <h3 className="font-display text-sm font-bold leading-snug text-white group-hover:underline">
                    {featured.title}
                  </h3>
                  {featured.summary && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                      {featured.summary}
                    </p>
                  )}
                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">
                      {formatRelativeTime(featured.publishedAt)}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 font-semibold"
                      style={{ color: 'var(--accent)' }}
                    >
                      Ler matéria
                      <ExternalLink className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </a>
            );
          })()}

          {/* Compact News List */}
          {rest.map((item) => {
            const safeUrl = getSafeExternalHref(item.url);
            if (!safeUrl) return null;
            return (
              <a
                key={item.id}
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-3.5 rounded-2xl border border-white/5 bg-[var(--bg-card)] p-3 transition hover:border-white/20"
              >
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-black/40">
                  {item.image && !brokenImages.has(item.image) ? (
                    <img
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() => item.image && markImageBroken(item.image)}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-white/5">
                      <Newspaper className="h-6 w-6 text-slate-500" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--accent)' }}
                  >
                    {item.source}
                  </span>
                  <h3 className="mt-0.5 line-clamp-2 font-display text-xs font-bold leading-snug text-slate-100 group-hover:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-[10px] text-slate-400">
                    {formatRelativeTime(item.publishedAt)}
                  </p>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </section>
  );
}
