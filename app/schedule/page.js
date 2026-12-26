'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Layers, List, Sparkles, User } from 'lucide-react';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '@astryxdesign/core/Icon';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import PhoneFrame from '../../components/ui/PhoneFrame';
import AppHeader from '../../components/ui/AppHeader';
import Greeting from '../../components/ui/Greeting';
import NavTabs from '../../components/ui/NavTabs';
import ScheduleListView from '../../components/features/ScheduleListView';
import ScheduleTimelineView from '../../components/features/ScheduleTimelineView';
import ScheduleHybridView from '../../components/features/ScheduleHybridView';
import { RowSkel, SkelStack } from '../../components/ui/Skeletons';
import { useGoogleAuth } from '../../hooks/useGoogleAuth';
import { listEventsTodayFromCalendars } from '../../services/googleCalendar';
import { splitCalendarEvents } from '../../lib/calendarEvents';
import { apiFetch } from '../../lib/userId';

const VIEW_OPTIONS = [
  { v: 'list', label: 'List', icon: List },
  { v: 'timeline', label: 'Timeline', icon: 'clock' },
  { v: 'hybrid', label: 'Hybrid', icon: Layers },
];

const VIEW_INDEX = { list: 0, timeline: 1, hybrid: 2 };

function computeTodayLabels() {
  const now = new Date();
  const day = now
    .toLocaleDateString('en-US', { weekday: 'long' })
    .toUpperCase();
  const date = now.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });
  return { day, date };
}

