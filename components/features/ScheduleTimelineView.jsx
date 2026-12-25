import { Fragment } from 'react';
import Icon from '../ui/Icon';
import { tToMin, durMin, minToShort, formatDuration } from '../../lib/time';
import { computeScheduleGaps } from '../../lib/scheduleGaps';
import {
  computeDayRange,
  layoutColumns,
  DAY_START_MIN,
  DAY_END_MIN,
} from '../../lib/timelineLayout';
import ScheduleEmpty from './ScheduleEmpty';

// Blocks never shrink below this, so even a 5-minute event has a readable title.
const MIN_BLOCK_PX = 22;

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
    <div
      className="ss-scroll"
      style={{ flex: 1, minHeight: 0, padding: '8px 16px 16px' }}
    >
      <div style={{ position: 'relative', height: px(totalMin), marginLeft: 40 }}>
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
              <div
                style={{
                  position: 'absolute',
                  left: -36,
                  top: top - 6,
                  fontSize: 10,
                  color: 'var(--fg-3)',
                  fontFamily: 'var(--font-mono)',
                  letterSpacing: '-0.02em',
                }}
              >
                {h12}
                {ampm}
              </div>
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top,
                  height: 1,
                  background: 'var(--hairline)',
                }}
              />
            </Fragment>
          );
        })}

        {/* gaps */}
        {gaps.map((g, i) => {
          const top = px(g.startMin - dayStart);
          const h = px(g.durMin);
          return (
            <div
              key={`g${i}`}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: top + 2,
                height: Math.max(h - 4, MIN_BLOCK_PX),
                borderRadius: 10,
                border: '1px dashed var(--hairline-strong)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 10,
                color: 'var(--fg-2)',
                fontFamily: 'var(--font-mono)',
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
              }}
            >
              free · {formatDuration(g.durMin)}
            </div>
          );
        })}

        {/* events */}
        {events.map((ev, i) => {
          const top = px(tToMin(ev.start) - dayStart);
          const h = px(durMin(ev.start, ev.end));
          const colorVar = `var(--cat-${ev.category})`;
          const softVar = `var(--cat-${ev.category}-soft)`;
          const clickable = !!onEventClick && !!ev.htmlLink;
          const { col, cols } = columns[i];
          return (
            <div
              key={ev.id}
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
                position: 'absolute',
                left: `${(col / cols) * 100}%`,
                width: `calc(${100 / cols}% - ${col < cols - 1 ? 3 : 0}px)`,
                top: top + 2,
                height: Math.max(h - 4, MIN_BLOCK_PX),
                background: softVar,
                borderLeft: `3px solid ${colorVar}`,
                borderRadius: 10,
                // Short blocks give up vertical padding so title + time still fit.
                padding: `${h < 50 ? 3 : 6}px ${cols > 1 ? 8 : 10}px`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: h > 60 ? 'flex-start' : 'center',
                gap: 2,
                overflow: 'hidden',
                cursor: clickable ? 'pointer' : undefined,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  lineHeight: '15px',
                  fontWeight: 500,
                  color: 'var(--fg)',
                  letterSpacing: '-0.01em',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  minWidth: 0,
                }}
              >
                {ev.priority ? <span style={{ color: 'var(--prio)' }}>!</span> : null}
                <span
                  style={{
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    minWidth: 0,
                  }}
                  title={ev.title}
                >
                  {ev.title}
                </span>
                {ev.new ? (
                  <span
                    style={{
                      fontSize: 9,
                      padding: '1px 5px',
                      background: 'var(--go)',
                      color: 'var(--go-fg)',
                      borderRadius: 3,
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 600,
                      flexShrink: 0,
                    }}
                  >
                    NEW
                  </span>
                ) : null}
                {ev.locked ? (
                  <Icon name="pin" size={10} color="var(--fg-3)" style={{ flexShrink: 0 }} />
                ) : null}
              </div>
              {h > 40 ? (
                <div
                  style={{
                    fontSize: 10,
                    lineHeight: '12px',
                    color: 'var(--fg-2)',
                    fontFamily: 'var(--font-mono)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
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
