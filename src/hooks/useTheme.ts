import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_THEME_ID,
  getThemeById,
  type LibraryLayout,
  type LibrarySort,
  type ThemeId,
} from '../domain/theme';
import {
  saveUserPreferences,
  subscribeToUserPreferences,
  type CloudUserPreferences,
} from '../services/firestoreLazy';
import type { TitleLanguage } from '../types/media';

const PREFS_KEY = 'koma:prefs:v1';
// Device-local only (not synced to Firestore, whose rules whitelist preference keys).
const RECS_KEY = 'koma:show-recommendations:v1';

const DEFAULT_PREFS: CloudUserPreferences = {
  themeId: DEFAULT_THEME_ID,
  dynamicColors: false,
  blurAdultCovers: true,
  libraryLayout: 'grid2',
  titleLanguage: 'romaji',
  sortBy: 'recent',
};

function normalizePrefs(raw: Partial<CloudUserPreferences> | null | undefined): CloudUserPreferences {
  if (!raw) return DEFAULT_PREFS;
  return {
    themeId: getThemeById(raw.themeId).id,
    dynamicColors: typeof raw.dynamicColors === 'boolean' ? raw.dynamicColors : false,
    blurAdultCovers: typeof raw.blurAdultCovers === 'boolean' ? raw.blurAdultCovers : true,
    libraryLayout:
      raw.libraryLayout === 'grid3' || raw.libraryLayout === 'list' ? raw.libraryLayout : 'grid2',
    titleLanguage:
      raw.titleLanguage === 'english' || raw.titleLanguage === 'native'
        ? raw.titleLanguage
        : 'romaji',
    sortBy:
      raw.sortBy === 'title' || raw.sortBy === 'progress' || raw.sortBy === 'score'
        ? raw.sortBy
        : 'recent',
  };
}

function readLocalPrefs(): CloudUserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return normalizePrefs(JSON.parse(raw) as Partial<CloudUserPreferences>);
  } catch {
    return DEFAULT_PREFS;
  }
}

export function useTheme(userId: string | null = null) {
  const [showRecommendations, setShowRecommendations] = useState<boolean>(() => {
    try {
      return localStorage.getItem(RECS_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [prefs, setPrefs] = useState<CloudUserPreferences>(readLocalPrefs);

  // Apply theme to DOM & persist locally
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

  // Subscribe to cloud preferences when signed in
  useEffect(() => {
    if (!userId) return;
    return subscribeToUserPreferences(userId, (remote) => {
      setPrefs((prev) => normalizePrefs({ ...prev, ...remote }));
    });
  }, [userId]);

  const updatePrefs = useCallback(
    (updater: (prev: CloudUserPreferences) => CloudUserPreferences) => {
      setPrefs((prev) => {
        const next = updater(prev);
        if (userId) {
          void saveUserPreferences(userId, next).catch(() => undefined);
        }
        return next;
      });
    },
    [userId]
  );

  const setThemeId = useCallback(
    (themeId: ThemeId) => updatePrefs((p) => ({ ...p, themeId })),
    [updatePrefs]
  );
  const toggleDynamicColors = useCallback(
    () => updatePrefs((p) => ({ ...p, dynamicColors: !p.dynamicColors })),
    [updatePrefs]
  );
  const toggleBlurAdultCovers = useCallback(
    () => updatePrefs((p) => ({ ...p, blurAdultCovers: !p.blurAdultCovers })),
    [updatePrefs]
  );
  const toggleShowRecommendations = useCallback(() => {
    setShowRecommendations((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(RECS_KEY, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  const setLibraryLayout = useCallback(
    (libraryLayout: LibraryLayout) => updatePrefs((p) => ({ ...p, libraryLayout })),
    [updatePrefs]
  );
  const setTitleLanguage = useCallback(
    (titleLanguage: TitleLanguage) => updatePrefs((p) => ({ ...p, titleLanguage })),
    [updatePrefs]
  );
  const setSortBy = useCallback(
    (sortBy: LibrarySort) => updatePrefs((p) => ({ ...p, sortBy })),
    [updatePrefs]
  );

  return {
    themeId: prefs.themeId,
    theme: getThemeById(prefs.themeId),
    dynamicColors: prefs.dynamicColors,
    blurAdultCovers: prefs.blurAdultCovers,
    showRecommendations,
    toggleShowRecommendations,
    libraryLayout: prefs.libraryLayout,
    titleLanguage: prefs.titleLanguage,
    sortBy: prefs.sortBy,
    setThemeId,
    toggleDynamicColors,
    toggleBlurAdultCovers,
    setLibraryLayout,
    setTitleLanguage,
    setSortBy,
  };
}