export default function SchedulePage() {
  const router = useRouter();
  const { ready, token } = useGoogleAuth();
  const [view, setView] = useState('list');
  const [events, setEvents] = useState([]);
  const [allDayEvents, setAllDayEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [todayLabels, setTodayLabels] = useState(null);

  useEffect(() => {
    setTodayLabels(computeTodayLabels());
  }, []);

  const carouselRef = useRef(null);
  const slideRefs = useRef([null, null, null]);
  // Mirrors `view` so effects can read the latest value without re-subscribing.
  const viewRef = useRef('list');
  const putTimerRef = useRef(null);

  // Load preferences (saved view + selected calendars) and events together,
  // so we know which calendars to fetch before hitting the GCal API.
  useEffect(() => {
    if (!ready) return;
    if (!token) {
      router.push('/');
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      let calendarIds = ['primary'];
      let initialView = 'list';
      try {
        const data = await apiFetch('/api/preferences');
        if (data && typeof data === 'object') {
          if (data.scheduleView && VIEW_INDEX[data.scheduleView] !== undefined) {
            initialView = data.scheduleView;
          }
          if (Array.isArray(data.selectedCalendarIds)) {
            calendarIds = ['primary', ...data.selectedCalendarIds];
          }
        }
      } catch {
        // fall back to defaults
      }
      if (cancelled) return;

      viewRef.current = initialView;
      setView(initialView);

      try {
        const items = await listEventsTodayFromCalendars(calendarIds);
        if (cancelled) return;
        const { timed, allDay } = splitCalendarEvents(items);
        setEvents(timed);
        setAllDayEvents(allDay);
      } catch (err) {
        console.error('failed to list events', err);
        if (!cancelled) {
          setEvents([]);
          setAllDayEvents([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, token, router]);

  // Open the carousel on the saved slide. It only exists once loading has
  // finished (the skeleton renders in its place until then), so this has to
  // happen when it mounts — not when the preference arrives. Doing it before
  // paint also means the observer below first sees the restored slide rather
  // than "list", which it would otherwise save over the user's choice.
  useLayoutEffect(() => {
    if (loading) return;
    const root = carouselRef.current;
    if (!root) return;
    root.scrollLeft = (VIEW_INDEX[viewRef.current] ?? 0) * root.clientWidth;
  }, [loading]);

  // IntersectionObserver — tracks which slide is most visible.
  useEffect(() => {
    const root = carouselRef.current;
    if (!root) return;
    const slides = slideRefs.current.filter(Boolean);
    if (slides.length === 0) return;

    const visibility = new Map();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibility.set(entry.target, entry.intersectionRatio);
        }
        // Pick the most-visible slide.
        let bestIdx = -1;
        let bestRatio = 0;
        slides.forEach((el, i) => {
          const r = visibility.get(el) ?? 0;
          if (r > bestRatio) {
            bestRatio = r;
            bestIdx = i;
          }
        });
        if (bestIdx === -1 || bestRatio < 0.5) return;
        const nextView = VIEW_OPTIONS[bestIdx].v;
        if (nextView === viewRef.current) return;
        viewRef.current = nextView;
        setView(nextView);
        // The slide changed, so remember it (debounced — a tap-to-jump from
        // list to hybrid passes over timeline on the way).
        if (putTimerRef.current) clearTimeout(putTimerRef.current);
        putTimerRef.current = setTimeout(() => {
          apiFetch('/api/preferences', {
            method: 'PUT',
            body: JSON.stringify({ scheduleView: nextView }),
          }).catch(() => {});
        }, 300);
      },
      { root, threshold: [0.25, 0.5, 0.75, 1] }
    );

    slides.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      if (putTimerRef.current) clearTimeout(putTimerRef.current);
    };
  }, [loading]);

  const handleEventClick = (ev) => {
    if (ev?.htmlLink && typeof window !== 'undefined') {
      window.open(ev.htmlLink, '_blank', 'noopener,noreferrer');
    }
  };

  // Tap-to-jump from the segmented control.
  const jumpTo = (v) => {
    const root = carouselRef.current;
    if (!root) return;
    // Scroll the carousel itself; scrollIntoView can also move the page.
    root.scrollTo({ left: VIEW_INDEX[v] * root.clientWidth, behavior: 'smooth' });
  };

  return (
    <PhoneFrame>
      <AppHeader
        left={<IconButton label="Settings" icon={<Icon icon={User} />} href="/settings" />}
        center={
          <Greeting
            day={todayLabels?.day || 'TODAY'}
            date={todayLabels?.date ?? ''}
          />
        }
        right={
          <IconButton
            label="AI preview"
            icon={<Icon icon={Sparkles} className="ss-hl-icon" />}
            href="/preview"
          />
        }
      />
      <NavTabs current="schedule" />
      <div className="ss-toolbar">
        {/* Tap to jump; swiping the views sideways moves it too. */}
        <SegmentedControl value={view} onChange={jumpTo} label="Schedule view" size="sm">
          {VIEW_OPTIONS.map((o) => (
            <SegmentedControlItem
              key={o.v}
              value={o.v}
              label={o.label}
              icon={<Icon icon={o.icon} size="sm" />}
            />
          ))}
        </SegmentedControl>
        <Text type="supporting" hasTabularNumbers>
          {events.length} {events.length === 1 ? 'block' : 'blocks'}
        </Text>
      </div>
      {allDayEvents.length > 0 ? (
        <div className="ss-bar">
          <Card padding={2} variant="muted">
            <div className="ss-allday">
              <Text type="supporting" weight="semibold" className="ss-eyebrow">
                All day
              </Text>
              <div className="ss-allday-list">
                {allDayEvents.map((ev) => (
                  <Text key={ev.id} type="supporting" color="primary" hasTruncateTooltip>
                    {ev.title}
                  </Text>
                ))}
              </div>
            </div>
          </Card>
        </div>
      ) : null}
      {loading ? (
        <div className="ss-scroll">
          <SkelStack component={RowSkel} count={5} />
        </div>
      ) : (
        <div ref={carouselRef} className="ss-carousel">
          <div
            ref={(el) => {
              slideRefs.current[0] = el;
            }}
            className="ss-slide"
          >
            <ScheduleListView events={events} onEventClick={handleEventClick} />
          </div>
          <div
            ref={(el) => {
              slideRefs.current[1] = el;
            }}
            className="ss-slide"
          >
            <ScheduleTimelineView events={events} onEventClick={handleEventClick} />
          </div>
          <div
            ref={(el) => {
              slideRefs.current[2] = el;
            }}
            className="ss-slide"
          >
            <ScheduleHybridView events={events} onEventClick={handleEventClick} />
          </div>
        </div>
      )}
    </PhoneFrame>
  );
}
