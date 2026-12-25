// Re-timing a planned task after the user drags it to another place in the day.
//
// The preview list is always shown in time order, so where a row is dropped
// says when it should happen: right after the row above it. Calendar events
// (locked rows) never move. A planned row that the dropped one now lands on
// is pushed later — and so on down the day — so nothing ever overlaps.

import { tToMin, minToShort } from './time';

// Breathing room between activities — the same 10 minutes the AI is asked for.
export const GAP_MIN = 10;
const STEP_MIN = 5;
const DAY_END_MIN = 24 * 60;

const roundUp = (min) => Math.ceil(min / STEP_MIN) * STEP_MIN;
const roundDown = (min) => Math.floor(min / STEP_MIN) * STEP_MIN;
const overlaps = (a, b) => a.startMin < b.endMin && b.startMin < a.endMin;

// First start time at or after `earliest` where `dur` minutes fit without
// touching anything in `busy`. Prefers a gap on both sides, then only before,
// then none — a 45-minute task should still fit a free hour between meetings.
// Returns null when the task can't end by midnight.
function findSlot(earliest, dur, busy) {
  let from = earliest;
  // Every pass that fails moves `from` past at least one busy block.
  for (let pass = 0; pass <= busy.length; pass++) {
    let blockers = [];
    for (const [before, after] of [[GAP_MIN, GAP_MIN], [GAP_MIN, 0], [0, 0]]) {
      const startMin = roundUp(from + before);
      const endMin = startMin + dur;
      if (endMin > DAY_END_MIN) {
        blockers = null;
        continue;
      }
      blockers = busy.filter(
        (b) => startMin < b.endMin + before && b.startMin < endMin + after
      );
      if (blockers.length === 0) return startMin;
    }
    if (!blockers) return null;
    from = Math.max(...blockers.map((b) => b.endMin));
  }
  return null;
}

// rows:    the day in the order it is shown AFTER the drop —
//          [{ id, start: "HH:mm", end: "HH:mm", locked }]
// movedId: the row that was dragged
// nowMin:  minutes since midnight; nothing is moved into the past
//
// Returns a Map of id → { start, end } for every row whose time changed (empty
// when the row has nowhere else to go and stays put), or null when the move
// would push something past midnight.
export function retimeAfterMove(rows, movedId, { nowMin = 0 } = {}) {
  const spans = rows.map((r) => ({
    id: r.id,
    locked: !!r.locked,
    startMin: tToMin(r.start),
    endMin: tToMin(r.end),
  }));
  const index = spans.findIndex((s) => s.id === movedId);
  if (index === -1 || spans[index].locked) return new Map();

  const moved = spans[index];
  const dur = moved.endMin - moved.startMin;
  const above = spans.slice(0, index);
  const below = spans.slice(index + 1);
  const fixed = spans.filter((s) => s.locked);
  const floor = roundUp(Math.max(0, nowMin));

  let startMin = null;
  if (above.length === 0 && below.length > 0) {
    // Dropped at the very top: sit just ahead of what is now the second row.
    const candidate = roundDown(below[0].startMin - GAP_MIN - dur);
    const slot = { startMin: candidate, endMin: candidate + dur };
    if (candidate >= floor && !fixed.some((f) => overlaps(slot, f))) startMin = candidate;
  }
  if (startMin == null) {
    // Right after the row above — or after now, if that row is already over.
    const aboveEnd = above.length ? Math.max(...above.map((s) => s.endMin)) : floor;
    startMin = findSlot(Math.max(aboveEnd, floor), dur, fixed);
  }
  if (startMin == null) return null;
  // Landed back where it was: leave the rest of the plan alone too.
  if (startMin === moved.startMin) return new Map();

  const changes = new Map();
  const record = (span, start) => {
    if (start !== span.startMin) {
      changes.set(span.id, { start: minToShort(start), end: minToShort(start + (span.endMin - span.startMin)) });
    }
    return { ...span, startMin: start, endMin: start + (span.endMin - span.startMin) };
  };

  // Rows that have moved; anything planned that they land on has to move too.
  const shifted = [record(moved, startMin)];
  // Everything a pushed row must stay clear of: calendar events, the planned
  // rows above, and rows already dealt with.
  const settled = [...fixed, ...above.filter((s) => !s.locked), shifted[0]];

  const later = below.filter((s) => !s.locked).sort((a, b) => a.startMin - b.startMin);
  for (const row of later) {
    const hits = shifted.filter((s) => overlaps(row, s));
    if (hits.length === 0) {
      settled.push(row);
      continue;
    }
    const start = findSlot(Math.max(...hits.map((s) => s.endMin)), row.endMin - row.startMin, settled);
    if (start == null) return null;
    const placed = record(row, start);
    shifted.push(placed);
    settled.push(placed);
  }

  return changes;
}
