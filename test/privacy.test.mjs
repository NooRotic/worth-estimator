import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// This page ships to a PUBLIC repo, so no committed file may carry the employer's
// name or its specific discount-policy wording. Forbidden strings are built from
// fragments so this guard file does not itself contain them.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = [
  'src/compute.js',
  'src/app.js',
  'index.html',
  'src/ui.css',
  'README.md',
  'test/compute.test.mjs',
];

const forbidden = [
  'V' + 'CA',
  'Family ' + 'Pet',
  'F' + 'PR',
  'Welling' + 'ton',
  'Newtown ' + 'Square',
  '10' + '% off',
  '20' + '% off',
];

test('committed files carry no employer name or discount-policy wording', () => {
  for (const f of FILES) {
    const text = readFileSync(join(root, f), 'utf8');
    for (const bad of forbidden) {
      assert.ok(!text.includes(bad), `${f} contains forbidden "${bad}"`);
    }
  }
});
