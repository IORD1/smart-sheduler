'use client';

import { Plus } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { parseTodo } from '../../lib/parseTodo';

const TEMPLATES = [
  { label: 'Lunch', text: 'Lunch @45m #meal' },
  { label: 'Gym', text: 'Gym session @1h #health' },
  { label: 'Focus', text: 'Deep work @90m #focus !' },
  { label: 'Coffee', text: 'Coffee break @15m #personal' },
  { label: 'Errand', text: 'Run errand @30m #errand' },
  { label: 'Call', text: 'Catch-up call @30m #social' },
];

export default function QuickAdd({ onPick, onAdd }) {
  const handleClick = (text) => {
    if (onAdd) {
      onAdd(parseTodo(text));
    } else if (onPick) {
      onPick(text);
    }
  };
  return (
    <div className="ss-quickadd">
      {TEMPLATES.map((t) => (
        <Button
          key={t.label}
          label={t.label}
          size="sm"
          icon={<Icon icon={Plus} />}
          onClick={() => handleClick(t.text)}
        />
      ))}
    </div>
  );
}
