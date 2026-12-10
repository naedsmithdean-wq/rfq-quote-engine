// Run: node tests/validate_ai_lines.test.js
const assert = require('assert');
const { validateAiLines } = require('../src/validate_ai_lines');

const line = (o = {}) => ({ line_no: 1, code: 'BLT-M8X30', description: 'Hex bolt M8x30', qty: 300, unit: 'pcs', confidence: 0.95, ...o });
const ok = (name, fn) => { fn(); console.log('PASS ' + name); };
const throwsWith = (raw, part) => assert.throws(() => validateAiLines(raw), e => e.message.includes(part));

ok('clean answer is accepted', () => {
  const r = validateAiLines(JSON.stringify({ lines: [line(), line({ line_no: 2, code: 'NUT-M8', description: 'Nut M8' })] }));
  assert.strictEqual(r.lines.length, 2);
  assert.strictEqual(r.review.length, 0);
});
ok('answer wrapped in a code fence is accepted', () => {
  assert.strictEqual(validateAiLines('```json\n' + JSON.stringify({ lines: [line()] }) + '\n```').lines.length, 1);
});
ok('a price from the AI is dropped and flagged', () => {
  const r = validateAiLines(JSON.stringify({ lines: [line({ unit_price: 0.12 })] }));
  assert.strictEqual(r.lines[0].ai_price_ignored, true);
  assert.ok(!('unit_price' in r.lines[0]));
});
ok('line with no product code is kept, not lost', () => {
  const r = validateAiLines(JSON.stringify({ lines: [line({ code: null, description: 'Installation labour on site', qty: 2, unit: 'days' })] }));
  assert.strictEqual(r.lines[0].code, '');
});
ok('duplicate line number goes to review', () => {
  const r = validateAiLines(JSON.stringify({ lines: [line(), line()] }));
  assert.strictEqual(r.review.length, 1);
});
ok('empty answer fails', () => throwsWith('', 'empty AI answer'));
ok('broken JSON fails', () => throwsWith('{lines: [', 'not valid JSON'));
ok('missing lines array fails', () => throwsWith('{"items": []}', 'missing "lines"'));
ok('zero quantity fails', () => throwsWith(JSON.stringify({ lines: [line({ qty: 0 })] }), 'qty must be a number > 0'));
ok('quantity as text fails', () => throwsWith(JSON.stringify({ lines: [line({ qty: '1,000' })] }), 'qty must be a number > 0'));
ok('confidence out of range fails', () => throwsWith(JSON.stringify({ lines: [line({ confidence: 1.4 })] }), 'confidence'));
ok('empty description fails', () => throwsWith(JSON.stringify({ lines: [line({ description: '  ' })] }), 'description'));

console.log('all tests passed');
