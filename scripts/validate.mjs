import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
const ITEMS_DIR = path.join(ROOT, 'items');
const SCHEMA_PATH = path.join(ROOT, 'schema', 'item-meta.schema.json');

const FORBIDDEN_HTML_PATTERNS = [
  { name: 'Google Analytics / GTM', re: /googletagmanager\.com|google-analytics\.com/i },
  { name: 'External CDN script/style', re: /https?:\/\/(?:cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.googleapis\.com)/i },
  { name: 'Inline eval()', re: /\beval\s*\(/ },
];

export async function loadSchema() {
  return JSON.parse(await readFile(SCHEMA_PATH, 'utf8'));
}

export function validateMetaObject(meta, schema, expectedSubject, expectedSlug) {
  const errors = [];
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return ['meta.json must be a JSON object'];
  }

  const allowedKeys = new Set(Object.keys(schema.properties));
  for (const key of Object.keys(meta)) {
    if (!allowedKeys.has(key)) errors.push(`Unknown property "${key}"`);
  }
  for (const req of schema.required) {
    if (!(req in meta)) errors.push(`Missing required property "${req}"`);
  }

  const props = schema.properties;
  const checkStr = (key, val) => {
    const spec = props[key];
    if (typeof val !== 'string') {
      errors.push(`"${key}" must be a string`);
      return;
    }
    if (spec.minLength && val.length < spec.minLength) errors.push(`"${key}" is shorter than ${spec.minLength}`);
    if (spec.maxLength && val.length > spec.maxLength) errors.push(`"${key}" exceeds ${spec.maxLength} chars`);
    if (spec.pattern && !new RegExp(spec.pattern).test(val)) errors.push(`"${key}" does not match pattern ${spec.pattern}`);
    if (spec.enum && !spec.enum.includes(val)) errors.push(`"${key}" must be one of [${spec.enum.join(', ')}]`);
  };

  for (const key of ['id', 'slug', 'subject', 'title', 'description', 'type', 'difficulty', 'version', 'createdAt', 'author']) {
    if (key in meta) checkStr(key, meta[key]);
  }

  if (meta.subject !== expectedSubject) {
    errors.push(`"subject" (${meta.subject}) must match parent folder "${expectedSubject}"`);
  }
  if (meta.slug !== expectedSlug) {
    errors.push(`"slug" (${meta.slug}) must match item folder "${expectedSlug}"`);
  }
  if (meta.id !== `${expectedSubject}/${expectedSlug}`) {
    errors.push(`"id" (${meta.id}) must equal "${expectedSubject}/${expectedSlug}"`);
  }

  if ('estimatedMinutes' in meta) {
    if (!Number.isInteger(meta.estimatedMinutes) || meta.estimatedMinutes < 1 || meta.estimatedMinutes > 60) {
      errors.push('"estimatedMinutes" must be an integer between 1 and 60');
    }
  }

  if ('ageRange' in meta) {
    if (
      !Array.isArray(meta.ageRange) ||
      meta.ageRange.length !== 2 ||
      !Number.isInteger(meta.ageRange[0]) ||
      !Number.isInteger(meta.ageRange[1]) ||
      meta.ageRange[0] < 3 ||
      meta.ageRange[1] > 16 ||
      meta.ageRange[0] > meta.ageRange[1]
    ) {
      errors.push('"ageRange" must be [minAge, maxAge] integers within 3..16 with min <= max');
    }
  }

  for (const arrKey of ['topics', 'grades', 'skills', 'standards']) {
    if (!(arrKey in meta)) continue;
    const spec = props[arrKey];
    const arr = meta[arrKey];
    if (!Array.isArray(arr)) {
      errors.push(`"${arrKey}" must be an array`);
      continue;
    }
    if (spec.minItems && arr.length < spec.minItems) errors.push(`"${arrKey}" needs at least ${spec.minItems} item(s)`);
    if (spec.maxItems && arr.length > spec.maxItems) errors.push(`"${arrKey}" exceeds max ${spec.maxItems} item(s)`);
    if (spec.uniqueItems && new Set(arr).size !== arr.length) errors.push(`"${arrKey}" contains duplicates`);
    for (const entry of arr) {
      if (typeof entry !== 'string') {
        errors.push(`"${arrKey}" entries must be strings`);
        continue;
      }
      if (spec.items.minLength && entry.length < spec.items.minLength) errors.push(`"${arrKey}" entry "${entry}" too short`);
      if (spec.items.maxLength && entry.length > spec.items.maxLength) errors.push(`"${arrKey}" entry "${entry}" too long`);
      if (spec.items.pattern && !new RegExp(spec.items.pattern).test(entry)) {
        errors.push(`"${arrKey}" entry "${entry}" must match ${spec.items.pattern}`);
      }
      if (spec.items.enum && !spec.items.enum.includes(entry)) {
        errors.push(`"${arrKey}" entry "${entry}" must be one of [${spec.items.enum.join(', ')}]`);
      }
    }
  }

  for (const boolKey of ['supportsShuffle', 'supportsAnswerKey', 'embeddable']) {
    if (boolKey in meta && typeof meta[boolKey] !== 'boolean') {
      errors.push(`"${boolKey}" must be a boolean`);
    }
  }

  return errors;
}

