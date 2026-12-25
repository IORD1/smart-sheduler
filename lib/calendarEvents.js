import { dateToHHMM } from './time';
import { classify } from './categories';

// All-day events have a `start.date` but no `start.dateTime`.
function isAllDay(raw) {
  return !!(raw?.start?.date && !raw?.start?.dateTime);
}

// Turns raw Google Calendar items (as returned by listEventsTodayFromCalendars)
// into what the screens render, for one local day:
//
//   timed:  [{ id, title, start: "HH:mm", end: "HH:mm", category, locked,
//              priority, htmlLink }]
//   allDay: [{ id, title, htmlLink }]
//
// - All-day events are kept apart: they are context (a holiday, a birthday),
//   not a block of time, so they must not occupy 00:00–23:59 on the grid or be
//   handed to the AI as a locked slot covering the whole day.
// - Events that cross midnight are clamped to the day. Without this an event
//   that started last night, or ends after midnight, has an end time "before"
//   its start and shows up with a negative duration.
// - Untitled events from secondary calendars are labelled "Work Busy" so the
//   AI treats them as real blocks.
export function splitCalendarEvents(items = [], day = new Date()) {
  const dayStart = new Date(day);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);

  const timed = [];
  const allDay = [];

  for (const raw of items || []) {
    if (!raw) continue;
    const title = raw.summary || (raw.sourceIsPrimary === false ? 'Work Busy' : '(No title)');
    // Event ids are only unique within a calendar, so qualify them.
    const id = `${raw.sourceCalendarId || 'primary'}:${raw.id}`;
    const htmlLink = raw.htmlLink || null;

    if (isAllDay(raw)) {
      allDay.push({ id, title, htmlLink });
      continue;
    }
    if (!raw.start?.dateTime || !raw.end?.dateTime) continue;

    const startsAt = new Date(raw.start.dateTime);
    const endsAt = new Date(raw.end.dateTime);
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) continue;
    if (endsAt <= dayStart || startsAt >= dayEnd) continue;

    timed.push({
      id,
      title,
      start: startsAt < dayStart ? '00:00' : dateToHHMM(startsAt),
      end: endsAt >= dayEnd ? '24:00' : dateToHHMM(endsAt),
      category: classify(title),
      locked: true,
      priority: false,
      htmlLink,
    });
  }

  return { timed, allDay };
}
