import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, loadSchema, validateLibrary, validateMetaObject } from '../scripts/validate.mjs';
import { buildCatalog } from '../scripts/build-catalog.mjs';
import { buildCoverageReport } from '../scripts/coverage-report.mjs';
import { createRng, randInt, shuffle } from '../shared/worksheet-kit.js';

test('all library items pass schema and HTML safety validation', async () => {
  const { validItems, failures } = await validateLibrary(ROOT);
  assert.deepEqual(failures, []);
  assert.ok(validItems.length >= 89, `Expected at least 89 items, found ${validItems.length}`);

  const games = validItems.filter((i) => i.type === 'game');
  const worksheets = validItems.filter((i) => i.type === 'worksheet');
  assert.ok(games.length >= 51, `Expected at least 51 interactive games, found ${games.length}`);
  assert.ok(worksheets.length >= 38, `Expected at least 38 printable worksheets, found ${worksheets.length}`);

  const combos = new Set(validItems.map((i) => `${i.subject}:${i.type}`));
  for (const subject of ['math', 'literacy', 'science', 'logic', 'social-studies', 'art', 'music']) {
    assert.ok(
      validItems.some((i) => i.subject === subject),
      `Expected at least one ${subject} item`
    );
  }
  for (const type of ['worksheet', 'game']) {
    assert.ok(
      validItems.some((i) => i.type === type),
      `Expected at least one ${type} item`
    );
  }
  for (const combo of [
    'math:worksheet',
    'math:game',
    'literacy:worksheet',
    'literacy:game',
    'science:worksheet',
    'science:game',
    'logic:worksheet',
    'logic:game',
    'social-studies:worksheet',
    'social-studies:game',
    'art:game',
    'music:game',
  ]) {
    assert.ok(combos.has(combo), `Expected a ${combo} item`);
  }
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
  assert.ok(fresh.totalItems >= 89, `Expected >= 89 catalog items, found ${fresh.totalItems}`);

  const gameCount = fresh.items.filter((i) => i.type === 'game').length;
  const worksheetCount = fresh.items.filter((i) => i.type === 'worksheet').length;
  assert.ok(gameCount >= 51, `Expected >= 51 catalog games, found ${gameCount}`);
  assert.ok(worksheetCount >= 38, `Expected >= 38 catalog worksheets, found ${worksheetCount}`);

  assert.ok(fresh.facets.subjects.some((s) => s.value === 'math' && s.count >= 38));
  assert.ok(fresh.facets.subjects.some((s) => s.value === 'literacy' && s.count >= 20));
  assert.ok(fresh.facets.subjects.some((s) => s.value === 'science' && s.count >= 17));
  assert.ok(fresh.facets.subjects.some((s) => s.value === 'logic' && s.count >= 6));
  assert.ok(fresh.facets.subjects.some((s) => s.value === 'social-studies' && s.count >= 6));
  assert.ok(fresh.facets.subjects.some((s) => s.value === 'art' && s.count >= 1));
  assert.ok(fresh.facets.subjects.some((s) => s.value === 'music' && s.count >= 1));
  assert.ok(fresh.facets.topics.some((t) => t.value === 'phonics'));
  assert.ok(fresh.facets.topics.some((t) => t.value === 'fractions'));
  assert.ok(fresh.facets.topics.some((t) => t.value === 'number-bonds'));
  assert.ok(fresh.facets.topics.some((t) => t.value === 'coding'));
  assert.ok(fresh.facets.grades.some((g) => g.value === 'pre-k'));
  assert.ok(fresh.facets.grades.some((g) => g.value === 'kindergarten'));
  assert.ok(fresh.facets.grades.some((g) => g.value === 'grade-3'));
  assert.ok(fresh.facets.topics.some((t) => t.value === 'arrays'));
  assert.ok(fresh.facets.topics.some((t) => t.value === 'mass'));
});

