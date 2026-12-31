export interface MatchableArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  publishedAt: string;
}

function normalize(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Returns the newest articles whose title/summary mention one of the work's titles.
 * Titles shorter than 5 chars are ignored to avoid false positives.
 */
export function findNewsForMedia<T extends MatchableArticle>(
  articles: T[],
  titles: Array<string | null | undefined>,
  max = 3
): T[] {
  const needles = [...new Set(titles.filter((t): t is string => Boolean(t)).map(normalize))].filter(
    (t) => t.length >= 5
  );
  if (needles.length === 0) return [];

  return articles
    .filter((article) => {
      const haystack = ` ${normalize(`${article.title} ${article.summary}`)} `;
      return needles.some((needle) => haystack.includes(` ${needle} `));
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, max);
}
