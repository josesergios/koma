export type ThemeId = 'crimson' | 'amber' | 'midnight';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  bgApp: string;
  bgCard: string;
  accent: string;
  swatch: string;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'crimson',
    name: 'Editorial Carmesim',
    description: 'Carvão neutro + coral vibrante',
    bgApp: '#09090B',
    bgCard: '#141418',
    accent: '#F43F5E',
    swatch: '#F43F5E',
  },
  {
    id: 'amber',
    name: 'AMOLED Âmbar',
    description: 'Preto OLED puro + dourado',
    bgApp: '#070709',
    bgCard: '#141417',
    accent: '#F59E0B',
    swatch: '#F59E0B',
  },
  {
    id: 'midnight',
    name: 'Meia-Noite Índigo',
    description: 'Azul noturno + índigo/ciano',
    bgApp: '#0B0F19',
    bgCard: '#151C2C',
    accent: '#6366F1',
    swatch: '#6366F1',
  },
];

export const DEFAULT_THEME_ID: ThemeId = 'crimson';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/**
 * Validates an AniList coverColor hex string before applying it to inline styles.
 */
export function getSafeHexColor(color: string | null | undefined): string | null {
  if (!color) return null;
  const trimmed = color.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : null;
}

export function getThemeById(id: string | null | undefined): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
