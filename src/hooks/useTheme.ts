import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_THEME_ID,
  getThemeById,
  type LibraryLayout,
  type LibrarySort,
  type ThemeId,
} from '../domain/theme';
import type { TitleLanguage } from '../types/media';

const PREFS_KEY = 'koma:prefs:v1';

interface StoredPreferences {
  themeId: ThemeId;
  dynamicColors: boolean;
  libraryLayout: LibraryLayout;
  titleLanguage: TitleLanguage;
  sortBy: LibrarySort;
}

const DEFAULT_PREFS: StoredPreferences = {
  themeId: DEFAULT_THEME_ID,
  dynamicColors: true,
  libraryLayout: 'grid2',
  titleLanguage: 'romaji',
  sortBy: 'recent',
};

function readPrefs(): StoredPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    return {
      themeId: getThemeById(parsed.themeId).id,
      dynamicColors: parsed.dynamicColors ?? true,
      libraryLayout:
        parsed.libraryLayout === 'grid3' || parsed.libraryLayout === 'list'
          ? parsed.libraryLayout
          : 'grid2',
      titleLanguage:
        parsed.titleLanguage === 'english' || parsed.titleLanguage === 'native'
          ? parsed.titleLanguage
          : 'romaji',
      sortBy:
        parsed.sortBy === 'title' ||
        parsed.sortBy === 'progress' ||
        parsed.sortBy === 'score'
          ? parsed.sortBy
          : 'recent',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function useTheme() {
  const [prefs, setPrefs] = useState<StoredPreferences>(readPrefs);

  useEffect(() => {
    const theme = getThemeById(prefs.themeId);
    document.documentElement.dataset.theme = theme.id;
    document.documentElement.classList.toggle('dark', !theme.isLight);

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', theme.bgApp);
    }

    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  const setThemeId = useCallback(
    (themeId: ThemeId) => setPrefs((p) => ({ ...p, themeId })),
    []
  );
  const toggleDynamicColors = useCallback(
    () => setPrefs((p) => ({ ...p, dynamicColors: !p.dynamicColors })),
    []
  );
  const setLibraryLayout = useCallback(
    (libraryLayout: LibraryLayout) => setPrefs((p) => ({ ...p, libraryLayout })),
    []
  );
  const setTitleLanguage = useCallback(
    (titleLanguage: TitleLanguage) => setPrefs((p) => ({ ...p, titleLanguage })),
    []
  );
  const setSortBy = useCallback(
    (sortBy: LibrarySort) => setPrefs((p) => ({ ...p, sortBy })),
    []
  );

  return {
    themeId: prefs.themeId,
    theme: getThemeById(prefs.themeId),
    dynamicColors: prefs.dynamicColors,
    libraryLayout: prefs.libraryLayout,
    titleLanguage: prefs.titleLanguage,
    sortBy: prefs.sortBy,
    setThemeId,
    toggleDynamicColors,
    setLibraryLayout,
    setTitleLanguage,
    setSortBy,
  };
}