export async function validateLibrary(rootDir = ROOT) {
  const schema = await loadSchema();
  const allowedSubjects = new Set(schema.properties.subject.enum);
  const itemsDir = path.join(rootDir, 'items');
  const failures = [];
  const validItems = [];
  const seenIds = new Set();

  let subjectEntries = [];
  try {
    subjectEntries = await readdir(itemsDir, { withFileTypes: true });
  } catch {
    return { validItems: [], failures: ['Missing items/ directory'] };
  }

  for (const subjEntry of subjectEntries) {
    if (subjEntry.name.startsWith('.')) continue;
    if (!subjEntry.isDirectory()) {
      failures.push(`items/${subjEntry.name}: unexpected file at subject level`);
      continue;
    }
    if (!allowedSubjects.has(subjEntry.name)) {
      failures.push(`items/${subjEntry.name}: invalid subject folder (folders must be subjects, never grades)`);
      continue;
    }

    const subjPath = path.join(itemsDir, subjEntry.name);
    const slugEntries = await readdir(subjPath, { withFileTypes: true });
    for (const slugEntry of slugEntries) {
      if (slugEntry.name.startsWith('.')) continue;
      if (!slugEntry.isDirectory()) {
        failures.push(`items/${subjEntry.name}/${slugEntry.name}: unexpected file; items must be directories`);
        continue;
      }

      const itemPath = path.join(subjPath, slugEntry.name);
      const relPrefix = `items/${subjEntry.name}/${slugEntry.name}`;
      const metaPath = path.join(itemPath, 'meta.json');
      const htmlPath = path.join(itemPath, 'index.html');

      let meta;
      try {
        meta = JSON.parse(await readFile(metaPath, 'utf8'));
      } catch (err) {
        failures.push(`${relPrefix}/meta.json: cannot read/parse JSON (${err.message})`);
        continue;
      }

      const metaErrors = validateMetaObject(meta, schema, subjEntry.name, slugEntry.name);
      for (const e of metaErrors) failures.push(`${relPrefix}/meta.json: ${e}`);

      if (seenIds.has(meta.id)) {
        failures.push(`${relPrefix}/meta.json: duplicate id "${meta.id}"`);
      }
      seenIds.add(meta.id);

      let html;
      try {
        const s = await stat(htmlPath);
        if (!s.isFile()) throw new Error('not a file');
        html = await readFile(htmlPath, 'utf8');
      } catch {
        failures.push(`${relPrefix}/index.html: missing required index.html`);
        continue;
      }

      for (const rule of FORBIDDEN_HTML_PATTERNS) {
        if (rule.re.test(html)) {
          failures.push(`${relPrefix}/index.html: forbidden pattern (${rule.name})`);
        }
      }

      if (meta.type === 'worksheet') {
        if (!html.includes('worksheet-kit.js') || !html.includes('worksheet.css')) {
          failures.push(`${relPrefix}/index.html: worksheet must reference shared/worksheet.css and shared/worksheet-kit.js`);
        }
      } else if (meta.type === 'game') {
        if (!html.includes('game-kit.js') || !html.includes('createVedaBridge')) {
          failures.push(`${relPrefix}/index.html: game must use shared/game-kit.js and createVedaBridge`);
        }
      }

      validItems.push({
        ...meta,
        url: `${relPrefix}/index.html`,
      });
    }
  }

  validItems.sort((a, b) => a.id.localeCompare(b.id));
  return { validItems, failures };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { validItems, failures } = await validateLibrary();
  if (failures.length > 0) {
    console.error(`Validation failed with ${failures.length} issue(s):`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`Validated ${validItems.length} library item(s) with 0 errors.`);
}
