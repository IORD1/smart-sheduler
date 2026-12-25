'use client';

import { useEffect, useState } from 'react';

// With no `date` prop this shows today's date. That is worked out after mount,
// never during render: these screens are prerendered at build time, so a date
// rendered on the server is the *build* day and would not match the browser's
// (a hydration mismatch on every day but that one).
export default function Greeting({ day = 'TODAY', date }) {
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
      <div className="day">{day}</div>
      {/* non-breaking space keeps the header height stable until the date is known */}
      <div className="date">{text || '\u00A0'}</div>
    </div>
  );
}
