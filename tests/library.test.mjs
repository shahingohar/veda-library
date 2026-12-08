import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, loadSchema, validateLibrary, validateMetaObject } from '../scripts/validate.mjs';
import { buildCatalog } from '../scripts/build-catalog.mjs';
import { createRng, randInt, shuffle } from '../shared/worksheet-kit.js';

test('all library items pass schema and HTML safety validation', async () => {
  const { validItems, failures } = await validateLibrary(ROOT);
  assert.deepEqual(failures, []);
  assert.ok(validItems.length >= 4, 'Expected at least 4 starter items');
});

test('validateMetaObject rejects grade folders or invalid fields', async () => {
  const schema = await loadSchema();
  const bad = {
    id: 'grade-3/demo',
    slug: 'demo',
    subject: 'grade-3',
    title: 'Bad',
    description: 'Too short',
    type: 'worksheet',
    topics: ['Bad Topic'],
    grades: ['grade-99'],
    ageRange: [10, 5],
    skills: [],
    difficulty: 'expert',
    estimatedMinutes: 0,
    version: '1.0',
    createdAt: '2026/12/08',
    unknownKey: true,
  };
  const errors = validateMetaObject(bad, schema, 'grade-3', 'demo');
  assert.ok(errors.some((e) => e.includes('Unknown property')));
  assert.ok(errors.some((e) => e.includes('"subject"')));
  assert.ok(errors.some((e) => e.includes('"ageRange"')));
  assert.ok(errors.some((e) => e.includes('"topics"')));
});

test('buildCatalog produces sorted facets and matches committed api/catalog.json', async () => {
  const fresh = await buildCatalog(ROOT);
  const onDisk = JSON.parse(await readFile(path.join(ROOT, 'api', 'catalog.json'), 'utf8'));
  assert.deepEqual(onDisk, fresh);
  assert.equal(fresh.totalItems, fresh.items.length);
  assert.ok(fresh.facets.subjects.some((s) => s.value === 'math' && s.count >= 4));
  assert.ok(fresh.facets.grades.some((g) => g.value === 'kindergarten'));
  assert.ok(fresh.facets.grades.some((g) => g.value === 'grade-3'));
  assert.ok(fresh.facets.topics.some((t) => t.value === 'arrays'));
  assert.ok(fresh.facets.topics.some((t) => t.value === 'mass'));
});

test('seeded PRNG is deterministic across runs', () => {
  const a = createRng('math/multiplication-arrays-worksheet:3015');
  const b = createRng('math/multiplication-arrays-worksheet:3015');
  const seqA = Array.from({ length: 20 }, () => randInt(a, 1, 100));
  const seqB = Array.from({ length: 20 }, () => randInt(b, 1, 100));
  assert.deepEqual(seqA, seqB);

  const list = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(shuffle(createRng('seed-x'), list), shuffle(createRng('seed-x'), list));
});