test('curriculum-map.json parses cleanly and all shipped Wave 1-8 item IDs exist in api/catalog.json', async () => {
  const raw = await readFile(path.join(ROOT, 'curriculum-map.json'), 'utf8');
  const map = JSON.parse(raw);
  assert.ok(map && typeof map === 'object');
  assert.ok(map.subjects && typeof map.subjects === 'object');
  assert.ok(map.waves && typeof map.waves === 'object');

  const catalog = JSON.parse(await readFile(path.join(ROOT, 'api', 'catalog.json'), 'utf8'));
  const catalogIds = new Set(catalog.items.map((i) => i.id));

  assert.equal(map.waves.foundation?.status, 'shipped');
  assert.equal(map.waves['wave-1']?.status, 'shipped');
  assert.equal(map.waves['wave-2']?.status, 'shipped');
  assert.equal(map.waves['wave-3']?.status, 'shipped');
  assert.equal(map.waves['wave-4']?.status, 'shipped');
  assert.equal(map.waves['wave-5']?.status, 'shipped');
  assert.equal(map.waves['wave-6']?.status, 'shipped');
  assert.equal(map.waves['wave-7']?.status, 'shipped');
  assert.equal(map.waves['wave-8']?.status, 'shipped');

  const implementedIds = new Set();
  for (const waveKey of ['foundation', 'wave-1', 'wave-2', 'wave-3', 'wave-4', 'wave-5', 'wave-6', 'wave-7', 'wave-8']) {
    const wave = map.waves[waveKey];
    assert.ok(wave && Array.isArray(wave.items) && wave.items.length > 0, `Expected ${waveKey} wave items`);
    for (const id of wave.items) {
      assert.ok(catalogIds.has(id), `curriculum-map.json waves.${waveKey} references item "${id}" missing from api/catalog.json`);
      implementedIds.add(id);
    }
  }
  assert.ok(implementedIds.size >= 89, `Expected >= 89 implemented items in curriculum-map.json, found ${implementedIds.size}`);

  for (const [subjectKey, subjectDef] of Object.entries(map.subjects)) {
    assert.ok(Array.isArray(subjectDef.strands), `Subject "${subjectKey}" must define strands`);
    for (const strand of subjectDef.strands) {
      for (const id of strand.existingItems ?? []) {
        assert.ok(catalogIds.has(id), `Strand "${strand.strand}" existingItems references unknown item "${id}"`);
      }
      for (const entry of strand.wave1Items ?? []) {
        const id = typeof entry === 'string' ? entry : entry?.id;
        assert.ok(id && catalogIds.has(id), `Strand "${strand.strand}" wave1Items references unknown item "${id}"`);
      }
      for (const entry of strand.wave2Items ?? []) {
        const id = typeof entry === 'string' ? entry : entry?.id;
        assert.ok(id && catalogIds.has(id), `Strand "${strand.strand}" wave2Items references unknown item "${id}"`);
      }
    }
  }
});

test('api/coverage.json exists, parses cleanly, meets TK-5 targets, and matches buildCoverageReport()', async () => {
  const coveragePath = path.join(ROOT, 'api', 'coverage.json');
  await access(coveragePath);
  const onDisk = JSON.parse(await readFile(coveragePath, 'utf8'));
  const fresh = await buildCoverageReport(ROOT);

  assert.deepEqual(onDisk, fresh);
  assert.equal(fresh.overall.totalTopics, 40);
  assert.equal(fresh.overall.topicsWithGame, 40);
  assert.ok(fresh.overall.topicsWithWorksheet >= 38, `Expected overall.topicsWithWorksheet >= 38, found ${fresh.overall.topicsWithWorksheet}`);
  assert.ok(fresh.overall.topicsTwoPlus >= 38, `Expected overall.topicsTwoPlus >= 38, found ${fresh.overall.topicsTwoPlus}`);
  assert.ok(fresh.overall.totalGames >= 51, `Expected overall.totalGames >= 51, found ${fresh.overall.totalGames}`);
  assert.ok(fresh.overall.totalWorksheets >= 38, `Expected overall.totalWorksheets >= 38, found ${fresh.overall.totalWorksheets}`);
  assert.deepEqual(fresh.unmappedCatalogItems, []);
});

test('shared interactive game components exist', async () => {
  for (const name of ['juice.js', 'speech.js', 'manipulatives.js']) {
    const filePath = path.join(ROOT, 'shared', 'components', name);
    await access(filePath);
    const content = await readFile(filePath, 'utf8');
    assert.ok(content.trim().length > 0, `Expected shared/components/${name} to be non-empty`);
  }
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
