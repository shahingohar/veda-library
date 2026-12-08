import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, validateLibrary } from './validate.mjs';

const GRADE_ORDER = [
  'pre-k',
  'kindergarten',
  'grade-1',
  'grade-2',
  'grade-3',
  'grade-4',
  'grade-5',
  'grade-6',
  'grade-7',
  'grade-8',
];

function countBy(items, extractor, sortFn) {
  const counts = new Map();
  for (const item of items) {
    const vals = extractor(item);
    for (const v of vals) {
      counts.set(v, (counts.get(v) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort(sortFn || ((a, b) => a.value.localeCompare(b.value)));
}

export async function buildCatalog(rootDir = ROOT) {
  const { validItems, failures } = await validateLibrary(rootDir);
  if (failures.length > 0) {
    throw new Error(`Cannot build API; validation failed:\n- ${failures.join('\n- ')}`);
  }

  const facets = {
    subjects: countBy(validItems, (i) => [i.subject]),
    topics: countBy(validItems, (i) => i.topics),
    grades: countBy(
      validItems,
      (i) => i.grades,
      (a, b) => GRADE_ORDER.indexOf(a.value) - GRADE_ORDER.indexOf(b.value)
    ),
    types: countBy(validItems, (i) => [i.type]),
    difficulties: countBy(validItems, (i) => [i.difficulty]),
  };

  const catalog = {
    schemaVersion: '1.0.0',
    repository: 'shahingohar/veda-library',
    totalItems: validItems.length,
    facets,
    items: validItems,
  };

  const apiDir = path.join(rootDir, 'api');
  const subjectsDir = path.join(apiDir, 'subjects');
  await mkdir(subjectsDir, { recursive: true });

  await writeFile(path.join(apiDir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  await writeFile(
    path.join(apiDir, 'facets.json'),
    JSON.stringify({ schemaVersion: '1.0.0', totalItems: validItems.length, facets }, null, 2) + '\n',
    'utf8'
  );

  const bySubject = new Map();
  for (const item of validItems) {
    if (!bySubject.has(item.subject)) bySubject.set(item.subject, []);
    bySubject.get(item.subject).push(item);
  }
  for (const [subject, items] of bySubject.entries()) {
    await writeFile(
      path.join(subjectsDir, `${subject}.json`),
      JSON.stringify({ schemaVersion: '1.0.0', subject, totalItems: items.length, items }, null, 2) + '\n',
      'utf8'
    );
  }

  return catalog;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const catalog = await buildCatalog();
  console.log(
    `Built static API: api/catalog.json (${catalog.totalItems} items, ${catalog.facets.subjects.length} subject(s), ${catalog.facets.topics.length} topic(s)).`
  );
}
