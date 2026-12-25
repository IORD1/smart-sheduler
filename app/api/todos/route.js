import { getCollection, getUserId } from '../../../lib/mongo';
import { apiError, handleRoute } from '../../../lib/api';

const MAX_TASK_LENGTH = 200;

export const GET = handleRoute(async (request) => {
  const userId = getUserId(request);

  const todos = await getCollection('todos');
  // createdAt breaks ties so the order is stable even if positions collide.
  const list = await todos.find({ userId }).sort({ position: 1, createdAt: 1 }).toArray();
  return Response.json({ todos: list });
});

export const POST = handleRoute(async (request) => {
  const userId = getUserId(request);

  const body = await request.json().catch(() => ({}));
  const raw = body || {};

  // task: required, non-empty string.
  if (raw.task == null || typeof raw.task !== 'string' || raw.task.trim() === '') {
    throw apiError(400, 'task is required');
  }
  const task = raw.task.trim().slice(0, MAX_TASK_LENGTH);

  // duration: positive whole minutes, at most a day; default 30 if missing/invalid.
  let duration = 30;
  if (typeof raw.duration === 'number' && Number.isFinite(raw.duration) && raw.duration > 0) {
    duration = Math.min(Math.max(1, Math.round(raw.duration)), 24 * 60);
  }

  // category: null or string.
  let category = null;
  if (raw.category != null) {
    if (typeof raw.category !== 'string') {
      throw apiError(400, 'category must be a string or null');
    }
    category = raw.category || null;
  }

  // priority: coerce to boolean.
  const priority = !!raw.priority;

  const todos = await getCollection('todos');
  // Append after the current last row. (Counting documents instead reuses a
  // position once anything has been deleted, and two rows sharing a position
  // can swap places on the next load.)
  const last = await todos.findOne({ userId }, { sort: { position: -1 }, projection: { position: 1 } });
  const position = typeof last?.position === 'number' ? last.position + 1 : 0;

  const doc = {
    _id: crypto.randomUUID(),
    userId,
    task,
    duration,
    category,
    priority,
    position,
    createdAt: new Date(),
  };
  await todos.insertOne(doc);
  return Response.json({ todo: doc });
});

export const DELETE = handleRoute(async (request) => {
  const userId = getUserId(request);

  const body = await request.json().catch(() => ({}));
  const { id, all } = body || {};
  const todos = await getCollection('todos');
  if (typeof id === 'string' && id) {
    await todos.deleteOne({ _id: id, userId });
  } else if (all === true) {
    await todos.deleteMany({ userId });
  } else {
    // Wiping every draft has to be asked for explicitly — a missing or
    // unparseable body must never be read as "delete everything".
    throw apiError(400, 'id or all:true is required');
  }
  return Response.json({ ok: true });
});
