import { getCollection, getUserId } from '../../../lib/mongo';
import { handleRoute } from '../../../lib/api';
import { buildSuggestions } from '../../../lib/suggestions';
import { clockToMin } from '../../../lib/time';

// The calendar lives in the browser (Google sign-in), so the client sends what
// the heuristics need: today's events, its local time and its local date.
// Everything is optional — without it the calendar-based cards are skipped.
function readContext(body) {
  const raw = body && typeof body === 'object' ? body : {};
  const events = Array.isArray(raw.events)
    ? raw.events
        .filter((e) => e && clockToMin(e.start) != null && clockToMin(e.end) != null)
        .slice(0, 100)
        .map((e) => ({ start: e.start, end: e.end }))
    : null;
  const nowMin =
    typeof raw.nowMin === 'number' && raw.nowMin >= 0 && raw.nowMin <= 1440
      ? raw.nowMin
      : undefined;
  const dayKey =
    typeof raw.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.day) ? raw.day : undefined;
  return { events, nowMin, dayKey };
}

async function suggestionsFor(userId, context) {
  const [prefsCol, todosCol] = await Promise.all([
    getCollection('preferences'),
    getCollection('todos'),
  ]);

  const [prefsDoc, todos] = await Promise.all([
    prefsCol.findOne({ _id: userId }),
    todosCol.find({ userId }).sort({ position: 1 }).toArray(),
  ]);

  const prefs = {
    theme: prefsDoc?.theme ?? 'dark',
    accent: prefsDoc?.accent ?? 'lime',
    dismissedSuggestions: prefsDoc?.dismissedSuggestions ?? [],
  };

  // Event history not persisted yet — pass an empty array.
  const history = [];

  const all = buildSuggestions({ todos, history, prefs, ...context });
  const dismissed = new Set(prefs.dismissedSuggestions);
  return all.filter((s) => !dismissed.has(s.id));
}

export const GET = handleRoute(async (request) => {
  const userId = getUserId(request);
  const suggestions = await suggestionsFor(userId, readContext(null));
  return Response.json({ suggestions });
});

export const POST = handleRoute(async (request) => {
  const userId = getUserId(request);
  const body = await request.json().catch(() => ({}));
  const suggestions = await suggestionsFor(userId, readContext(body));
  return Response.json({ suggestions });
});
