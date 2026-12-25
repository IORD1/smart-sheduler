'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { apiFetch } from '../lib/userId';

// The colours for each theme/accent pair live in styles/tokens.css, keyed off
// data-theme / data-accent on <html>. This hook only decides which is active.
const THEMES = ['dark', 'light'];
const ACCENTS = ['lime', 'sky', 'rose', 'amber'];

const THEME_KEY = 'smart_sheduler_theme';
const ACCENT_KEY = 'smart_sheduler_accent';

// useLayoutEffect warns when it runs during server rendering.
const useBeforePaint = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function readStored(key, allowed, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function writeStored(key, value) {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(key, value); } catch { /* ignore */ }
}

function applyTheme(theme) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
}

function applyAccent(accent) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.accent = accent;
}

export function useTheme() {
  // Start from the same defaults the server rendered with and pick up the
  // stored choice right after mount. Reading localStorage for the *initial*
  // state makes the first client render disagree with the server's HTML, and
  // React keeps the server's markup — so after a reload the Settings toggles
  // showed Dark / Lime as selected whatever was actually in use.
  const [theme, setThemeState] = useState('dark');
  const [accent, setAccentState] = useState('lime');
  const userTouchedRef = useRef(false);

  useBeforePaint(() => {
    const storedTheme = readStored(THEME_KEY, THEMES, 'dark');
    const storedAccent = readStored(ACCENT_KEY, ACCENTS, 'lime');
    setThemeState(storedTheme);
    setAccentState(storedAccent);
    // Re-apply in case the inline bootstrap script in app/layout.js didn't run.
    applyTheme(storedTheme);
    applyAccent(storedAccent);
  }, []);

  // Hydrate from /api/preferences once. Skip if user already toggled.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await apiFetch('/api/preferences');
        if (!alive || userTouchedRef.current) return;
        if (THEMES.includes(data?.theme) && data.theme !== readStored(THEME_KEY, THEMES, 'dark')) {
          setThemeState(data.theme);
          applyTheme(data.theme);
          writeStored(THEME_KEY, data.theme);
        }
        if (ACCENTS.includes(data?.accent) && data.accent !== readStored(ACCENT_KEY, ACCENTS, 'lime')) {
          setAccentState(data.accent);
          applyAccent(data.accent);
          writeStored(ACCENT_KEY, data.accent);
        }
      } catch {
        // fall back to stored / defaults
      }
    })();
    return () => { alive = false; };
  }, []);

  const setTheme = useCallback(async (v) => {
    userTouchedRef.current = true;
    setThemeState(v);
    applyTheme(v);
    writeStored(THEME_KEY, v);
    try {
      await apiFetch('/api/preferences', {
        method: 'PUT',
        body: JSON.stringify({ theme: v }),
      });
    } catch {
      // ignore — local state and storage already updated
    }
  }, []);

  const setAccent = useCallback(async (v) => {
    userTouchedRef.current = true;
    setAccentState(v);
    applyAccent(v);
    writeStored(ACCENT_KEY, v);
    try {
      await apiFetch('/api/preferences', {
        method: 'PUT',
        body: JSON.stringify({ accent: v }),
      });
    } catch {
      // ignore
    }
  }, []);

  return { theme, accent, setTheme, setAccent };
}

export default useTheme;
