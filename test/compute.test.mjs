import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimate, formatUSD, summaryText, LINES } from '../src/compute.js';

test('pps headline is count * rate', () => {
  const r = estimate({ pps: 50 }, { pps: 7 });
  assert.equal(r.headline.dollars, 350);
});

test('shared tier sums each line and totals them', () => {
  const r = estimate({ brushBelly: 10, extraWalk: 5 }, { brushBelly: 3, extraWalk: 2 });
  const brush = r.shared.find((s) => s.key === 'brushBelly');
  assert.equal(brush.dollars, 30);
  assert.equal(r.sharedTotal, 30 + 10);
});

test('internal tier carries counts, never dollars', () => {
  const r = estimate({ pulled: 120, yardHours: 40 }, {});
  const pulled = r.internal.find((i) => i.key === 'pulled');
  assert.equal(pulled.count, 120);
  assert.equal('dollars' in pulled, false);
});

test('blank inputs give 0, not NaN', () => {
  const r = estimate({}, {});
  assert.equal(r.headline.dollars, 0);
  assert.equal(r.sharedTotal, 0);
  assert.ok(!Number.isNaN(r.sharedTotal));
});

test('an empty rate leaves the line at 0 but still present', () => {
  const r = estimate({ brushBelly: 10 }, {});
  const brush = r.shared.find((s) => s.key === 'brushBelly');
  assert.equal(brush.dollars, 0);
  assert.equal(brush.count, 10);
});

test('formatUSD shows separators and cents', () => {
  assert.equal(formatUSD(1234.5), '$1,234.50');
  assert.equal(formatUSD(0), '$0.00');
});

test('every LINES entry has a tier of 1, 2, or 3', () => {
  assert.ok(LINES.length > 0);
  assert.ok(LINES.every((l) => [1, 2, 3].includes(l.tier)));
  assert.equal(LINES.filter((l) => l.tier === 1).length, 1);
});

test('summary names the headline dollars and the shared caveat', () => {
  const s = summaryText(estimate({ pps: 50 }, { pps: 7 }));
  assert.match(s, /\$350\.00/);
  assert.match(s, /not mine alone/i);
});

test('num clamps non-finite and negative inputs to 0', () => {
  assert.equal(formatUSD('1e999'), '$0.00'); // Infinity -> 0
  const r = estimate({ pps: '-5' }, { pps: 7 });
  assert.equal(r.headline.count, 0);
  assert.equal(r.headline.dollars, 0);
});

test('estimate rounds line dollars to whole cents', () => {
  const r = estimate({ brushBelly: 3 }, { brushBelly: 0.1 });
  const brush = r.shared.find((s) => s.key === 'brushBelly');
  assert.equal(brush.dollars, 0.3);
});
