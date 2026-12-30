export type ThemeId = 'mono' | 'crimson' | 'amber' | 'midnight' | 'light';

export type LibraryLayout = 'grid2' | 'grid3' | 'list';
export type LibrarySort = 'recent' | 'title' | 'progress' | 'score';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  isLight: boolean;
  bgApp: string;
  bgCard: string;
  accent: string;
  swatch: string;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'mono',
    name: 'Grafite Minimal',
    description: 'Escuro monocromático sem neon',
    isLight: false,
    bgApp: '#09090B',
    bgCard: '#131316',
    accent: '#E4E4E7',
    swatch: '#D4D4D8',
  },
  {
    id: 'crimson',
    name: 'Editorial Carmesim',
    description: 'Carvão neutro + coral vibrante',
    isLight: false,
    bgApp: '#09090B',
    bgCard: '#141418',
    accent: '#F43F5E',
    swatch: '#F43F5E',
  },
  {
    id: 'amber',
    name: 'AMOLED Âmbar',
    description: 'Preto OLED puro + dourado',
    isLight: false,
    bgApp: '#070709',
    bgCard: '#141417',
    accent: '#F59E0B',
    swatch: '#F59E0B',
  },
  {
    id: 'midnight',
    name: 'Meia-Noite Índigo',
    description: 'Azul noturno + índigo',
    isLight: false,
    bgApp: '#0B0F19',
    bgCard: '#151C2C',
    accent: '#6366F1',
    swatch: '#6366F1',
  },
  {
    id: 'light',
    name: 'Papel Claro',
    description: 'Modo claro limpo estilo mangá',
    isLight: true,
    bgApp: '#F4F5F7',
    bgCard: '#FFFFFF',
    accent: '#E11D48',
    swatch: '#E11D48',
  },
];

export const DEFAULT_THEME_ID: ThemeId = 'mono';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function getSafeHexColor(color: string | null | undefined): string | null {
  if (!color) return null;
  const trimmed = color.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : null;
}

export function getThemeById(id: string | null | undefined): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
