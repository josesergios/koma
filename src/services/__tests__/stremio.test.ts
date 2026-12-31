import { describe, expect, it } from 'vitest';
import { buildStremioDeepLink, buildStremioSearchQuery } from '../stremio';

describe('stremio deep link helpers', () => {
  it('strips season/part suffixes for clean fallback searches', () => {
    expect(
      buildStremioSearchQuery({
        title: 'Black Clover 2nd Season',
        englishTitle: 'Black Clover 2nd Season',
        romajiTitle: 'Black Clover 2nd Season',
      })
    ).toBe('Black Clover');

    expect(
      buildStremioSearchQuery({
        title: 'Attack on Titan Season 4 Part 2',
        englishTitle: 'Attack on Titan Season 4 Part 2',
        romajiTitle: 'Shingeki no Kyojin',
      })
    ).toBe('Attack on Titan');
  });

  it('builds detail deep link for valid IMDb IDs and search deep link otherwise', () => {
    expect(buildStremioDeepLink({ imdbId: 'tt7441658', kind: 'series' }, 'Black Clover')).toBe(
      'stremio:///detail/series/tt7441658'
    );
    expect(buildStremioDeepLink({ imdbId: 'tt5311514', kind: 'movie' }, 'Your Name')).toBe(
      'stremio:///detail/movie/tt5311514'
    );
    expect(buildStremioDeepLink(null, 'Black Clover')).toBe(
      'stremio:///search?search=Black%20Clover'
    );
  });
});
