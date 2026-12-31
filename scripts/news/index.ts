import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseRssItems, type NewsArticle, type NewsFeedPayload } from './parser.ts';

interface FeedSource {
  sourceId: NewsArticle['sourceId'];
  source: string;
  url: string;
  limit: number;
}

const FEEDS: FeedSource[] = [
  {
    sourceId: 'intoxianime',
    source: 'IntoxiAnime',
    url: 'https://www.intoxianime.com/feed/',
    limit: 14,
  },
  {
    sourceId: 'jbox',
    source: 'JBox',
    url: 'https://www.jbox.com.br/feed/',
    limit: 14,
  },
  {
    sourceId: 'ann',
    source: 'Anime News Network',
    url: 'https://www.animenewsnetwork.com/all/rss.xml?ann-edition=us',
    limit: 12,
  },
];

async function fetchFeed(feed: FeedSource): Promise<NewsArticle[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(feed.url, {
      headers: {
        'User-Agent': 'KomaPWA/1.0 (+https://josesergios.github.io/koma/)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      console.warn(`[news] ${feed.source} respondeu HTTP ${res.status}`);
      return [];
    }
    const xml = await res.text();
    const parsed = parseRssItems(xml, feed.source, feed.sourceId, feed.limit);
    console.log(`[news] ${feed.source}: ${parsed.length} notícia(s)`);
    return parsed;
  } catch (err) {
    console.warn(`[news] Falha ao buscar ${feed.source}:`, err instanceof Error ? err.message : err);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const results = await Promise.all(FEEDS.map(fetchFeed));
  const merged = results.flat();

  // Dedupe by URL and sort newest first
  const seen = new Set<string>();
  const articles = merged
    .filter((item) => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, 36);

  const payload: NewsFeedPayload = {
    updatedAt: new Date().toISOString(),
    articles,
  };

  const outPath = resolve(process.cwd(), 'public', 'news.json');
  await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8');
  console.log(`[news] Salvo ${articles.length} notícia(s) em ${outPath}`);
}

main().catch((err) => {
  console.error('[news] Erro fatal:', err);
  process.exit(1);
});
