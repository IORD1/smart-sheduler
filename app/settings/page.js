'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Moon, Sparkles, Sun, Zap } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '@astryxdesign/core/Icon';
import { Card } from '@astryxdesign/core/Card';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { List, ListItem } from '@astryxdesign/core/List';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import PhoneFrame from '../../components/ui/PhoneFrame';
import AppHeader from '../../components/ui/AppHeader';
import Greeting from '../../components/ui/Greeting';
import Note from '../../components/ui/Note';
import { RowSkel, SkelStack } from '../../components/ui/Skeletons';
import { useTheme, ACCENT_HUES } from '../../hooks/useTheme';
import { useGoogleAuth } from '../../hooks/useGoogleAuth';
import { listCalendars } from '../../services/googleCalendar';
import { apiFetch } from '../../lib/userId';

const THEME_OPTIONS = [
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'light', label: 'Light', icon: Sun },
];

// The stored names are from before the redesign; each one is now an Astryx hue.
const ACCENT_OPTIONS = [
  { value: 'lime', label: 'Green' },
  { value: 'sky', label: 'Blue' },
  { value: 'rose', label: 'Pink' },
  { value: 'amber', label: 'Orange' },
];

function GroupLabel({ children }) {
  return (
    <Text as="h2" type="supporting" weight="semibold" className="ss-eyebrow">
      {children}
    </Text>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { theme, accent, statusBar, setTheme, setAccent, setStatusBar } = useTheme();
  const { signOut, email, ready, token } = useGoogleAuth();
  const [calendars, setCalendars] = useState(null); // null=loading, []=loaded
  const [selectedIds, setSelectedIds] = useState([]);
  const [calError, setCalError] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  useEffect(() => {
    if (!ready || !token) return;
    let cancelled = false;
    (async () => {
      try {
        const [cals, prefs] = await Promise.all([
          listCalendars(),
          apiFetch('/api/preferences').catch(() => ({})),
        ]);
        if (cancelled) return;
        setCalendars(cals || []);
        setSelectedIds(
          Array.isArray(prefs?.selectedCalendarIds) ? prefs.selectedCalendarIds : []
        );
      } catch (err) {
        if (!cancelled) {
          setCalendars([]);
          setCalError(err?.message || 'Could not load calendars');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, token]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const showToast = (msg, ms = 3000) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  };

  const toggleCalendar = async (id, checked) => {
    const prev = selectedIds;
    const next = checked
      ? Array.from(new Set([...prev, id]))
      : prev.filter((x) => x !== id);
    setSelectedIds(next);
    try {
      await apiFetch('/api/preferences', {
        method: 'PUT',
        body: JSON.stringify({ selectedCalendarIds: next }),
      });
    } catch (err) {
      setSelectedIds(prev);
      showToast(`Couldn't save — ${err?.message || 'try again'}`, 4000);
    }
  };

  const signedIn = ready && !!token;

  const handleSignOut = () => {
    try {
      signOut();
    } catch (err) {
      console.error('signOut failed', err);
    }
    router.push('/');
  };

  return (
    <PhoneFrame>
      <AppHeader
        left={<IconButton label="Back" icon={<Icon icon="chevronLeft" />} href="/schedule" />}
        center={<Greeting day="Settings" date="Personalize your scheduler" />}
      />

      <div className="ss-scroll">
        <VStack gap={3}>
          {/* Appearance */}
          <Card padding={3}>
            <VStack gap={3}>
              <VStack gap={2}>
                <GroupLabel>Theme</GroupLabel>
                <SegmentedControl value={theme} onChange={setTheme} label="Theme" layout="fill">
                  {THEME_OPTIONS.map((o) => (
                    <SegmentedControlItem
                      key={o.value}
                      value={o.value}
                      label={o.label}
                      icon={<Icon icon={o.icon} />}
                    />
                  ))}
                </SegmentedControl>
              </VStack>
              <VStack gap={2}>
                <GroupLabel>Highlight colour</GroupLabel>
                <SegmentedControl
                  value={accent}
                  onChange={setAccent}
                  label="Highlight colour"
                  layout="fill"
                >
                  {ACCENT_OPTIONS.map((o) => (
                    // Four names don't fit side by side on a phone, so each
                    // choice shows its colour and keeps the name for screen readers.
                    <SegmentedControlItem
                      key={o.value}
                      value={o.value}
                      label={o.label}
                      isLabelHidden
                      icon={<span className="ss-swatch" data-hue={ACCENT_HUES[o.value]} />}
                    />
                  ))}
                </SegmentedControl>
                <Text type="supporting">
                  The app is black, white and grey. This one colour marks AI actions and newly
                  planned tasks.
                </Text>
              </VStack>
            </VStack>
          </Card>

          {/* More */}
          <Card padding={3}>
            <VStack gap={1}>
              <GroupLabel>More</GroupLabel>
              <List hasDividers edge="outset">
                <ListItem
                  href="/energy"
                  label="Energy Map"
                  description="When you do your best work"
                  startContent={<Icon icon={Zap} color="secondary" />}
                  endContent={<Icon icon="chevronRight" color="secondary" />}
                />
                <ListItem
                  href="/suggestions"
                  label="Smart Suggestions"
                  description="AI ideas for your day"
                  startContent={<Icon icon={Sparkles} color="secondary" />}
                  endContent={<Icon icon="chevronRight" color="secondary" />}
                />
              </List>
            </VStack>
          </Card>

          {/* Calendars */}
          {ready && token ? (
            <Card padding={3}>
              <VStack gap={3}>
                <VStack gap={1}>
                  <GroupLabel>Calendars</GroupLabel>
                  <Text type="supporting">
                    Pick which calendars feed into your schedule and the AI plan.
                  </Text>
                </VStack>
                {calendars === null ? (
                  <SkelStack component={RowSkel} count={3} />
                ) : calendars.length === 0 ? (
                  <Text type="supporting">{calError || 'No calendars found.'}</Text>
                ) : (
                  <VStack gap={3}>
                    {calendars.map((c) => (
                      <Switch
                        key={c.id}
                        label={c.summary}
                        description={c.primary ? 'Always included' : undefined}
                        // The dot is the calendar's own colour in Google Calendar.
                        labelIcon={
                          <span
                            className="ss-swatch"
                            style={c.backgroundColor ? { background: c.backgroundColor } : undefined}
                          />
                        }
                        value={c.primary || selectedIds.includes(c.id)}
                        isDisabled={c.primary}
                        onChange={(checked) => !c.primary && toggleCalendar(c.id, checked)}
                        labelPosition="start"
                        labelSpacing="spread"
                        width="100%"
                      />
                    ))}
                  </VStack>
                )}
              </VStack>
            </Card>
          ) : null}

          {/* Screenshots */}
          <Card padding={3}>
            <VStack gap={3}>
              <GroupLabel>Screenshots</GroupLabel>
              <Switch
                label="iPhone status bar"
                description="Adds a mock 9:41, signal, Wi-Fi and battery along the top, for mockup screenshots. Only on this device."
                value={statusBar}
                onChange={setStatusBar}
                labelPosition="start"
                labelSpacing="spread"
                width="100%"
              />
            </VStack>
          </Card>

          {/* Account */}
          <Card padding={3}>
            <VStack gap={3}>
              <GroupLabel>Account</GroupLabel>
              {ready && token ? <Text maxLines={1}>{email || 'Signed in'}</Text> : null}
              {signedIn || !ready ? (
                <Button
                  width="100%"
                  label="Sign out"
                  onClick={handleSignOut}
                  isDisabled={!ready}
                />
              ) : (
                <Button width="100%" label="Sign in with Google" href="/" />
              )}
            </VStack>
          </Card>
        </VStack>
        <div style={{ height: 16 }} />
      </div>

      {/* Anchored to the phone screen like the other notes. */}
      {toast ? <Note kind="error" title={toast} onDismiss={() => setToast(null)} /> : null}
    </PhoneFrame>
  );
}
