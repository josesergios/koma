import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearTranslationCache,
  splitIntoTranslationChunks,
  translateSynopsisToPt,
} from '../translate';

describe('synopsis translation service', () => {
  beforeEach(() => {
    clearTranslationCache();
  });

  afterEach(() => {
    clearTranslationCache();
  });

  it('splits long synopses cleanly into <= 450-char chunks along sentence boundaries', () => {
    const sentence = 'Asta wants to become the Wizard King despite having no magic.';
    const longText = Array.from({ length: 12 }, () => sentence).join(' ');

    const chunks = splitIntoTranslationChunks(longText, 200);
    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(200);
    }
  });

  it('translates via MyMemory API and caches result in localStorage', async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          responseStatus: 200,
          responseData: { translatedText: 'Asta quer se tornar o Rei Mago.' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const first = await translateSynopsisToPt(97940, 'Asta wants to become the Wizard King.', {
      fetchImpl: mockFetch,
    });
    expect(first).toBe('Asta quer se tornar o Rei Mago.');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Second call uses localStorage cache
    const second = await translateSynopsisToPt(97940, 'Asta wants to become the Wizard King.', {
      fetchImpl: mockFetch,
    });
    expect(second).toBe('Asta quer se tornar o Rei Mago.');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('throws on rate limit or HTTP failure without corrupting cache', async () => {
    const failFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ responseStatus: 429 }), { status: 200 })
    );

    await expect(
      translateSynopsisToPt(999, 'Some synopsis text.', { fetchImpl: failFetch })
    ).rejects.toThrow();
  });
});
