'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Icon } from '@astryxdesign/core/Icon';
import { Banner } from '@astryxdesign/core/Banner';
import { Text } from '@astryxdesign/core/Text';
import PhoneFrame from '../../components/ui/PhoneFrame';
import AppHeader from '../../components/ui/AppHeader';
import Greeting from '../../components/ui/Greeting';
import Note from '../../components/ui/Note';
import EnergyWindowRow from '../../components/features/EnergyWindowRow';
import { EnergyWindowSkel, SkelStack } from '../../components/ui/Skeletons';
import { useEnergy } from '../../hooks/useEnergy';

const DEFAULT_WINDOWS = [
  { label: 'Morning peak',  startMin: 8 * 60,  endMin: 11 * 60, level: 3, type: 'focus',    note: 'Deep work' },
  { label: 'Mid-morning',   startMin: 11 * 60, endMin: 13 * 60, level: 2, type: 'work',     note: 'Meetings OK' },
  { label: 'Afternoon dip', startMin: 13 * 60, endMin: 15 * 60, level: 1, type: 'errand',   note: 'Admin / email' },
  { label: 'Second wind',   startMin: 15 * 60, endMin: 18 * 60, level: 2, type: 'work',     note: 'Collab' },
  { label: 'Evening',       startMin: 18 * 60, endMin: 22 * 60, level: 2, type: 'personal', note: 'Personal' },
];

export default function EnergyPage() {
  const { windows, hasInitialized, isLoading, loadError, reload, save } = useEnergy();
  const [draft, setDraft] = useState([]);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null); // { kind: 'ok'|'err', message }
  const toastTimer = useRef(null);
  const seededRef = useRef(false);

  // Seed from server response. If user has never initialized AND no windows exist,
  // silently persist defaults.
  useEffect(() => {
    // Wait for a real answer: after a failed load we don't know whether this
    // user has a map, so we must not seed (and save!) the defaults over it.
    if (isLoading || loadError) return;
    if (seededRef.current) return;

    if (windows && windows.length > 0) {
      setDraft(windows);
      seededRef.current = true;
      return;
    }

    // Empty windows — only seed defaults for first-time users.
    if (hasInitialized === false) {
      seededRef.current = true;
      setDraft(DEFAULT_WINDOWS);
      // Silent default-persist; ignore errors (the local draft stays for the user).
      save(DEFAULT_WINDOWS, { hasInitialized: true }).catch(() => {});
    } else {
      // hasInitialized is true and the user has 0 windows — respect that.
      seededRef.current = true;
      setDraft([]);
    }
  }, [isLoading, loadError, windows, hasInitialized, save]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const showToast = (kind, message, ms = 3000) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ kind, message });
    toastTimer.current = setTimeout(() => setToast(null), ms);
  };

  const updateAt = (i, updates) => {
    setDraft((prev) => prev.map((w, idx) => (idx === i ? { ...w, ...updates } : w)));
  };

  const handleSave = async () => {
    const backwards = draft.find((w) => !(w.endMin > w.startMin));
    if (backwards) {
      showToast('err', `“${backwards.label || 'Window'}” has to end after it starts`, 4000);
      return;
    }
    setSaving(true);
    try {
      await save(draft, { hasInitialized: true });
      showToast('ok', 'Saved');
    } catch (err) {
      const detail = err?.message ? ` (${err.message})` : '';
      showToast('err', `Couldn't save — try again${detail}`, 5000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PhoneFrame>
      <AppHeader
        left={<IconButton label="Back" icon={<Icon icon="chevronLeft" />} href="/settings" />}
        center={<Greeting day="Energy map" date="When you do your best work" />}
      />

      <div className="ss-bar">
        <Text as="p" type="supporting">
          The AI uses these to match tasks to your rhythm — focus work in peaks, admin in dips.
        </Text>
      </div>

      <div className="ss-fill">
        <div className="ss-scroll">
          {isLoading && draft.length === 0 ? (
            <SkelStack component={EnergyWindowSkel} count={4} />
          ) : loadError ? (
            <Banner
              status="error"
              title="Couldn’t load your energy map"
              endContent={<Button label="Try again" size="sm" onClick={reload} />}
            />
          ) : (
            <div className="ss-stack">
              {draft.map((w, i) => (
                <EnergyWindowRow
                  key={i}
                  window={w}
                  onChange={(updates) => updateAt(i, updates)}
                />
              ))}
            </div>
          )}
          <div style={{ height: toast ? 64 : 8 }} />
        </div>

        {toast ? (
          <Note
            kind={toast.kind === 'err' ? 'error' : 'info'}
            title={toast.message}
            onDismiss={() => setToast(null)}
          />
        ) : null}
      </div>

      <div className="ss-bar-actions">
        <Button
          variant="primary"
          size="lg"
          width="100%"
          label="Save energy map"
          icon={<Icon icon="check" />}
          onClick={handleSave}
          isLoading={saving}
          isDisabled={isLoading || !!loadError}
        />
      </div>
    </PhoneFrame>
  );
}
