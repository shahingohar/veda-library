import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, validateLibrary } from './validate.mjs';

const SUBJECT_ORDER = ['math', 'literacy', 'science', 'logic', 'social-studies'];
const TK5_GRADES = [
  'pre-k',
  'kindergarten',
  'grade-1',
  'grade-2',
  'grade-3',
  'grade-4',
  'grade-5',
];

function pctOf(part, whole) {
  if (!whole) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

async function loadCatalogItems(rootDir) {
  const catalogPath = path.join(rootDir, 'api', 'catalog.json');
  try {
    const raw = await readFile(catalogPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.items)) {
      return parsed.items;
    }
  } catch {
    // Fall back to validating items directly from disk
  }
  const { validItems, failures } = await validateLibrary(rootDir);
  if (failures.length > 0) {
    throw new Error(`Cannot compute coverage; validation failed:\n- ${failures.join('\n- ')}`);
  }
  return validItems;
}

function summarizeTopics(topicRows, catalogItemsForScope) {
  const totalTopics = topicRows.length;
  const topicsWithGame = topicRows.filter((t) => t.hasGame).length;
  const topicsWithWorksheet = topicRows.filter((t) => t.hasWorksheet).length;
  const topicsTwoPlus = topicRows.filter((t) => t.meetsTwoPlus).length;

  const totalGames = catalogItemsForScope.filter((i) => i.type === 'game').length;
  const totalWorksheets = catalogItemsForScope.filter((i) => i.type === 'worksheet').length;
  const totalItems = catalogItemsForScope.length;

  return {
    totalTopics,
    topicsWithGame,
    topicsWithGamePct: pctOf(topicsWithGame, totalTopics),
    topicsWithWorksheet,
    topicsWithWorksheetPct: pctOf(topicsWithWorksheet, totalTopics),
    topicsTwoPlus,
    topicsTwoPlusPct: pctOf(topicsTwoPlus, totalTopics),
    totalGames,
    totalWorksheets,
    totalItems,
  };
}

export async function buildCoverageReport(rootDir = ROOT) {
  const [catalogItems, mapRaw] = await Promise.all([
    loadCatalogItems(rootDir),
    readFile(path.join(rootDir, 'curriculum-map.json'), 'utf8'),
  ]);

  const curriculumMap = JSON.parse(mapRaw);
  const rawTopics = Array.isArray(curriculumMap.topics) ? curriculumMap.topics : [];
  if (rawTopics.length === 0) {
    throw new Error('curriculum-map.json must define a non-empty "topics" array.');
  }

  const catalogById = new Map(catalogItems.map((item) => [item.id, item]));
  const mappedCatalogIds = new Set();

  const topics = rawTopics.map((topic) => {
    const targetGames = Number.isFinite(topic.targetGames) ? topic.targetGames : 1;
    const targetWorksheets = Number.isFinite(topic.targetWorksheets) ? topic.targetWorksheets : 1;
    const matchItemIds = Array.isArray(topic.matchItemIds) ? topic.matchItemIds : [];

    const matchedItems = [];
    const matchedItemIds = [];
    const missingItemIds = [];

    for (const id of matchItemIds) {
      const item = catalogById.get(id);
      if (item) {
        matchedItems.push(item);
        matchedItemIds.push(id);
        mappedCatalogIds.add(id);
      } else {
        missingItemIds.push(id);
      }
    }

    const gamesCount = matchedItems.filter((i) => i.type === 'game').length;
    const worksheetsCount = matchedItems.filter((i) => i.type === 'worksheet').length;
    const totalCount = matchedItems.length;
    const hasGame = gamesCount >= 1;
    const hasWorksheet = worksheetsCount >= 1;
    const meetsTwoPlus =
      totalCount >= 2 || (gamesCount >= targetGames && worksheetsCount >= targetWorksheets);

    const targetTotal = Math.max(1, targetGames + targetWorksheets);
    const cappedProgress =
      Math.min(gamesCount, targetGames) + Math.min(worksheetsCount, targetWorksheets);
    const pct = Math.min(100, Math.round((cappedProgress / targetTotal) * 100));

    return {
      id: topic.id,
      subject: topic.subject,
      title: topic.title,
      grades: topic.grades,
      targetGames,
      targetWorksheets,
      plannedWave: topic.plannedWave,
      gamesCount,
      worksheetsCount,
      totalCount,
      hasGame,
      hasWorksheet,
      meetsTwoPlus,
      pct,
      matchedItemIds,
      missingItemIds,
    };
  });

  const overall = summarizeTopics(topics, catalogItems);

  const bySubject = {};
  const subjectKeys = [
    ...SUBJECT_ORDER,
    ...Object.keys(curriculumMap.subjects || {}).filter((k) => !SUBJECT_ORDER.includes(k)),
  ];
  for (const subjectKey of subjectKeys) {
    const subjectTopics = topics.filter((t) => t.subject === subjectKey);
    const subjectItems = catalogItems.filter((i) => i.subject === subjectKey);
    const label = curriculumMap.subjects?.[subjectKey]?.label || subjectKey;
    bySubject[subjectKey] = {
      label,
      ...summarizeTopics(subjectTopics, subjectItems),
    };
  }

  const byGrade = {};
  for (const grade of TK5_GRADES) {
    const gradeItems = catalogItems.filter(
      (i) => Array.isArray(i.grades) && i.grades.includes(grade)
    );
    const gamesCount = gradeItems.filter((i) => i.type === 'game').length;
    const worksheetsCount = gradeItems.filter((i) => i.type === 'worksheet').length;
    byGrade[grade] = {
      totalItems: gradeItems.length,
      gamesCount,
      worksheetsCount,
    };
  }

  const unmappedCatalogItems = catalogItems
    .filter((item) => !mappedCatalogIds.has(item.id))
    .map((item) => item.id)
    .sort();

  const report = {
    schemaVersion: '1.0.0',
    curriculumUpdatedAt: curriculumMap.updatedAt || null,
    overall,
    bySubject,
    byGrade,
    topics,
    unmappedCatalogItems,
  };

  const apiDir = path.join(rootDir, 'api');
  await mkdir(apiDir, { recursive: true });
  await writeFile(
    path.join(apiDir, 'coverage.json'),
    JSON.stringify(report, null, 2) + '\n',
    'utf8'
  );

  return report;
}

