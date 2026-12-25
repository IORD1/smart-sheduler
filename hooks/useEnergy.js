'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/userId';

export function useEnergy() {
  const [windows, setWindows] = useState([]);
  // null = not known yet (still loading, or the load failed).
  const [hasInitialized, setHasInitialized] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setIsLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const data = await apiFetch('/api/energy');
        if (!alive) return;
        setWindows(Array.isArray(data?.windows) ? data.windows : []);
        setHasInitialized(data?.hasInitialized === true);
      } catch (err) {
        // A failed load must not look like "this user has no energy map yet":
        // the page seeds and saves the defaults for a first-time user, which
        // would overwrite a map that simply failed to load.
        if (alive) setLoadError(err);
      } finally {
        if (alive) setIsLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  // Save returns a Promise that resolves to {ok: true} or rejects with the error.
  const save = useCallback(async (next, opts = {}) => {
    const arr = Array.isArray(next) ? next : [];
    const prev = windows;
    setWindows(arr);
    try {
      const body = { windows: arr };
      if (Object.prototype.hasOwnProperty.call(opts, 'hasInitialized')) {
        body.hasInitialized = opts.hasInitialized === true;
      }
      await apiFetch('/api/energy', {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      if (Object.prototype.hasOwnProperty.call(opts, 'hasInitialized')) {
        setHasInitialized(opts.hasInitialized === true);
      }
      return { ok: true };
    } catch (err) {
      // Roll back optimistic update so the caller can re-try cleanly.
      setWindows(prev);
      throw err;
    }
  }, [windows]);

  return { windows, hasInitialized, isLoading, loadError, reload, save };
}

export default useEnergy;
