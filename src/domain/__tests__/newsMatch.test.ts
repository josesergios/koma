import { describe, expect, it } from 'vitest';
import { findNewsForMedia } from '../newsMatch';

const art = (id: string, title: string, publishedAt = '2026-12-01T00:00:00Z') => ({
  id,
  title,
  summary: '',
  url: `https://x.com/${id}`,
  source: 'S',
  publishedAt,
});

describe('findNewsForMedia', () => {
  it('matches accent-insensitive whole titles and sorts newest first', () => {
    const list = [
      art('1', 'Sousou no Frieren ganha trailer', '2026-12-01T00:00:00Z'),
      art('2', 'Outra notícia qualquer'),
      art('3', 'Frieren: nova temporada', '2026-12-10T00:00:00Z'),
    ];
    const res = findNewsForMedia(list, ['Frieren']);
    expect(res.map((a) => a.id)).toEqual(['3', '1']);
  });

  it('ignores very short titles', () => {
    expect(findNewsForMedia([art('1', 'Dr. Stone volta')], ['Dr'])).toEqual([]);
  });
});
