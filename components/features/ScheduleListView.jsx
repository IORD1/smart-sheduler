import { Fragment } from 'react';
import EventRow from './EventRow';
import ScheduleEmpty from './ScheduleEmpty';
import { tToMin, formatDuration } from '../../lib/time';
import { computeScheduleGaps } from '../../lib/scheduleGaps';

function GapRow({ durMin }) {
  return (
    <div
      style={{
        border: '1px dashed var(--hairline-strong)',
        borderRadius: 10,
        padding: '8px 12px',
        textAlign: 'center',
        fontSize: 10,
        color: 'var(--fg-2)',
        fontFamily: 'var(--font-mono)',
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
      }}
    >
      free · {formatDuration(durMin)}
    </div>
  );
}

export default function ScheduleListView({ events = [], onEventClick }) {
  if (events.length === 0) return <ScheduleEmpty />;

  const sorted = [...events].sort(
    (a, b) => tToMin(a.start) - tToMin(b.start)
  );
  // Each gap says which event (by position in `sorted`) it follows.
  const gapByIndex = new Map(
    computeScheduleGaps(sorted).map((g) => [g.afterIndex, g])
  );

  return (
    <div className="ss-scroll" style={{ flex: 1, padding: '0 16px', minHeight: 0 }}>
      <div className="ss-stack ss-stack-tight">
        {sorted.map((ev, i) => {
          const gap = gapByIndex.get(i);
          return (
            <Fragment key={ev.id}>
              <EventRow
                ev={ev}
                onClick={onEventClick && ev.htmlLink ? onEventClick : undefined}
              />
              {gap ? <GapRow durMin={gap.durMin} /> : null}
            </Fragment>
          );
        })}
      </div>
      <div style={{ height: 16 }} />
    </div>
  );
}
