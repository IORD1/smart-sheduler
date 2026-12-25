import { extractJson } from '../lib/parseJson';
import { CATEGORY_KEYS } from '../lib/categories';
import { clockToMin, minToShort } from '../lib/time';
import { buildPrompt, todoRef, SCHEMA_HINT_RETRY } from './ai-prompt';

// A stable (generally available) model, so it isn't withdrawn at short notice
// the way preview models are. It is the replacement Google lists for
// gemini-3-flash-preview, which this used before. GEMINI_MODEL lets a
// deployment pick another one without a code change.
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
const GEMINI_API_VERSION = 'v1beta';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/${GEMINI_API_VERSION}/models/${GEMINI_MODEL}:generateContent`;

export async function scheduleTodos({ events, todos, energy, timeZone }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Missing GEMINI_API_KEY in environment');

  const prompt = buildPrompt({ events, todos, energy, timeZone });

  const text = await generate(prompt, apiKey);
  try {
    return validate(extractJson(text), todos);
  } catch {
    const retry = await generate(
      `${prompt}\n\n${SCHEMA_HINT_RETRY}\n\nPrevious response:\n${text}`,
      apiKey
    );
    try {
      return validate(extractJson(retry), todos);
    } catch (err) {
      console.error('[gemini] unusable answer after retry:', err.message);
      throw new Error('The AI returned a plan that couldn’t be read. Try again.');
    }
  }
}

async function generate(prompt, apiKey) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  let response;
  try {
    response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-goog-api-key': apiKey,
      },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('The AI took too long to respond. Try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    // The raw body is a JSON blob meant for developers — log it, and give the
    // person looking at the screen something they can act on.
    const detail = await response.text().catch(() => '');
    console.error(`[gemini] ${response.status}: ${detail || response.statusText}`);
    throw new Error(describeFailure(response.status));
  }
  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? '';
  if (!text) throw new Error('The AI returned an empty answer. Try again.');
  return text;
}

function describeFailure(status) {
  if (status === 429) return 'The AI is getting too many requests right now. Try again in a minute.';
  if (status === 404) return 'The configured AI model is not available.';
  if (status >= 500) return 'The AI service is having trouble. Try again.';
  return `The AI service rejected the request (${status}).`;
}

// Checks the model's answer and returns it in one predictable shape:
//   { todos: [{ id, task, start_time: "HH:mm", end_time: "HH:mm", category, priority }] }
// `id` is the draft's own id (or null if the row can't be tied to a draft).
// Throws when the answer is unusable, which triggers the one retry above.
function validate(parsed, inputTodos = []) {
  if (!parsed || !Array.isArray(parsed.todos)) {
    throw new Error('Invalid schedule shape: missing todos array');
  }

  const refToIndex = new Map(inputTodos.map((_, i) => [todoRef(i).toLowerCase(), i]));
  const titleToIndexes = new Map();
  inputTodos.forEach((t, i) => {
    const key = normalise(t.task);
    if (!titleToIndexes.has(key)) titleToIndexes.set(key, []);
    titleToIndexes.get(key).push(i);
  });
  const claimed = new Set();

  // Prefer the echoed label, fall back to an exact title match. A draft is
  // claimed once, so two rows can never point at the same draft.
  const matchDraft = (item) => {
    const byRef = refToIndex.get(String(item.id ?? '').trim().toLowerCase());
    if (byRef !== undefined && !claimed.has(byRef)) return byRef;
    const byTitle = (titleToIndexes.get(normalise(item.task)) || []).find((i) => !claimed.has(i));
    return byTitle === undefined ? -1 : byTitle;
  };

  const out = [];
  for (const item of parsed.todos) {
    if (!item || typeof item.task !== 'string' || typeof item.start_time !== 'string' || typeof item.end_time !== 'string') {
      throw new Error('Invalid schedule item: missing task/start_time/end_time');
    }
    const startMin = clockToMin(item.start_time);
    const endMin = clockToMin(item.end_time);
    if (startMin == null || endMin == null) {
      throw new Error('Invalid schedule item: unreadable start_time/end_time');
    }
    // A slot that ends at or before it starts has run past midnight — it isn't
    // today's, so leave that todo unscheduled.
    if (endMin <= startMin) continue;

    const index = matchDraft(item);
    const draft = index === -1 ? null : inputTodos[index];
    if (draft) claimed.add(index);

    let category = CATEGORY_KEYS.includes(item.category) ? item.category : null;
    if (!category) category = CATEGORY_KEYS.includes(draft?.category) ? draft.category : 'personal';

    out.push({
      id: draft?.id ?? null,
      task: draft?.task ?? item.task,
      start_time: minToShort(startMin),
      end_time: minToShort(endMin),
      category,
      priority: draft ? !!draft.priority : !!item.priority,
      startMin,
    });
  }

  out.sort((a, b) => a.startMin - b.startMin);
  const result = { todos: out.map(({ startMin, ...rest }) => rest) };
  if (typeof parsed.summary === 'string' && parsed.summary.trim()) {
    result.summary = parsed.summary.trim();
  }
  return result;
}

function normalise(text) {
  return String(text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}
