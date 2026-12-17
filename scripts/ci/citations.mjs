// What contract/citations.json promises about itself: its examples have the shape of its schemas,
// and every offset is the one `offsets` describes. The core checks what it answers and the web what
// it draws with their own suites; an example that is wrong here would make both wrong.
import { createHash } from 'node:crypto';

const typeOf = (x) => (x === null ? 'null' : Array.isArray(x) ? 'array' : Number.isInteger(x) ? 'integer' : typeof x);

/** The keywords citations.json's schemas use, and no others. A field the schema does not name is allowed. */
export function shapeErrors(schema, value, path = '') {
  const errors = [];
  const type = typeOf(value);
  if ('const' in schema && value !== schema.const) errors.push(`${path}: not ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: ${JSON.stringify(value)} is not in the enumeration`);
  if (schema.type) {
    const types = [schema.type].flat();
    if (!types.includes(type) && !(type === 'integer' && types.includes('number'))) return [...errors, `${path}: ${type}, not ${types.join(' or ')}`];
  }
  if (type === 'integer' && 'minimum' in schema && value < schema.minimum) errors.push(`${path}: below ${schema.minimum}`);
  if (type === 'string' && schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${path}: does not match ${schema.pattern}`);
  if (type === 'array') {
    if ('maxItems' in schema && value.length > schema.maxItems) errors.push(`${path}: more than ${schema.maxItems} items`);
    if (schema.items) value.forEach((e, i) => errors.push(...shapeErrors(schema.items, e, `${path}[${i}]`)));
  }
  if (type === 'object') {
    for (const key of schema.required ?? []) if (!(key in value)) errors.push(`${path}/${key}: missing`);
    for (const [key, sub] of Object.entries(schema.properties ?? {})) if (key in value) errors.push(...shapeErrors(sub, value[key], `${path}/${key}`));
  }
  return errors;
}

const projected = (text) => text.replaceAll('\n', '').length;
// A decision's block is projected stripped of ASCII whitespace at its edges, as the decisions' reader does
// (surfaces.about): an offset in the blank before its first character projects to 0, one past its last to the end.
const EDGE = /^[ \t\n\r\f\v]*/;
function projector(text, surface) {
  if (surface !== 'decision') return (end) => projected(text.slice(0, end));
  const lead = text.match(EDGE)[0].length;
  const body = text.slice(lead).replace(/[ \t\n\r\f\v]*$/, '');
  return (end) => projected(body.slice(0, Math.max(0, Math.min(end - lead, body.length))));
}

export function citationErrors(contract) {
  const errors = [];
  const { request, response } = contract.schemas;
  const span = response.properties.items.items.properties.spans.items.properties;
  const sameSet = (name, a, b) => {
    if (JSON.stringify([...a].sort()) !== JSON.stringify([...b].sort())) errors.push(`${name}: the list and the schema differ`);
  };
  sameSet('item_statuses', contract.item_statuses.values, response.properties.items.items.properties.status.enum);
  sameSet('surfaces', contract.surfaces.values, request.properties.items.items.properties.context.properties.surface.enum);
  sameSet('kinds', contract.kinds, span.kind.enum);
  sameSet('span_statuses', contract.span_statuses.values, span.status.enum);
  sameSet('reasons', contract.reasons, span.reason.enum.filter((r) => r !== null));
  sameSet('deduced_rules', contract.deduced_rules, span.deduced.properties.rule.enum);
  if (request.properties.items.maxItems !== contract.max_items) errors.push('max_items: the list and the schema differ');

  const ids = new Set();
  for (const { id, text, context, answer } of contract.examples) {
    const at = `examples[${id}]`;
    if (ids.has(id)) errors.push(`${at}: the id appears twice`);
    ids.add(id);
    const shape = [
      ...shapeErrors(request, { contract: contract.contract, items: [{ sha256: answer.sha256, context }] }, at),
      ...shapeErrors(response, { contract: contract.contract, items: [answer] }, at),
    ];
    errors.push(...shape);
    if (shape.length) continue;
    if (answer.sha256 !== createHash('sha256').update(text, 'utf8').digest('hex')) errors.push(`${at}: sha256 is not the text's`);
    if (answer.text_length_utf16 !== text.length) errors.push(`${at}: text_length_utf16 is not the text's`);
    const counts = { resolved: 0, identified: 0, deduced: 0, unresolved: 0, generic: 0 };
    const project = projector(text, context.surface);
    let end = answer.region.start;
    for (const s of answer.spans) {
      const where = `${at}/${s.id}`;
      if (text.slice(s.start, s.end) !== s.text || !s.text) errors.push(`${where}: text is not the slice`);
      if (s.projection_start !== project(s.start) || s.projection_end !== project(s.end)) errors.push(`${where}: the projection's offsets are wrong`);
      if (s.start < end || s.end > answer.region.end) errors.push(`${where}: overlaps the span before it, or leaves the region`);
      end = s.end;
      const opens = s.status === 'resolved' || s.status === 'deduced';
      if (opens && s.reason !== null) errors.push(`${where}: ${s.status} with a reason`);
      if (!opens && s.reason === null && s.status !== 'identified') errors.push(`${where}: ${s.status} without a reason`);
      if ((s.status === 'deduced') !== (s.deduced !== null)) errors.push(`${where}: deduced and its rule go together`);
      if (opens && !s.norm && !s.decision) errors.push(`${where}: ${s.status} without an identity`);
      counts[s.kind === 'generico' ? 'generic' : s.status] += 1;
    }
    for (const [key, n] of Object.entries(counts)) if (answer.counts[key] !== n) errors.push(`${at}: counts.${key} is not ${n}`);
  }
  return errors;
}
