'use client';

import { useEffect, useState } from 'react';
import { Text } from '@astryxdesign/core/Text';

// The screen title: a small label over the title itself.
//
// With no `date` prop this shows today's date. That is worked out after mount,
// never during render: these screens are prerendered at build time, so a date
// rendered on the server is the *build* day and would not match the browser's
// (a hydration mismatch on every day but that one).
//
// `isHighlighted` puts the label in the highlight colour (the AI screens).
export default function Greeting({ day = 'TODAY', date, isHighlighted = false }) {
  const [today, setToday] = useState('');
  useEffect(() => {
    if (date !== undefined) return;
    setToday(
      new Date().toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
    );
  }, [date]);
  const text = date !== undefined ? date : today;
  return (
    <div className="ss-greeting">
      <Text
        type="supporting"
        color={isHighlighted ? 'inherit' : 'secondary'}
        weight="medium"
        className={isHighlighted ? 'ss-eyebrow ss-hl-text' : 'ss-eyebrow'}
      >
        {day}
      </Text>
      {/* non-breaking space keeps the header height stable until the date is known */}
      <Text as="h1" type="large" weight="semibold" maxLines={1}>
        {text || '\u00A0'}
      </Text>
    </div>
  );
}
