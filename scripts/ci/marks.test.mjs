import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { landing, markErrors, markOn } from './marks.mjs';

const file = JSON.parse(readFileSync(new URL('../../contract/measure-marks.json', import.meta.url), 'utf8'));
const copy = () => structuredClone(file);

test('the file holds what it says', () => assert.deepEqual(markErrors(file), []));

test('a case changed by hand is refused', () => {
  for (const change of [
    (c) => { c.lands = c.lands === null ? 0 : null; },
    (c) => { c.mark.text_hash = '0'.repeat(64); },
    (c) => { c.mark.context_after += 'x'; },
    (c) => { c.mark.start += 1; },
  ]) {
    const changed = copy();
    change(changed.cases[0]);
    assert.notDeepEqual(markErrors(changed), []);
  }
});

test('an overlapping second occurrence counts as one', () => {
  const mark = { ...markOn('aXa', 0, 'aXa'), text_hash: 'other' };
  assert.equal(landing('..aXaXa', mark), null);
});
