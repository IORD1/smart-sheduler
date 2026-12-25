import { apiError, getUserId, handleRoute, jsonError } from '../../../lib/api';
import { CATEGORY_KEYS } from '../../../lib/categories';
import { clockToMin } from '../../../lib/time';
import { scheduleTodos } from '../../../services/gemini';

const MAX_TODOS = 50;
const MAX_EVENTS = 100;
const MAX_TEXT = 200;

function text(value) {
  return typeof value === 'string' ? value.trim().slice(0, MAX_TEXT) : '';
}

// Keep only well-formed todos, in the shape the prompt builder expects.
function cleanTodos(raw) {
  if (!Array.isArray(raw)) throw apiError(400, 'todos must be an array');
  return raw
    .filter((t) => t && typeof t === 'object' && text(t.task))
    .slice(0, MAX_TODOS)
    .map((t) => ({
      id: typeof t.id === 'string' ? t.id : null,
      task: text(t.task),
      duration:
        typeof t.duration === 'number' && Number.isFinite(t.duration) && t.duration > 0
          ? Math.min(Math.round(t.duration), 24 * 60)
          : 30,
      category: CATEGORY_KEYS.includes(t.category) ? t.category : null,
      priority: !!t.priority,
    }));
}

// Keep only events with readable "HH:mm" times.
function cleanEvents(raw) {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw apiError(400, 'events must be an array');
  return raw
    .filter((e) => e && typeof e === 'object' && clockToMin(e.start) != null && clockToMin(e.end) != null)
    .slice(0, MAX_EVENTS)
    .map((e) => ({
      title: text(e.title) || '(No title)',
      start: e.start,
      end: e.end,
      category: CATEGORY_KEYS.includes(e.category) ? e.category : null,
    }));
}

// Energy windows come straight from the user's saved map; drop anything that
// isn't a window so a malformed entry can't put "NaN" in the prompt.
function cleanEnergy(raw) {
  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.windows) ? raw.windows : [];
  return list
    .filter((w) => w && typeof w === 'object' && Number.isFinite(w.startMin) && Number.isFinite(w.endMin))
    .slice(0, 24)
    .map((w) => ({
      label: text(w.label),
      startMin: w.startMin,
      endMin: w.endMin,
      level: w.level,
      type: CATEGORY_KEYS.includes(w.type) ? w.type : null,
      note: text(w.note),
    }));
}

export const POST = handleRoute(async (request) => {
  getUserId(request);

  const body = (await request.json().catch(() => ({}))) || {};
  const todos = cleanTodos(body.todos);
  const events = cleanEvents(body.events);
  const energy = cleanEnergy(body.energy);
  const timeZone = typeof body.timeZone === 'string' ? body.timeZone.slice(0, 64) : undefined;

  // Nothing to place — don't spend an AI call finding that out.
  if (todos.length === 0) return Response.json({ todos: [] });

  try {
    const result = await scheduleTodos({ events, todos, energy, timeZone });
    return Response.json(result);
  } catch (err) {
    console.error('[api/schedule] failed:', err);
    return jsonError(502, err.message || 'Could not generate a schedule.');
  }
});
