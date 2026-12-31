import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  extractOgImageFromHtml,
  parseRssItems,
  type NewsArticle,
  type NewsFeedPayload,
} from './parser.ts';

interface FeedSource {
  sourceId: NewsArticle['sourceId'];
  source: string;
  url: string;
  limit: number;
  /** Keep only items mentioning anime/manga topics (general-interest feeds). */
  animeOnly?: boolean;
}

const FEEDS: FeedSource[] = [
  {
    sourceId: 'intoxianime',
    source: 'IntoxiAnime',
    url: 'https://www.intoxianime.com/feed/',
    limit: 12,
  },
  {
    sourceId: 'jbox',
    source: 'JBox',
    url: 'https://www.jbox.com.br/feed/',
    limit: 12,
  },
  {
    sourceId: 'animeunited',
    source: 'Anime United',
    url: 'https://www.animeunited.com.br/feed/',
    limit: 12,
  },
  {
    sourceId: 'anmtv',
    source: 'ANMTV',
    url: 'https://anmtv.com.br/feed/',
    limit: 12,
    animeOnly: true,
  },
];

const ANIME_KEYWORDS =
  /anime|mang[aá]|otaku|crunchyroll|shonen|sh[oō]nen|seinen|isekai|ghibli|dublagem|temporada de|light novel|cosplay|one piece|naruto|dragon ball|jujutsu|demon slayer|kimetsu|attack on titan|shingeki|bleach|hunter x hunter|pok[eé]mon|studio (mappa|bones|ufotable|trigger|madhouse)/i;

export function isAnimeRelated(text: string): boolean {
  return ANIME_KEYWORDS.test(text);
}

const USER_AGENT = 'KomaPWA/1.0 (+https://josesergios.github.io/koma/)';

async function fetchFeed(feed: FeedSource): Promise<NewsArticle[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(feed.url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      console.warn(`[news] ${feed.source} respondeu HTTP ${res.status}`);
      return [];
    }
    const xml = await res.text();
    const all = parseRssItems(xml, feed.source, feed.sourceId, feed.animeOnly ? 40 : feed.limit);
    const parsed = feed.animeOnly
      ? all.filter((item) => isAnimeRelated(`${item.title} ${item.summary}`)).slice(0, feed.limit)
      : all;
    console.log(`[news] ${feed.source}: ${parsed.length} notícia(s)`);
    return parsed;
  } catch (err) {
    console.warn(`[news] Falha ao buscar ${feed.source}:`, err instanceof Error ? err.message : err);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOgImage(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_500);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const html = await res.text();
    return extractOgImageFromHtml(html);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function enrichMissingImages(articles: NewsArticle[]): Promise<number> {
  const missing = articles.filter((a) => !a.image);
  if (missing.length === 0) return 0;

  let enriched = 0;
  const BATCH_SIZE = 6;
  for (let i = 0; i < missing.length; i += BATCH_SIZE) {
    const batch = missing.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (article) => {
        const ogImage = await fetchOgImage(article.url);
        if (ogImage) {
          article.image = ogImage;
          enriched += 1;
        }
      })
    );
  }
  return enriched;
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

  const enrichedCount = await enrichMissingImages(articles);
  if (enrichedCount > 0) {
    console.log(`[news] Capas recuperadas via og:image: ${enrichedCount}`);
  }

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
