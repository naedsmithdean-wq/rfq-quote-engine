// Guard for the AI step of the RFQ quote engine.
// The AI may only read lines from the RFQ (code, description, quantity, unit).
// It may never set a price: any price-like field it returns is ignored and flagged,
// because prices come only from the approved price table.
// Any broken answer throws, so the workflow reports a failure instead of building a wrong quote.

const PRICE_FIELD = /price|cost|amount|total|value/i;

function fail(message) {
  throw new Error('AI_VALIDATE: ' + message);
}

function parseAiAnswer(raw) {
  const text = String(raw ?? '').trim();
  if (!text) fail('empty AI answer');
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
  } catch (e) {
    fail('AI answer is not valid JSON');
  }
}

function validateAiLines(raw) {
  const ai = parseAiAnswer(raw);
  if (!ai || typeof ai !== 'object' || Array.isArray(ai) || !Array.isArray(ai.lines)) fail('missing "lines" array');
  if (ai.lines.length < 1 || ai.lines.length > 200) fail('lines must hold 1..200 items (got ' + ai.lines.length + ')');

  const seen = new Set();
  const review = [];
  const lines = ai.lines.map((l, i) => {
    const p = 'line ' + (i + 1) + ': ';
    if (!l || typeof l !== 'object' || Array.isArray(l)) fail(p + 'not an object');
    if (!Number.isInteger(l.line_no) || l.line_no < 1) fail(p + 'line_no must be an integer >= 1');
    if (l.code != null && typeof l.code !== 'string') fail(p + 'code must be a string or null');
    if (typeof l.description !== 'string' || !l.description.trim() || l.description.length > 200) fail(p + 'description must be a non-empty string up to 200 characters');
    if (typeof l.qty !== 'number' || !Number.isFinite(l.qty) || !(l.qty > 0)) fail(p + 'qty must be a number > 0');
    if (l.unit != null && typeof l.unit !== 'string') fail(p + 'unit must be a string or null');
    if (typeof l.confidence !== 'number' || !(l.confidence >= 0 && l.confidence <= 1)) fail(p + 'confidence must be a number 0..1');

    if (seen.has(l.line_no)) review.push({ line: l.line_no, reason: 'AI returned line number ' + l.line_no + ' more than once - check against the PDF' });
    seen.add(l.line_no);

    // Only the allowed fields are copied. A price from the AI is never used.
    return {
      line: l.line_no,
      code: String(l.code ?? '').trim(),
      description: l.description.trim(),
      qty: l.qty,
      unit: String(l.unit ?? '').trim(),
      confidence: l.confidence,
      source: 'AI',
      ai_price_ignored: Object.keys(l).some(k => PRICE_FIELD.test(k)),
    };
  });

  return { lines, review };
}

module.exports = { validateAiLines };
