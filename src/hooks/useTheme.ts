import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_THEME_ID, getThemeById, type ThemeId } from '../domain/theme';

const THEME_STORAGE_KEY = 'koma:theme:v1';
const DYNAMIC_COLOR_KEY = 'koma:dynamic-colors:v1';

function readStoredTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'crimson' || raw === 'amber' || raw === 'midnight') {
      return raw;
    }
  } catch {
    // ignore storage access issues
  }
  return DEFAULT_THEME_ID;
}

function readDynamicColors(): boolean {
  try {
    const raw = localStorage.getItem(DYNAMIC_COLOR_KEY);
    if (raw === 'false') return false;
  } catch {
    // ignore
  }
  return true;
}

export function useTheme() {
  const [themeId, setThemeIdState] = useState<ThemeId>(readStoredTheme);
  const [dynamicColors, setDynamicColorsState] = useState<boolean>(readDynamicColors);

  useEffect(() => {
    const theme = getThemeById(themeId);
    document.documentElement.dataset.theme = theme.id;

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', theme.bgApp);
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme.id);
    } catch {
      // ignore
    }
  }, [themeId]);

  const setThemeId = useCallback((next: ThemeId) => {
    setThemeIdState(next);
  }, []);

  const toggleDynamicColors = useCallback(() => {
    setDynamicColorsState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(DYNAMIC_COLOR_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return {
    themeId,
    theme: getThemeById(themeId),
    setThemeId,
    dynamicColors,
    toggleDynamicColors,
  };
}
