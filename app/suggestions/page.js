'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '@astryxdesign/core/Icon';
import { Banner } from '@astryxdesign/core/Banner';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import PhoneFrame from '../../components/ui/PhoneFrame';
import AppHeader from '../../components/ui/AppHeader';
import Greeting from '../../components/ui/Greeting';
import Note from '../../components/ui/Note';
import SuggestionCard from '../../components/features/SuggestionCard';
import { SuggestionCardSkel, SkelStack } from '../../components/ui/Skeletons';
import { apiFetch } from '../../lib/userId';
import { splitCalendarEvents } from '../../lib/calendarEvents';
import { useGoogleAuth } from '../../hooks/useGoogleAuth';
import { listEventsTodayFromCalendars } from '../../services/googleCalendar';

// Map a suggestion id to a dispatch kind. Suggestions emitted by lib/suggestions.js
// use prefixes `gap-`, `recur-`, `dur-`. We also accept the spec-named prefixes
// `recurring-`, `duration-`, `cluster-` for forward-compat.
function dispatchKind(id) {
  if (!id || typeof id !== 'string') return null;
  if (id.startsWith('gap-') || id.startsWith('cluster-')) return 'navigate-tasks';
  if (id.startsWith('recur-') || id.startsWith('recurring-')) return 'dismiss-noted';
  if (id.startsWith('dur-') || id.startsWith('duration-')) return 'dismiss-noted';
  return null;
}

export default function SuggestionsPage() {
  const router = useRouter();
  const { ready, token } = useGoogleAuth();
  const [suggestions, setSuggestions] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const toastTimer = useRef(null);
  // Local mirror of the user's persisted dismissed list, so we never re-add an id.
  const dismissedRef = useRef([]);

  // Fetches the suggestions. When the calendar is readable, today's events go
  // along so the gap card describes a real gap that is still ahead.
  const fetchSuggestions = async (canReadCalendar) => {
    const prefs = await apiFetch('/api/preferences').catch(() => ({}));
    dismissedRef.current = Array.isArray(prefs?.dismissedSuggestions)
      ? prefs.dismissedSuggestions
      : [];

    let context = {};
    if (canReadCalendar) {
      try {
        const raw = await listEventsTodayFromCalendars([
          'primary',
          ...(Array.isArray(prefs?.selectedCalendarIds) ? prefs.selectedCalendarIds : []),
        ]);
        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        context = {
          events: splitCalendarEvents(raw, now).timed.map(({ start, end }) => ({ start, end })),
          nowMin: now.getHours() * 60 + now.getMinutes(),
          day: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
        };
      } catch {
        // Calendar unavailable — the cards that don't need it still work.
      }
    }

    const data = await apiFetch('/api/suggestions', {
      method: 'POST',
      body: JSON.stringify(context),
    });
    return Array.isArray(data) ? data : data?.suggestions || [];
  };

  // Initial load. Wait briefly for Google sign-in to settle so the first paint
  // can include the calendar; if it never does, load without it.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const list = await fetchSuggestions(ready && !!token);
        if (cancelled) return;
        setSuggestions(list);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        const msg = err?.message || 'Failed to load';
        setSuggestions((prev) => prev ?? []);
        setError(msg);
        showToast(`Couldn't load suggestions — ${msg}`, 5000);
      }
    };
    if (ready) {
      load();
      return () => {
        cancelled = true;
      };
    }
    const timer = setTimeout(load, 2500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, token]);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      setSuggestions(await fetchSuggestions(ready && !!token));
      setError(null);
    } catch (err) {
      const msg = err?.message || 'Failed to load';
      setError(msg);
      showToast(`Couldn't refresh suggestions — ${msg}`, 4000);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const showToast = (message, ms = 3000) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  };

  // Persist a dismissal to /api/preferences. Optimistic removal happens at call site.
  // Returns a Promise that rejects on failure so the caller can roll back.
  const persistDismiss = async (id) => {
    if (dismissedRef.current.includes(id)) return; // already persisted, no-op
    const next = [...dismissedRef.current, id];
    const prevDismissed = dismissedRef.current;
    dismissedRef.current = next;
    try {
      await apiFetch('/api/preferences', {
        method: 'PUT',
        body: JSON.stringify({ dismissedSuggestions: next }),
      });
    } catch (err) {
      dismissedRef.current = prevDismissed;
      throw err;
    }
  };

  const handleDismiss = async (s) => {
    const prev = suggestions || [];
    setSuggestions(prev.filter((x) => x.id !== s.id));
    try {
      await persistDismiss(s.id);
    } catch (err) {
      // Roll back the local removal.
      setSuggestions(prev);
      showToast(`Couldn't dismiss — ${err?.message || 'try again'}`, 4000);
    }
  };

  const handleAct = async (s) => {
    const kind = dispatchKind(s.id);
    if (!kind) return;

    if (kind === 'navigate-tasks') {
      router.push('/tasks');
      return;
    }

    if (kind === 'dismiss-noted') {
      const prev = suggestions || [];
      setSuggestions(prev.filter((x) => x.id !== s.id));
      try {
        await persistDismiss(s.id);
        showToast("Noted — we'll suggest this less often");
      } catch (err) {
        setSuggestions(prev);
        showToast(`Couldn't save — ${err?.message || 'try again'}`, 4000);
      }
    }
  };

  const count = suggestions?.length ?? 0;
  const dateLabel =
    suggestions === null
      ? 'Loading…'
      : count === 0
        ? 'No ideas right now'
        : `${count} ${count === 1 ? 'idea' : 'ideas'} for today`;

  return (
    <PhoneFrame>
      <AppHeader
        left={<IconButton label="Back" icon={<Icon icon="chevronLeft" />} href="/settings" />}
        center={<Greeting day="Suggestions" date={dateLabel} />}
        right={
          <IconButton
            label="Refresh suggestions"
            icon={<Icon icon={RefreshCw} />}
            onClick={handleRefresh}
            isDisabled={isRefreshing || suggestions === null}
          />
        }
      />

      <div className="ss-scroll">
        {suggestions === null ? (
          <SkelStack component={SuggestionCardSkel} count={3} />
        ) : (
          <div className="ss-stack ss-stack-loose">
            {error && suggestions.length > 0 ? (
              <Banner status="warning" title="Showing cached suggestions — couldn’t refresh." />
            ) : null}
            {suggestions.map((s) => (
              <SuggestionCard
                key={s.id}
                suggestion={s}
                onDismiss={handleDismiss}
                onAct={handleAct}
                showAct={Boolean(dispatchKind(s.id))}
              />
            ))}
            {suggestions.length === 0 ? (
              error ? (
                <Banner status="error" title="Couldn’t load suggestions" />
              ) : (
                <EmptyState
                  isCompact
                  title="No suggestions right now"
                  description="Ideas show up here as your day fills in."
                />
              )
            ) : null}
          </div>
        )}
        <div style={{ height: 16 }} />
      </div>

      {toast ? <Note title={toast} onDismiss={() => setToast(null)} /> : null}
    </PhoneFrame>
  );
}
