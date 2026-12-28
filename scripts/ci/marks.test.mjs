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
    (c) => { c.read += ' '; },
    (c) => { c.made_on = `\n${c.made_on}`; },
  ]) {
    const changed = copy();
    change(changed.cases[0]);
    assert.notDeepEqual(markErrors(changed), []);
  }
});

test('what is stored on the text lands on it', () => {
  assert.equal(landing('uno due tre', markOn('uno due tre', 4, 'due')), 4);
});
