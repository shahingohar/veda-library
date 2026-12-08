---
name: validate-and-index-library
description: Validates all items/<subject>/<slug> worksheets and games against schema/item-meta.schema.json and HTML/security quality checks, regenerates the static JSON API (api/catalog.json, api/facets.json, api/subjects/*.json), and runs the test suite. Use after adding or editing any item in veda-library.
---
# Validate and Index Library

Run this workflow after adding, editing, or removing any worksheet or interactive game in `veda-library`.

## Steps

1. **Validate all items**:
   ```bash
   npm run validate
   ```
   Verifies for every directory under `items/<subject>/<slug>/`:
   - Folder layout is strictly `items/<subject>/<slug>/` (subject-only top-level directories, never grade directories).
   - `meta.json` conforms to `schema/item-meta.schema.json` (`id === "<subject>/<slug>"`, valid subject/grades/topics/ageRange/skills/version/date, no unknown properties).
   - `index.html` exists, has no forbidden external CDN/tracker URLs (`https://cdn...`, `google-analytics`, etc.), and references the right shared kit (`worksheet-kit.js` for worksheets, `game-kit.js` + `createVedaBridge` for games).
   - No duplicate IDs across the library.

2. **Rebuild the static JSON API**:
   ```bash
   npm run build:api
   ```
   Regenerates:
   - `api/catalog.json` — full item list + sorted facet lists (`subjects`, `topics`, `grades`, `types`, `difficulties`) used by both the GitHub Pages viewer (`index.html`) and external apps like Veda.
   - `api/facets.json` — lightweight facet counts.
   - `api/subjects/<subject>.json` — per-subject catalog slices.

3. **Run automated tests**:
   ```bash
   npm test
   ```
   Confirms schema validation, catalog API freshness, deterministic seeded PRNG, and problem-generator math integrity.

4. **Check git status**:
   Ensure the regenerated `api/` JSON files are committed alongside any added/updated items so raw GitHub and GitHub Pages stay in sync.
