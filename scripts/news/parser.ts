import { createHash } from 'node:crypto';

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  image: string | null;
  source: string;
  sourceId: 'intoxianime' | 'jbox' | 'animeunited' | 'anmtv';
  publishedAt: string; // ISO 8601
}

export interface NewsFeedPayload {
  updatedAt: string;
  articles: NewsArticle[];
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (full, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? full);
}

export function stripHtml(input: string): string {
  return decodeHtmlEntities(
    input
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractTagContent(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(re);
  if (!match) return '';
  return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
}

function extractImageFromItem(block: string): string | null {
  const mediaMatch = block.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i);
  if (mediaMatch && isSafeHttpUrl(mediaMatch[1])) return mediaMatch[1];

  const enclosureMatch = block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image\//i);
  if (enclosureMatch && isSafeHttpUrl(enclosureMatch[1])) return enclosureMatch[1];

  const decodedBlock = decodeHtmlEntities(
    block.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  );
  const imgMatch = decodedBlock.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  if (imgMatch && isSafeHttpUrl(imgMatch[1])) return imgMatch[1];

  return null;
}

export function extractOgImageFromHtml(html: string): string | null {
  const patterns = [
    /<meta[^>]+(?:property|name)=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image(?::secure_url)?["']/i,
    /<meta[^>]+(?:property|name)=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']twitter:image["']/i,
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      const candidate = decodeHtmlEntities(match[1]).trim();
      if (isSafeHttpUrl(candidate)) return candidate;
    }
  }

  return null;
}

export function parseRssItems(
  xml: string,
  source: string,
  sourceId: NewsArticle['sourceId'],
  maxItems = 14
): NewsArticle[] {
  const items: NewsArticle[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];

  for (const rawItem of itemMatches) {
    if (items.length >= maxItems) break;

    const title = stripHtml(extractTagContent(rawItem, 'title'));
    const rawLink = stripHtml(extractTagContent(rawItem, 'link'));
    if (!title || !isSafeHttpUrl(rawLink)) continue;

    const rawDesc =
      extractTagContent(rawItem, 'description') || extractTagContent(rawItem, 'content:encoded');
    const cleanSummary = stripHtml(rawDesc)
      .replace(/\s*O post .*? apareceu primeiro em .*$/i, '')
      .trim()
      .slice(0, 180);

    const rawDate =
      extractTagContent(rawItem, 'pubDate') || extractTagContent(rawItem, 'dc:date');
    const parsedTime = rawDate ? Date.parse(rawDate) : Number.NaN;
    const publishedAt = Number.isFinite(parsedTime)
      ? new Date(parsedTime).toISOString()
      : new Date().toISOString();

    const image = extractImageFromItem(rawItem);
    const id = `${sourceId}_${createHash('sha256').update(rawLink).digest('base64url').slice(0, 14)}`;

    items.push({
      id,
      title,
      summary: cleanSummary,
      url: rawLink,
      image,
      source,
      sourceId,
      publishedAt,
    });
  }

  return items;
}
