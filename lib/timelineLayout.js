import { tToMin } from './time';

export const DAY_START_MIN = 8 * 60;
export const DAY_END_MIN = 22 * 60;

// The hour grid defaults to 8:00–22:00 but must stretch (to whole hours) when
// an event falls outside it — otherwise a 6:30 run or a late flight is drawn
// off the top/bottom of the grid where it can't be seen.
export function computeDayRange(events = [], dayStart = DAY_START_MIN, dayEnd = DAY_END_MIN) {
  let start = dayStart;
  let end = dayEnd;
  for (const ev of events || []) {
    if (!ev || !ev.start || !ev.end) continue;
    const s = tToMin(ev.start);
    const e = tToMin(ev.end);
    if (s < start) start = Math.floor(s / 60) * 60;
    if (e > end) end = Math.ceil(e / 60) * 60;
  }
  return { dayStart: Math.max(0, start), dayEnd: Math.min(24 * 60, end) };
}

// Side-by-side columns for overlapping events (calendar-style).
//
// events: Array<{start, end}> as "HH:mm" strings.
// minDurMin: treat every event as at least this long. Timeline blocks have a
//   minimum drawn height, so a 5-minute event still occupies ~15 minutes of
//   grid and must not be painted over by whatever follows it.
//
// Returns Array<{col, cols}> aligned with the input order: the event's column
// index and how many columns its overlap cluster uses.
export function layoutColumns(events = [], minDurMin = 0) {
  const items = (events || [])
    .map((ev, index) => {
      const startMin = tToMin(ev.start);
      return { index, startMin, endMin: Math.max(tToMin(ev.end), startMin + minDurMin) };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const out = new Array(items.length);
  let cluster = [];
  let colEnds = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    for (const it of cluster) out[it.index] = { col: it.col, cols: colEnds.length };
    cluster = [];
    colEnds = [];
    clusterEnd = -Infinity;
  };

  for (const it of items) {
    if (it.startMin >= clusterEnd) flush();
    let col = colEnds.findIndex((end) => end <= it.startMin);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(it.endMin);
    } else {
      colEnds[col] = it.endMin;
    }
    it.col = col;
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.endMin);
  }
  flush();

  return out;
}
