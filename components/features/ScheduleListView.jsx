import { Fragment } from 'react';
import EventRow from './EventRow';
import GapRow from './GapRow';
import ScheduleEmpty from './ScheduleEmpty';
import { tToMin } from '../../lib/time';
import { computeScheduleGaps } from '../../lib/scheduleGaps';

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
    <div className="ss-scroll">
      <div className="ss-stack">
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
