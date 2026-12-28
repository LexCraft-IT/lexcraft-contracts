// contract/measure-marks.json holds what it says: every hash is the projection's, every stored mark is
// its text's own slice with its own context, and every `lands` is what the rule written in the file
// gives. The rule is written out here so that a mistaken case never becomes the suites' reference.
import { createHash } from 'node:crypto';

export const CONTEXT = 32;
const high = (unit) => unit >= 0xd800 && unit <= 0xdbff;
const low = (unit) => unit >= 0xdc00 && unit <= 0xdfff;

export const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

/** What is stored with the words at `start`: the context never holds half of a surrogate pair. */
export function markOn(projection, start, text) {
  const end = start + text.length;
  let from = Math.max(0, start - CONTEXT);
  let to = Math.min(projection.length, end + CONTEXT);
  if (from < start && low(projection.charCodeAt(from))) from += 1;
  if (to > end && high(projection.charCodeAt(to - 1))) to -= 1;
  return { start, text, context_before: projection.slice(from, start), context_after: projection.slice(end, to), text_hash: sha256(projection) };
}

/** Where a mark lands in the text being read, or null: listed with those not found. */
export function landing(projection, mark) {
  if ([mark.context_before, mark.context_after, mark.text_hash].some((part) => typeof part !== 'string')) return null;
  if (sha256(projection) === mark.text_hash) return projection.startsWith(mark.text, mark.start) ? mark.start : null;
  const words = mark.context_before + mark.text + mark.context_after;
  const first = projection.indexOf(words);
  if (first === -1 || projection.indexOf(words, first + 1) !== -1) return null;
  return first + mark.context_before.length;
}

export function markErrors(file) {
  const errors = [];
  const seen = new Set();
  for (const entry of file.cases ?? []) {
    const wrong = (what) => errors.push(`${entry.id}: ${what}`);
    if (seen.has(entry.id)) wrong('the id appears twice');
    seen.add(entry.id);
    for (const text of [entry.made_on, entry.read]) {
      if (/\n|^[ \t\r\f\v]|[ \t\r\f\v]$/.test(text)) wrong('not a projection: it holds a line end, or ASCII whitespace at an edge');
    }
    const { start, text } = entry.mark;
    if (!text || (entry.misplaced !== true && entry.made_on.slice(start, start + text.length) !== text)) wrong('the words are not at their start');
    // a mark with a part missing (null) is a case too: what it does hold is still the text's
    const whole = markOn(entry.made_on, start, text);
    const held = Object.fromEntries(Object.entries(whole).map(([key, value]) => [key, entry.mark[key] === null ? null : value]));
    if (entry.misplaced !== true && JSON.stringify(entry.mark) !== JSON.stringify(held)) wrong('the context or the hash is not the text’s');
    if (landing(entry.read, entry.mark) !== entry.lands) wrong('`lands` is not what the rule gives');
  }
  if (seen.size === 0) errors.push('no case');
  return errors;
}
