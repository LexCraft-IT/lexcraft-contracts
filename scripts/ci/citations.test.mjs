// scripts/ci/citations.mjs: the file as it is passes, and each kind of mistake is named.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { citationErrors } from './citations.mjs';

const file = new URL('../../contract/citations.json', import.meta.url);
const read = () => JSON.parse(readFileSync(file, 'utf8'));
const broken = (change) => {
  const contract = read();
  change(contract, contract.examples[0].answer);
  return citationErrors(contract).join('\n');
};

test('the contract as it stands has no mistake', () => {
  assert.deepEqual(citationErrors(read()), []);
});

test('an offset counted in code points is caught by the character outside the BMP', () => {
  const contract = read();
  const example = contract.examples.find((e) => [...e.text].length !== e.text.length);
  assert.ok(example, 'one example holds a character outside the BMP');
  for (const s of example.answer.spans) { s.start -= 1; s.end -= 1; }
  assert.match(citationErrors(contract).join('\n'), /text is not the slice/);
});

test('the mistakes a reader would pay for are each named', () => {
  assert.match(broken((c, a) => { a.spans[0].text = 'altro'; }), /text is not the slice/);
  assert.match(broken((c, a) => { a.spans[0].projection_start += 1; }), /projection's offsets/);
  assert.match(broken((c) => {
    c.examples.flatMap((e) => e.answer.spans).find((s) => s.status === 'unresolved').reason = null;
  }), /without a reason/);
  assert.match(broken((c, a) => { a.spans[0].norm = null; }), /without an identity/);
  assert.match(broken((c, a) => { a.spans.push(a.spans[0]); }), /overlaps/);
  assert.match(broken((c, a) => { a.counts.resolved = 0; }), /counts\.resolved/);
  assert.match(broken((c, a) => { a.sha256 = '0'.repeat(64); }), /sha256 is not/);
  assert.match(broken((c, a) => { a.spans[0].kind = 'legge'; }), /enumeration/);
  assert.match(broken((c, a) => { delete a.spans[0].status; }), /status: missing/);
  assert.match(broken((c) => { c.reasons.push('nuovo'); }), /reasons: the list and the schema differ/);
});

test('a field the schema does not name is an addition, not a mistake', () => {
  assert.equal(broken((c, a) => { a.spans[0].nuovo = true; }), '');
});
