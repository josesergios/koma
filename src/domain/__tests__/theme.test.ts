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

  it('resolves valid themes (including new palettes) and falls back to default', () => {
    expect(getThemeById('amber').id).toBe('amber');
    expect(getThemeById('midnight').id).toBe('midnight');
    expect(getThemeById('oled').id).toBe('oled');
    expect(getThemeById('matcha').id).toBe('matcha');
    expect(getThemeById('sakura').isLight).toBe(true);
    expect(THEMES).toHaveLength(10);
    expect(getThemeById('unknown').id).toBe(THEMES[0].id);
  });
});
