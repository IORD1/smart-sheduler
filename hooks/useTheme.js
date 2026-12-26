'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { apiFetch } from '../lib/userId';

// The app is black, white and grey (the Astryx neutral theme). `theme` picks
// the dark or light version of it. `accent` picks the one highlight colour,
// which is only used for special items: AI actions, newly planned tasks.
const THEMES = ['dark', 'light'];
const ACCENTS = ['lime', 'sky', 'rose', 'amber'];

// The stored accent names predate the redesign; each maps to an Astryx hue.
// Components take the hue as a prop (Badge variant, Icon color); plain CSS
// reads it through the --hl-* variables in styles/app.css.
export const ACCENT_HUES = { lime: 'green', sky: 'blue', rose: 'pink', amber: 'orange' };

const THEME_KEY = 'smart_sheduler_theme';
const ACCENT_KEY = 'smart_sheduler_accent';
// 'on' or absent. The mock iPhone status bar is a screenshot aid, so it is
// kept on this device only and never sent to /api/preferences.
const STATUS_BAR_KEY = 'smart_sheduler_status_bar';

// Page colour of the neutral theme, for the browser's own chrome.
const PAGE_COLOR = { dark: '#1b1b1b', light: '#f1f1f1' };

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

function applyAccent(accent) {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.accent = accent;
}

function readStatusBar() {
  if (typeof window === 'undefined') return false;
  try { return window.localStorage.getItem(STATUS_BAR_KEY) === 'on'; } catch { return false; }
}

// styles/app.css shows .ss-statusbar only under <html data-statusbar="on">.
function applyStatusBar(on) {
  if (typeof document === 'undefined') return;
  if (on) document.documentElement.dataset.statusbar = 'on';
  else delete document.documentElement.dataset.statusbar;
}

// <html data-theme> itself is kept in step by the Astryx <Theme> in
// app/providers.js; this only updates the colour the browser paints its
// toolbar / status bar with.
function applyPageColor(theme) {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', PAGE_COLOR[theme] || PAGE_COLOR.dark);
}

const AppearanceContext = createContext(null);

// One shared copy of the appearance settings for the whole app. (They used to
// live in each component that called useTheme(); the theme provider and the
// Settings screen have to agree, so the state sits here instead.)
export function AppearanceProvider({ children }) {
  // Start from the same defaults the server rendered with and pick up the
  // stored choice right after mount. Reading localStorage for the *initial*
  // state makes the first client render disagree with the server's HTML, and
  // React keeps the server's markup.
  const [theme, setThemeState] = useState('dark');
  const [accent, setAccentState] = useState('lime');
  const [statusBar, setStatusBarState] = useState(false);
  // False until the stored choice has been read (see app/providers.js).
  const [ready, setReady] = useState(false);
  const userTouchedRef = useRef(false);

  useBeforePaint(() => {
    const storedTheme = readStored(THEME_KEY, THEMES, 'dark');
    const storedAccent = readStored(ACCENT_KEY, ACCENTS, 'lime');
    const storedStatusBar = readStatusBar();
    setThemeState(storedTheme);
    setAccentState(storedAccent);
    setStatusBarState(storedStatusBar);
    setReady(true);
    // Re-apply in case the inline bootstrap script in app/layout.js didn't run.
    applyAccent(storedAccent);
    applyStatusBar(storedStatusBar);
    applyPageColor(storedTheme);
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
          applyPageColor(data.theme);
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
    if (!THEMES.includes(v)) return;
    userTouchedRef.current = true;
    setThemeState(v);
    applyPageColor(v);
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
    if (!ACCENTS.includes(v)) return;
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

  const setStatusBar = useCallback((on) => {
    const next = !!on;
    setStatusBarState(next);
    applyStatusBar(next);
    try {
      if (next) window.localStorage.setItem(STATUS_BAR_KEY, 'on');
      else window.localStorage.removeItem(STATUS_BAR_KEY);
    } catch {
      // ignore — it still applies until the page is reloaded
    }
  }, []);

  const value = useMemo(
    () => ({
      theme, accent, hue: ACCENT_HUES[accent], ready, statusBar,
      setTheme, setAccent, setStatusBar,
    }),
    [theme, accent, ready, statusBar, setTheme, setAccent, setStatusBar]
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useTheme() {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('useTheme() needs <AppearanceProvider> above it (see app/providers.js)');
  return value;
}

export default useTheme;
