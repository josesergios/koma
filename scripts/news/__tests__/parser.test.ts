import { describe, expect, it } from 'vitest';
import { decodeHtmlEntities, extractOgImageFromHtml, parseRssItems } from '../parser';

describe('news RSS parser', () => {
  it('parses RSS items, decodes HTML entities, extracts images, and skips unsafe URLs', () => {
    const sampleXml = `
      <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
        <channel>
          <item>
            <title><![CDATA[Frieren 2&#170; Temporada ganha trailer &amp; data!]]></title>
            <link>https://www.intoxianime.com/2026/12/frieren-s2/</link>
            <pubDate>Thu, 31 Dec 2026 12:00:00 +0000</pubDate>
            <description><![CDATA[<p>Novo trailer revelado hoje.</p><img src="https://cdn.example.com/frieren.jpg" />]]></description>
          </item>
          <item>
            <title>Malicious Item</title>
            <link>javascript:alert(1)</link>
            <description>Should be ignored</description>
          </item>
        </channel>
      </rss>
    `;

    const items = parseRssItems(sampleXml, 'IntoxiAnime', 'intoxianime', 10);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: 'Frieren 2ª Temporada ganha trailer & data!',
      summary: 'Novo trailer revelado hoje.',
      url: 'https://www.intoxianime.com/2026/12/frieren-s2/',
      image: 'https://cdn.example.com/frieren.jpg',
      source: 'IntoxiAnime',
      sourceId: 'intoxianime',
    });
  });

  it('decodes named and numeric entities cleanly', () => {
    expect(decodeHtmlEntities('A &amp; B &#8211; &ldquo;Teste&rdquo;')).toBe('A & B – “Teste”');
  });

  it('extracts og:image and twitter:image safely from HTML', () => {
    const ogHtml = `<head><meta property="og:image" content="https://cdn.site.com/cover.jpg?w=800&amp;q=80" /></head>`;
    expect(extractOgImageFromHtml(ogHtml)).toBe('https://cdn.site.com/cover.jpg?w=800&q=80');

    const reversedHtml = `<head><meta content="https://cdn.site.com/alt.png" name="twitter:image"></head>`;
    expect(extractOgImageFromHtml(reversedHtml)).toBe('https://cdn.site.com/alt.png');

    const unsafeHtml = `<head><meta property="og:image" content="javascript:alert(1)" /></head>`;
    expect(extractOgImageFromHtml(unsafeHtml)).toBeNull();
  });

  it('generates distinct IDs for different articles on the same domain', () => {
    const xml = `
      <rss version="2.0"><channel>
        <item><title>Post A</title><link>https://anmtv.com.br/post-a/</link></item>
        <item><title>Post B</title><link>https://anmtv.com.br/post-b/</link></item>
      </channel></rss>
    `;
    const items = parseRssItems(xml, 'ANMTV', 'anmtv', 10);
    expect(items).toHaveLength(2);
    expect(items[0].id).not.toBe(items[1].id);
  });
});

describe('IntoxiAnime boilerplate', () => {
  it('strips "O post ... apareceu primeiro em" from summaries', () => {
    const xml = `<rss><channel><item><title>T</title><link>https://example.com/a</link><pubDate>Mon, 01 Jan 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>Resumo bom.</p><p>O post T apareceu primeiro em IntoxiAnime .</p>]]></description></item></channel></rss>`;
    const items = parseRssItems(xml, 'IntoxiAnime', 'intoxianime', 5);
    expect(items[0]?.summary).toBe('Resumo bom.');
  });
});
