export type ThemeId =
  | 'mono'
  | 'crimson'
  | 'amber'
  | 'midnight'
  | 'light'
  | 'oled'
  | 'matcha'
  | 'amethyst'
  | 'terracotta'
  | 'sakura';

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
    name: 'Grafite',
    description: 'Escuro monocromático sem neon',
    isLight: false,
    bgApp: '#09090B',
    bgCard: '#131316',
    accent: '#E4E4E7',
    swatch: '#D4D4D8',
  },
  {
    id: 'crimson',
    name: 'Carmesim',
    description: 'Carvão neutro + coral vibrante',
    isLight: false,
    bgApp: '#09090B',
    bgCard: '#141418',
    accent: '#F43F5E',
    swatch: '#F43F5E',
  },
  {
    id: 'amber',
    name: 'Âmbar',
    description: 'Preto OLED puro + dourado',
    isLight: false,
    bgApp: '#070709',
    bgCard: '#141417',
    accent: '#F59E0B',
    swatch: '#F59E0B',
  },
  {
    id: 'midnight',
    name: 'Índigo',
    description: 'Azul noturno + índigo',
    isLight: false,
    bgApp: '#0B0F19',
    bgCard: '#151C2C',
    accent: '#6366F1',
    swatch: '#6366F1',
  },
  {
    id: 'light',
    name: 'Claro',
    description: 'Modo claro limpo estilo mangá',
    isLight: true,
    bgApp: '#F4F5F7',
    bgCard: '#FFFFFF',
    accent: '#E11D48',
    swatch: '#E11D48',
  },
  {
    id: 'oled',
    name: 'OLED Gelo',
    description: 'Preto 100% puro AMOLED + azul gelo',
    isLight: false,
    bgApp: '#000000',
    bgCard: '#111318',
    accent: '#38BDF8',
    swatch: '#38BDF8',
  },
  {
    id: 'matcha',
    name: 'Matcha',
    description: 'Verde noturno descansado + menta suave',
    isLight: false,
    bgApp: '#0B1210',
    bgCard: '#131E1A',
    accent: '#4ADEA8',
    swatch: '#4ADEA8',
  },
  {
    id: 'amethyst',
    name: 'Ametista',
    description: 'Noite violeta discreta + lilás acetinado',
    isLight: false,
    bgApp: '#100D16',
    bgCard: '#1A1524',
    accent: '#B794F4',
    swatch: '#B794F4',
  },
  {
    id: 'terracotta',
    name: 'Terracota',
    description: 'Café escuro aconchegante + argila quente',
    isLight: false,
    bgApp: '#130F0E',
    bgCard: '#1E1816',
    accent: '#E07A5F',
    swatch: '#E07A5F',
  },
  {
    id: 'sakura',
    name: 'Sakura',
    description: 'Modo claro suave com toque cerejeira',
    isLight: true,
    bgApp: '#FAF5F6',
    bgCard: '#FFFFFF',
    accent: '#D65A7B',
    swatch: '#D65A7B',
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
