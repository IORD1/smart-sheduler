'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { init, subscribe, getState, signIn, signOut, getUserEmail } from '../services/googleCalendar';

const serverSnapshot = { ready: false, token: null, expiresIn: null, email: null, error: null };

export function useGoogleAuth() {
  const state = useSyncExternalStore(
    subscribe,
    getState,
    () => serverSnapshot,
  );
  useEffect(() => {
    // A failure isn't lost: it is kept in the auth state as `error`, and the
    // sign-in screen shows it.
    init().catch(() => {});
  }, []);
  useEffect(() => {
    if (state.ready && state.token && !state.email) {
      getUserEmail().catch(() => {});
    }
  }, [state.ready, state.token, state.email]);
  return { ...state, signIn, signOut };
}
