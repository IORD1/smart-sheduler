import { Fragment } from 'react';
import EventRow from './EventRow';
import GapRow from './GapRow';
import ScheduleEmpty from './ScheduleEmpty';
import { tToMin, durMin } from '../../lib/time';
import { computeScheduleGaps } from '../../lib/scheduleGaps';
import { computeDayRange, DAY_START_MIN, DAY_END_MIN } from '../../lib/timelineLayout';

// Height of the mini-timeline rail, in px, whatever span of the day it covers.
const RAIL_HEIGHT = 420;

export default function ScheduleHybridView({
  events = [],
  dayStart: defaultDayStart = DAY_START_MIN,
  dayEnd: defaultDayEnd = DAY_END_MIN,
  onEventClick,
}) {
  if (events.length === 0) return <ScheduleEmpty />;

  // Stretch the rail when something sits outside the default 8:00–22:00.
  const { dayStart, dayEnd } = computeDayRange(events, defaultDayStart, defaultDayEnd);
  const totalMin = dayEnd - dayStart;
  const px = (m) => (m * RAIL_HEIGHT) / totalMin;
  const labelCount = Math.floor(totalMin / 120) + 1;

  const sorted = [...events].sort(
    (a, b) => tToMin(a.start) - tToMin(b.start)
  );
  // Each gap says which event (by position in `sorted`) it follows.
  const gapByIndex = new Map(
    computeScheduleGaps(sorted).map((g) => [g.afterIndex, g])
  );

  return (
    <div className="ss-hybrid">
      {/* mini timeline */}
      <div className="ss-rail" style={{ height: RAIL_HEIGHT }} aria-hidden="true">
        {Array.from({ length: labelCount }).map((_, i) => {
          const m = dayStart + i * 120;
          const h = Math.floor(m / 60) % 24;
          const ampm = h >= 12 ? 'pm' : 'am';
          const h12 = ((h + 11) % 12) + 1;
          return (
            <div key={i} className="ss-rail-hour" style={{ top: px(i * 120) }}>
              {h12}
              {ampm}
            </div>
          );
        })}
        <div className="ss-rail-track" />
        {events.map((ev) => (
          <div
            key={ev.id}
            className="ss-rail-block"
            data-new={ev.new ? 'true' : undefined}
            style={{
              top: px(tToMin(ev.start) - dayStart),
              height: Math.max(px(durMin(ev.start, ev.end)), 4),
            }}
          />
        ))}
      </div>

      {/* list */}
      <div className="ss-scroll">
        <div className="ss-stack">
          {sorted.map((ev, i) => {
            const gap = gapByIndex.get(i);
            return (
              <Fragment key={ev.id}>
                <EventRow
                  ev={ev}
                  isCompact
                  onClick={onEventClick && ev.htmlLink ? onEventClick : undefined}
                />
                {gap ? <GapRow durMin={gap.durMin} /> : null}
              </Fragment>
            );
          })}
        </div>
        <div style={{ height: 16 }} />
      </div>
    </div>
  );
}
