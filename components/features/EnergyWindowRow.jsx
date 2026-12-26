'use client';

import { Card } from '@astryxdesign/core/Card';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TimeInput } from '@astryxdesign/core/TimeInput';
import { Selector } from '@astryxdesign/core/Selector';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { VStack } from '@astryxdesign/core/VStack';
import { CATEGORIES, CATEGORY_KEYS } from '../../lib/categories';
import { minToShort, hhmmToMin } from '../../lib/time';

const LEVELS = [
  { value: '1', label: 'Dip' },
  { value: '2', label: 'Steady' },
  { value: '3', label: 'Peak' },
];

const TYPE_OPTIONS = CATEGORY_KEYS.map((key) => ({ value: key, label: CATEGORIES[key].label }));

// One window of the day: what to call it, when it is, how much energy there
// is in it, and what kind of work suits it.
export default function EnergyWindowRow({ window: w, onChange }) {
  const update = (patch) => {
    if (!onChange) return;
    onChange({ ...w, ...patch });
  };

  const onTimeChange = (key, value) => {
    const min = value ? hhmmToMin(value) : null;
    if (min == null) return;
    update({ [key]: min });
  };

  return (
    <Card padding={3}>
      <VStack gap={2}>
        <TextInput
          label="Window label"
          isLabelHidden
          placeholder="Label"
          value={w.label || ''}
          onChange={(value) => update({ label: value })}
        />
        <div className="ss-energy-times">
          <TimeInput
            label="Start time"
            isLabelHidden
            value={typeof w.startMin === 'number' ? minToShort(w.startMin) : undefined}
            onChange={(value) => onTimeChange('startMin', value)}
          />
          <span className="ss-dash">–</span>
          <TimeInput
            label="End time"
            isLabelHidden
            value={typeof w.endMin === 'number' ? minToShort(w.endMin) : undefined}
            onChange={(value) => onTimeChange('endMin', value)}
          />
        </div>
        <SegmentedControl
          label="Energy level"
          layout="fill"
          value={String(w.level)}
          onChange={(value) => update({ level: Number(value) })}
        >
          {LEVELS.map((l) => (
            <SegmentedControlItem key={l.value} value={l.value} label={l.label} />
          ))}
        </SegmentedControl>
        <div className="ss-energy-times">
          <Selector
            label="Window type"
            isLabelHidden
            options={TYPE_OPTIONS}
            value={w.type || 'personal'}
            onChange={(value) => value && update({ type: value })}
          />
          <TextInput
            label="Window note"
            isLabelHidden
            placeholder="Note"
            value={w.note || ''}
            onChange={(value) => update({ note: value })}
          />
        </div>
      </VStack>
    </Card>
  );
}
