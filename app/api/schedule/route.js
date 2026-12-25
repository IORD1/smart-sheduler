import { apiError, getUserId, handleRoute, jsonError } from '../../../lib/api';
import { CATEGORY_KEYS } from '../../../lib/categories';
import { clockToMin } from '../../../lib/time';
import { checkRateLimit, clientIp, limitKey } from '../../../lib/rateLimit';
import { scheduleTodos } from '../../../services/gemini';

const MAX_TODOS = 50;
const MAX_EVENTS = 100;
const MAX_TEXT = 200;

// Every request here is a paid AI call, and the endpoint is reachable by
// anyone who has the URL — so it is capped per device, per network address,
// and for the whole app. Each number can be changed with the env var named.
function limitFromEnv(name, fallback) {
  const n = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
const PER_MINUTE = limitFromEnv('SCHEDULE_LIMIT_PER_MINUTE', 6); // one device
const PER_DAY = limitFromEnv('SCHEDULE_LIMIT_PER_DAY', 60); // one device
const DAILY_CAP = limitFromEnv('SCHEDULE_DAILY_CAP', 1500); // everyone together
// The device id is made up by the browser, so on its own it is easy to dodge.
// One address gets a few devices' worth — offices and phone networks share them.
const DEVICES_PER_ADDRESS = 3;
const MINUTE = 60;
const DAY = 24 * 60 * 60;

function limitRules(userId, ip) {
  const rules = [
    { name: 'minute', key: `schedule:user:${limitKey(userId)}`, limit: PER_MINUTE, windowSec: MINUTE },
    { name: 'day', key: `schedule:user:${limitKey(userId)}`, limit: PER_DAY, windowSec: DAY },
  ];
  if (ip) {
    const key = `schedule:ip:${limitKey(ip)}`;
    rules.push(
      { name: 'minute', key, limit: PER_MINUTE * DEVICES_PER_ADDRESS, windowSec: MINUTE },
      { name: 'day', key, limit: PER_DAY * DEVICES_PER_ADDRESS, windowSec: DAY }
    );
  }
  // Last, so requests that were already turned away don't count against it.
  rules.push({ name: 'cap', key: 'schedule:all', limit: DAILY_CAP, windowSec: DAY });
  return rules;
}

function waitText(seconds) {
  if (seconds < 90) return seconds === 1 ? '1 second' : `${seconds} seconds`;
  if (seconds < 90 * 60) return `${Math.round(seconds / 60)} minutes`;
  return `about ${Math.round(seconds / 3600)} hours`;
}

function tooManyRequests({ rule, retryAfterSec }) {
  const wait = waitText(retryAfterSec);
  const message =
    rule === 'minute'
      ? `That’s a lot of plans in a short time. Try again in ${wait}.`
      : rule === 'day'
        ? `You’ve reached today’s limit for AI plans. Try again in ${wait}.`
        : `The AI planner has reached its limit for today. Try again in ${wait}.`;
  return Response.json(
    { error: message },
    { status: 429, headers: { 'Retry-After': String(retryAfterSec) } }
  );
}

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
  const userId = getUserId(request);

  const body = (await request.json().catch(() => ({}))) || {};
  const todos = cleanTodos(body.todos);
  const events = cleanEvents(body.events);
  const energy = cleanEnergy(body.energy);
  const timeZone = typeof body.timeZone === 'string' ? body.timeZone.slice(0, 64) : undefined;

  // Nothing to place — don't spend an AI call finding that out.
  if (todos.length === 0) return Response.json({ todos: [] });

  const allowed = await checkRateLimit(limitRules(userId, clientIp(request)));
  if (!allowed.ok) return tooManyRequests(allowed);

  try {
    const result = await scheduleTodos({ events, todos, energy, timeZone });
    return Response.json(result);
  } catch (err) {
    console.error('[api/schedule] failed:', err);
    return jsonError(502, err.message || 'Could not generate a schedule.');
  }
});
