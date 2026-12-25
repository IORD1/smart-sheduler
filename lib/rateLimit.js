// Request counters for endpoints that cost money to call (the AI planner).
//
// Counts live in MongoDB so a limit holds across every server instance — on a
// serverless host each instance has its own memory and would otherwise count
// separately. If the database can't be reached the counters fall back to this
// instance's memory, so the endpoint is never left unprotected.

import { createHash } from 'crypto';
import { getCollection } from './mongo';

const COLLECTION = 'rate_limits';
const DB_TIMEOUT_MS = 2500;
// After a failed attempt, leave the database alone for a while instead of
// making every request wait for it to time out again.
const DB_RETRY_AFTER_MS = 30_000;

// Callers are identified by a hash, so neither raw IP addresses nor whatever a
// client chooses to send as its id end up stored in (or sizing) the keys.
export function limitKey(value) {
  return createHash('sha256').update(String(value)).digest('hex').slice(0, 32);
}

// The caller's address as reported by the host in front of the app. Netlify
// sets x-nf-client-connection-ip itself; x-real-ip / x-forwarded-for cover
// other hosts. Returns null when there is no proxy (local `next start`).
export function clientIp(request) {
  const h = request.headers;
  const direct = h.get('x-nf-client-connection-ip') || h.get('x-real-ip');
  if (direct) return direct.trim();
  const forwarded = h.get('x-forwarded-for');
  return forwarded ? forwarded.split(',')[0].trim() || null : null;
}

let indexPromise = null;
function ensureExpiryIndex(col) {
  // Old counters delete themselves once their window is over.
  if (!indexPromise) {
    indexPromise = col
      .createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 })
      .catch(() => {
        indexPromise = null;
      });
  }
}

async function countInMongo(id, expireAt) {
  const col = await getCollection(COLLECTION);
  ensureExpiryIndex(col);
  const bump = () =>
    col.findOneAndUpdate(
      { _id: id },
      { $inc: { count: 1 }, $setOnInsert: { expireAt } },
      { upsert: true, returnDocument: 'after' }
    );
  let doc;
  try {
    doc = await bump();
  } catch (err) {
    // Two first requests of a window raced to create the counter.
    if (err?.code !== 11000) throw err;
    doc = await bump();
  }
  const count = doc?.count ?? doc?.value?.count;
  if (typeof count !== 'number') throw new Error('rate limit counter missing');
  return count;
}

const memory = new Map(); // id → { count, expireAt }
function countInMemory(id, expireAt, now) {
  if (memory.size > 5000) {
    for (const [key, entry] of memory) if (entry.expireAt <= now) memory.delete(key);
  }
  const entry = memory.get(id);
  if (!entry || entry.expireAt <= now) {
    memory.set(id, { count: 1, expireAt: expireAt.getTime() });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms);
  });
  promise.catch(() => {}); // a late failure must not become an unhandled rejection
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

let skipDbUntil = 0;
async function count(id, expireAt, now) {
  if (Date.now() >= skipDbUntil) {
    try {
      return await withTimeout(countInMongo(id, expireAt), DB_TIMEOUT_MS);
    } catch (err) {
      skipDbUntil = Date.now() + DB_RETRY_AFTER_MS;
      console.error('[rateLimit] counter store unavailable, counting in memory:', err?.message);
    }
  }
  return countInMemory(id, expireAt, now);
}

// rules: [{ name, key, limit, windowSec }] — list the most specific first.
// Counting stops at the first rule that is over its limit, so someone who is
// already blocked can't also use up the limits they share with other people.
//
// Returns { ok: true } or { ok: false, rule, retryAfterSec }.
export async function checkRateLimit(rules, now = Date.now()) {
  for (const rule of rules) {
    const windowMs = rule.windowSec * 1000;
    const windowStart = Math.floor(now / windowMs) * windowMs;
    const windowEnd = windowStart + windowMs;
    const id = `${rule.key}:${rule.windowSec}:${windowStart / 1000}`;
    const used = await count(id, new Date(windowEnd + 60_000), now);
    if (used > rule.limit) {
      return {
        ok: false,
        rule: rule.name,
        retryAfterSec: Math.max(1, Math.ceil((windowEnd - now) / 1000)),
      };
    }
  }
  return { ok: true };
}
