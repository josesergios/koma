import { describe, expect, it } from 'vitest';
import { getSafeHexColor, getThemeById, THEMES } from '../theme';

describe('theme helpers', () => {
  it('validates safe 6-digit hex colors for dynamic cover accents', () => {
    expect(getSafeHexColor('#e4a15d')).toBe('#e4a15d');
    expect(getSafeHexColor('  #06B6D4 ')).toBe('#06B6D4');
    expect(getSafeHexColor('#fff')).toBeNull();
    expect(getSafeHexColor('red; background:url(javascript:alert(1))')).toBeNull();
    expect(getSafeHexColor(null)).toBeNull();
  });

  it('resolves valid themes and falls back to Editorial Crimson', () => {
    expect(getThemeById('amber').id).toBe('amber');
    expect(getThemeById('midnight').id).toBe('midnight');
    expect(getThemeById('unknown').id).toBe(THEMES[0].id);
  });
});
