import { CATEGORIES } from './categories';

// Parses "Tennis @1h #health !" into { task, duration, category, priority }.
// - @<num>h | @<num>m | @<num>hr | @<num>min — explicit hours or minutes
// - @<num> with no unit defaults to minutes (e.g. "@30" → 30 min)
// - Compound forms like "@1h30m" are summed (→ 90 min)
// - If multiple duration tokens are present, the first one wins; the rest are
//   stripped from the task text.
// - @ tokens that are not durations ("@john") stay part of the task.
// - #<categoryKey> → category (if recognised)
// - ! → priority
// Anything left after stripping these = task.
export function parseTodo(raw) {
  let text = ' ' + (raw || '');
  let category = null;
  let priority = false;
  let duration = null;

  text = text.replace(/\s#(\w+)/gi, (_, w) => {
    const lc = w.toLowerCase();
    if (CATEGORIES[lc]) { category = lc; return ''; }
    return ` #${w}`;
  });

  text = text.replace(/\s!+/g, () => { priority = true; return ''; });

  // Match every @-token (everything after @ up to whitespace). Sum compound
  // components within a single token (e.g. "@1h30m" → 90). The first duration
  // token wins; later duration tokens are stripped but ignored. Tokens that
  // aren't durations ("@john", "@home") are left in the task text.
  const DURATION_RE = /^(?:\d+(?:\.\d+)?(?:hrs?|h|mins?|m)?)+$/i;
  text = text.replace(/\s@(\S+)/g, (whole, body) => {
    if (!DURATION_RE.test(body)) return whole;
    if (duration != null) return '';
    const partRe = /(\d+(?:\.\d+)?)(hrs?|h|mins?|m)?/gi;
    let total = 0;
    let m;
    while ((m = partRe.exec(body)) !== null) {
      const num = parseFloat(m[1]);
      const unit = m[2];
      // h, hr, hrs → hours; m, min, mins, or a bare number → minutes
      total += unit && /^h/i.test(unit) ? Math.round(num * 60) : Math.round(num);
    }
    // "@0" is not a usable duration — fall back to the default instead.
    if (total > 0) duration = total;
    return '';
  });

  return {
    task: text.replace(/\s+/g, ' ').trim(),
    category,
    priority,
    duration,
  };
}
