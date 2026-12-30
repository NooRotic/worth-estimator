// Pure calculation core for the work-value estimator.
// No DOM, no storage, no network — just numbers in, structured result out.
// Everything here is unit-tested in ../test/compute.test.mjs.

/**
 * Every line the estimator knows about, in display order.
 * tier 1 = the 1:1 headline (a requested one that isn't done comes off the bill).
 * tier 2 = revenue a shift touched but many hands moved (shown in dollars, flagged).
 * tier 3 = internal tasks, not billed per unit (counts only, never dollarized).
 * billable = has a rate field and contributes dollars (tiers 1 and 2).
 */
export const LINES = [
  { key: 'pps', label: 'Private play (PPS)', tier: 1, billable: true },

  { key: 'brushBelly', label: 'Brushing & belly rub', tier: 2, billable: true },
  { key: 'extraWalk', label: 'Extra walk', tier: 2, billable: true },
  { key: 'groupPlay', label: 'Group play (all-day)', tier: 2, billable: true },
  { key: 'halfGroupPlay', label: 'Group play (half-day)', tier: 2, billable: true },
  { key: 'daycareFull', label: 'Daycare day (full)', tier: 2, billable: true },
  { key: 'daycareHalf', label: 'Daycare day (half)', tier: 2, billable: true },
  { key: 'boardingNight', label: 'Boarding night', tier: 2, billable: true },

  { key: 'pulled', label: 'Dogs pulled', tier: 3, billable: false },
  { key: 'yardHours', label: 'Yard time (hours)', tier: 3, billable: false },
  { key: 'waterings', label: 'Waterings', tier: 3, billable: false },
  { key: 'feedings', label: 'Feedings', tier: 3, billable: false },
  { key: 'checkIns', label: 'Check-ins / outs', tier: 3, billable: false },
];

// Coerce any input to a safe, non-negative, finite number.
// A blank, NaN, Infinity (e.g. "1e999"), or negative becomes 0 — a value
// document should never show "$Infinity" or a negative dollar amount.
const num = (x) => {
  const n = Number(x);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// Round money to whole cents so a float like 3 * 0.1 never shows as 0.30000000000000004.
const cents = (n) => Math.round(n * 100) / 100;

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** Format a number as US dollars with separators and cents, e.g. 1234.5 -> "$1,234.50". */
export function formatUSD(n) {
  return usd.format(num(n));
}

/**
 * Turn raw totals and rates into the three-tier result.
 * @param {Record<string, number|string>} totals - count per LINES key
 * @param {Record<string, number|string>} rates  - rate per billable LINES key
 * @returns {{
 *   headline: {key:'pps', label:string, count:number, rate:number, dollars:number},
 *   shared: Array<{key:string, label:string, count:number, rate:number, dollars:number}>,
 *   sharedTotal: number,
 *   internal: Array<{key:string, label:string, count:number}>,
 * }}
 */
export function estimate(totals = {}, rates = {}) {
  const line = (key) => LINES.find((l) => l.key === key);

  const billableFor = (key) => {
    const count = num(totals[key]);
    const rate = num(rates[key]);
    return { key, label: line(key).label, count, rate, dollars: cents(count * rate) };
  };

  const headline = billableFor('pps');

  const shared = LINES.filter((l) => l.tier === 2).map((l) => billableFor(l.key));
  const sharedTotal = cents(shared.reduce((sum, s) => sum + s.dollars, 0));

  const internal = LINES.filter((l) => l.tier === 3).map((l) => ({
    key: l.key,
    label: l.label,
    count: num(totals[l.key]),
  }));

  return { headline, shared, sharedTotal, internal };
}

export const DISCOUNT_CAVEAT =
  'Gross list prices. Same-day multi-service discounts would lower actual billing, '
  + 'so this reads a little high.';

/** Plain-text summary for the clipboard — safe to paste into a note or email. */
export function summaryText(result, provenance = {}) {
  const { headline, shared, sharedTotal, internal } = result;
  const lines = [];

  lines.push('Work value estimate');
  if (provenance.shifts || provenance.since) {
    const bits = [];
    if (provenance.shifts) bits.push(`${provenance.shifts} shifts`);
    if (provenance.since) bits.push(`since ${provenance.since}`);
    lines.push(`(from ${bits.join(', ')}, per Runboard)`);
  }
  lines.push('');

  lines.push(
    `PPS (private play) — the 1:1 headline: ${headline.count} × ${formatUSD(
      headline.rate,
    )} = ${formatUSD(headline.dollars)}`,
  );
  lines.push('');

  lines.push(`Shared revenue my shifts touched (not mine alone): ${formatUSD(sharedTotal)}`);
  for (const s of shared) {
    if (s.count) {
      lines.push(`  - ${s.label}: ${s.count} × ${formatUSD(s.rate)} = ${formatUSD(s.dollars)}`);
    }
  }
  lines.push('');

  lines.push('Activity (not billed per unit):');
  for (const i of internal) {
    if (i.count) lines.push(`  - ${i.label}: ${i.count}`);
  }
  lines.push('');

  lines.push(DISCOUNT_CAVEAT);
  return lines.join('\n');
}