export function formatCoverageTable(report) {
  const { overall, bySubject, byGrade, unmappedCatalogItems } = report;
  const lines = [];
  lines.push('TK-Grade 5 Curriculum Coverage Report (api/coverage.json)');
  lines.push('='.repeat(74));
  lines.push(
    `Overall: ${overall.totalItems} items (${overall.totalGames} games, ${overall.totalWorksheets} worksheets) across ${overall.totalTopics} topics`
  );
  lines.push(
    `  Games: ${overall.topicsWithGame}/${overall.totalTopics} (${overall.topicsWithGamePct}%) | Worksheets: ${overall.topicsWithWorksheet}/${overall.totalTopics} (${overall.topicsWithWorksheetPct}%) | 2+ Items/Topic: ${overall.topicsTwoPlus}/${overall.totalTopics} (${overall.topicsTwoPlusPct}%)`
  );
  lines.push('');
  lines.push(
    'Subject'.padEnd(16) +
      'Topics'.padStart(7) +
      'Games>=1'.padStart(14) +
      'Wksh>=1'.padStart(14) +
      '2+ Items'.padStart(14) +
      'Items'.padStart(9)
  );
  lines.push('-'.repeat(74));
  for (const [key, s] of Object.entries(bySubject)) {
    lines.push(
      key.padEnd(16) +
        String(s.totalTopics).padStart(7) +
        `${s.topicsWithGame}/${s.totalTopics} (${s.topicsWithGamePct}%)`.padStart(14) +
        `${s.topicsWithWorksheet}/${s.totalTopics} (${s.topicsWithWorksheetPct}%)`.padStart(14) +
        `${s.topicsTwoPlus}/${s.totalTopics} (${s.topicsTwoPlusPct}%)`.padStart(14) +
        String(s.totalItems).padStart(9)
    );
  }
  lines.push('');
  lines.push(
    'By Grade: ' +
      Object.entries(byGrade)
        .map(([g, d]) => `${g}=${d.totalItems}(${d.gamesCount}g/${d.worksheetsCount}w)`)
        .join(', ')
  );
  if (unmappedCatalogItems.length > 0) {
    lines.push(`Warning: ${unmappedCatalogItems.length} unmapped catalog item(s): ${unmappedCatalogItems.join(', ')}`);
  }
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await buildCoverageReport();
  console.log(formatCoverageTable(report));
}
