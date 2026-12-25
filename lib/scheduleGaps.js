import { tToMin } from './time';

// Threshold used by all three Schedule views so the visual treatment is
// consistent across List / Hybrid / Timeline.
export const SCHEDULE_GAP_MIN = 30;

// Compute schedule gaps for the three Schedule views.
//
// events: Array<{start, end}> as "HH:mm" strings.
// opts:
//   minGapMin: only gaps >= this many minutes are returned (default 30).
//   includeEdges: if true, also include leading (dayStart → first event) and
//     trailing (last event → dayEnd) gaps. Useful for absolute-positioned
//     timeline views that draw against the hour grid. List/Hybrid keep this
//     false so we don't render leading/trailing "free" rows.
//   dayStart, dayEnd: only used when includeEdges is true.
//
// Returns Array<{startMin, endMin, durMin, afterIndex}> sorted by startMin.
// `afterIndex` is the position — in start-time order — of the event the gap
// follows (-1 for the leading edge gap), so list views can slot the gap row in
// without re-deriving it.
export function computeScheduleGaps(events = [], opts = {}) {
  const {
    minGapMin = SCHEDULE_GAP_MIN,
    includeEdges = false,
    dayStart = 8 * 60,
    dayEnd = 22 * 60,
  } = opts;

  const sorted = [...(events || [])]
    .filter((e) => e && e.start && e.end)
    .map((e) => ({ startMin: tToMin(e.start), endMin: tToMin(e.end) }))
    .sort((a, b) => a.startMin - b.startMin);

  const gaps = [];
  if (sorted.length === 0) return gaps;

  const push = (startMin, endMin, afterIndex) => {
    if (endMin - startMin >= minGapMin) {
      gaps.push({ startMin, endMin, durMin: endMin - startMin, afterIndex });
    }
  };

  if (includeEdges) push(dayStart, sorted[0].startMin, -1);

  // Track the latest end seen so far rather than the previous event's end:
  // when events overlap (a long meeting with a short one inside it), the
  // previous event can finish well before the day is actually free again.
  let busyUntil = sorted[0].endMin;
  for (let i = 1; i < sorted.length; i++) {
    push(busyUntil, sorted[i].startMin, i - 1);
    busyUntil = Math.max(busyUntil, sorted[i].endMin);
  }

  if (includeEdges) push(busyUntil, dayEnd, sorted.length - 1);

  return gaps;
}
