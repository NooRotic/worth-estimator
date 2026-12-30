// DOM wiring for the work-value estimator.
// Builds the input fields from LINES (so they can't drift from the math),
// renders the three tiers, and persists everything to localStorage on this device.

import { LINES, estimate, formatUSD, summaryText, DISCOUNT_CAVEAT } from './compute.js';

const STORAGE_KEY = 'worth-estimator.v2';

// Neutral example rates — NOT a real price list, and deliberately not matching any real
// figure. The owner replaces these at runtime; their values live only on this device.
const DEFAULT_RATES = {
  pps: 9,
  brushBelly: 12,
  extraWalk: 6,
  groupPlay: 15,
  halfGroupPlay: 10,
  daycareFull: 22,
  daycareHalf: 14,
  boardingNight: 45,
};

const TIER_HEADERS = {
  1: 'The 1:1 headline',
  2: 'Shared — revenue a shift touches, not yours alone',
  3: 'Internal tasks — counted, not dollarized',
};

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  for (const kid of kids) n.append(kid);
  return n;
};

function numberField(idPrefix, key, label, value) {
  const input = el('input', {
    type: 'number', id: `${idPrefix}-${key}`, min: '0', step: 'any', inputmode: 'decimal',
    placeholder: '0',
  });
  if (value != null) input.value = String(value);
  return el('label', { class: 'field' }, el('span', { text: label }), input);
}

function buildTotals() {
  const host = $('totals');
  host.replaceChildren();
  for (const tier of [1, 2, 3]) {
    const group = el('div', { class: 'group' }, el('h3', { text: TIER_HEADERS[tier] }));
    if (tier === 2) {
      group.append(el('p', { class: 'note', text: 'Shown in dollars, but not yours alone.' }));
    }
    for (const l of LINES.filter((x) => x.tier === tier)) {
      group.append(numberField('t', l.key, l.label));
    }
    host.append(group);
  }
}

function buildRates(rates) {
  const host = $('rates');
  host.replaceChildren();
  for (const l of LINES.filter((x) => x.billable)) {
    host.append(numberField('r', l.key, l.label, rates[l.key] ?? ''));
  }
}

function readState() {
  const totals = {};
  const rates = {};
  for (const l of LINES) {
    const t = $(`t-${l.key}`);
    if (t) totals[l.key] = t.value;
    if (l.billable) {
      const r = $(`r-${l.key}`);
      if (r) rates[l.key] = r.value;
    }
  }
  const provenance = { shifts: $('p-shifts').value, since: $('p-since').value.trim() };
  return { totals, rates, provenance };
}

function currentResult() {
  const { totals, rates, provenance } = readState();
  return { result: estimate(totals, rates), provenance };
}

function render() {
  const { result, provenance } = currentResult();
  const { headline, shared, sharedTotal, internal } = result;
  const out = $('output');
  out.replaceChildren();

  // Headline
  out.append(
    el('div', { class: 'headline' },
      el('div', { class: 'headline-amount', text: formatUSD(headline.dollars) }),
      el('div', { class: 'headline-label',
        text: `PPS — ${headline.count} × ${formatUSD(headline.rate)} (the one you can stand behind)` }),
    ),
  );

  // Shared
  const sharedRows = shared.filter((s) => s.count);
  const sharedBox = el('div', { class: 'tier' },
    el('div', { class: 'tier-total' },
      el('span', { text: 'Shared revenue my shifts touched' }),
      el('strong', { text: formatUSD(sharedTotal) })),
    el('p', { class: 'note', text: 'Real dollars, but many hands — not mine alone.' }),
  );
  for (const s of sharedRows) {
    sharedBox.append(el('div', { class: 'line' },
      el('span', { text: s.label }),
      el('span', { text: `${s.count} × ${formatUSD(s.rate)} = ${formatUSD(s.dollars)}` })));
  }
  out.append(sharedBox);

  // Internal
  const internalRows = internal.filter((i) => i.count);
  if (internalRows.length) {
    const intBox = el('div', { class: 'tier' },
      el('div', { class: 'tier-total' }, el('span', { text: 'Activity (not billed per unit)' })));
    for (const i of internalRows) {
      intBox.append(el('div', { class: 'line' },
        el('span', { text: i.label }), el('span', { text: String(i.count) })));
    }
    out.append(intBox);
  }

  // Provenance + caveat
  if (provenance.shifts || provenance.since) {
    const bits = [];
    if (provenance.shifts) bits.push(`${provenance.shifts} shifts`);
    if (provenance.since) bits.push(`since ${provenance.since}`);
    out.append(el('p', { class: 'prov', text: `From ${bits.join(', ')}, per Runboard.` }));
  }
  out.append(el('p', { class: 'caveat', text: DISCOUNT_CAVEAT }));
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(readState()));
  } catch (_) {
    /* storage blocked (private mode) — the page still works, just won't remember */
  }
}

function load() {
  let saved = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch (_) {
    saved = null;
  }
  return saved;
}

function applyState(state) {
  const s = state || { totals: {}, rates: DEFAULT_RATES, provenance: {} };
  for (const l of LINES) {
    const t = $(`t-${l.key}`);
    if (t) t.value = s.totals?.[l.key] ?? '';
    if (l.billable) {
      const r = $(`r-${l.key}`);
      if (r) r.value = s.rates?.[l.key] ?? (DEFAULT_RATES[l.key] ?? '');
    }
  }
  $('p-shifts').value = s.provenance?.shifts ?? '';
  $('p-since').value = s.provenance?.since ?? '';
}

function copySummary() {
  const { result, provenance } = currentResult();
  const text = summaryText(result, provenance);
  const done = () => { $('copy-status').textContent = 'Copied to clipboard.'; };
  const fallback = () => {
    const ta = $('clip');
    ta.value = text;
    ta.focus();
    ta.select();
    try { document.execCommand('copy'); done(); }
    catch (_) { $('copy-status').textContent = 'Copy failed — select the text manually.'; }
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done, fallback);
  } else {
    fallback();
  }
}

function reset() {
  try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* ignore */ }
  buildRates(DEFAULT_RATES);
  for (const l of LINES) { const t = $(`t-${l.key}`); if (t) t.value = ''; }
  $('p-shifts').value = '';
  $('p-since').value = '';
  $('copy-status').textContent = '';
  render();
}

function init() {
  buildTotals();
  const saved = load();
  buildRates(saved?.rates ?? DEFAULT_RATES);
  applyState(saved);

  document.querySelector('main').addEventListener('input', () => { render(); save(); });
  $('copy').addEventListener('click', copySummary);
  $('reset').addEventListener('click', reset);

  render();
}

init();
