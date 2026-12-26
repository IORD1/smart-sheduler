import { Fragment } from 'react';
import { Pin } from 'lucide-react';
import { Icon } from '@astryxdesign/core/Icon';
import { tToMin, durMin, minToShort, formatDuration } from '../../lib/time';
import { computeScheduleGaps } from '../../lib/scheduleGaps';
import {
  computeDayRange,
  layoutColumns,
  DAY_START_MIN,
  DAY_END_MIN,
} from '../../lib/timelineLayout';
import ScheduleEmpty from './ScheduleEmpty';
import { PriorityMark } from '../ui/Marks';

// Blocks never shrink below this, so even a 5-minute event has a readable title.
const MIN_BLOCK_PX = 22;

// The day drawn to scale. Blocks are placed by hand (see the .ss-tl-* rules in
// styles/app.css); they are black, white and grey like the rest of the app,
// and only a block the AI has just planned takes the highlight colour.
export default function ScheduleTimelineView({
  events = [],
  dayStart: defaultDayStart = DAY_START_MIN,
  dayEnd: defaultDayEnd = DAY_END_MIN,
  scale = 1.4,
  onEventClick,
}) {
  if (events.length === 0) return <ScheduleEmpty />;

  // Stretch the grid when something sits outside the default 8:00–22:00.
  const { dayStart, dayEnd } = computeDayRange(events, defaultDayStart, defaultDayEnd);
  const totalMin = dayEnd - dayStart;
  const totalH = Math.ceil(totalMin / 60);
  const px = (m) => m * scale;

  // Build gaps for "free" labels (includes leading/trailing edges so the
  // timeline grid doesn't have unlabelled blank chunks).
  const gaps = computeScheduleGaps(events, {
    includeEdges: true,
    dayStart,
    dayEnd,
  });

  // Overlapping events share the row side by side instead of covering each other.
  const columns = layoutColumns(events, Math.ceil(MIN_BLOCK_PX / scale));

  return (
    <div className="ss-scroll ss-tl-scroll">
      <div className="ss-tl" style={{ height: px(totalMin) }}>
        {/* hour grid */}
        {Array.from({ length: totalH + 1 }).map((_, i) => {
          const m = dayStart + i * 60;
          if (m > dayEnd) return null;
          const top = px(m - dayStart);
          const h = Math.floor(m / 60) % 24;
          const ampm = h >= 12 ? 'pm' : 'am';
          const h12 = ((h + 11) % 12) + 1;
          return (
            <Fragment key={i}>
              <div className="ss-tl-hour" style={{ top }}>
                {h12}
                {ampm}
              </div>
              <div className="ss-tl-line" style={{ top }} />
            </Fragment>
          );
        })}

        {/* gaps */}
        {gaps.map((g, i) => (
          <div
            key={`g${i}`}
            className="ss-tl-free"
            style={{
              top: px(g.startMin - dayStart) + 2,
              height: Math.max(px(g.durMin) - 4, MIN_BLOCK_PX),
            }}
          >
            Free · {formatDuration(g.durMin)}
          </div>
        ))}

        {/* events */}
        {events.map((ev, i) => {
          const top = px(tToMin(ev.start) - dayStart);
          const h = px(durMin(ev.start, ev.end));
          const clickable = !!onEventClick && !!ev.htmlLink;
          const { col, cols } = columns[i];
          return (
            <div
              key={ev.id}
              className="ss-tl-event"
              data-new={ev.new ? 'true' : undefined}
              data-clickable={clickable ? 'true' : undefined}
              role={clickable ? 'button' : undefined}
              tabIndex={clickable ? 0 : undefined}
              onClick={clickable ? () => onEventClick(ev) : undefined}
              onKeyDown={
                clickable
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onEventClick(ev);
                      }
                    }
                  : undefined
              }
              style={{
                left: `${(col / cols) * 100}%`,
                width: `calc(${100 / cols}% - ${col < cols - 1 ? 3 : 0}px)`,
                top: top + 2,
                height: Math.max(h - 4, MIN_BLOCK_PX),
                // Short blocks give up vertical padding so title + time still fit.
                padding: `${h < 50 ? 3 : 6}px ${cols > 1 ? 8 : 10}px`,
                justifyContent: h > 60 ? 'flex-start' : 'center',
              }}
            >
              <div className="ss-tl-title">
                {ev.priority ? <PriorityMark /> : null}
                <span className="ss-truncate" title={ev.title}>
                  {ev.title}
                </span>
                {ev.locked ? <Icon icon={Pin} size="xsm" color="secondary" label="Fixed" /> : null}
              </div>
              {h > 40 ? (
                <div className="ss-tl-time">
                  {minToShort(tToMin(ev.start))}–{minToShort(tToMin(ev.end))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
