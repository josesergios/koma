import { describe, expect, it } from 'vitest';
import { DISCOVER_GENRES, GENRE_LABEL_PT, getGenreLabelPt } from '../genres';

describe('genres', () => {
  it('maps every Discover genre pill (except ALL) to its Portuguese label in GENRE_LABEL_PT', () => {
    for (const genre of DISCOVER_GENRES) {
      if (genre.value === 'ALL') {
        expect(genre.label).toBe('Todos');
        continue;
      }
      expect(GENRE_LABEL_PT[genre.value]).toBe(genre.label);
      expect(getGenreLabelPt(genre.value)).toBe(genre.label);
    }
  });

  it('falls back to the raw genre name when no translation exists', () => {
    expect(getGenreLabelPt('Unknown Genre')).toBe('Unknown Genre');
  });
});
