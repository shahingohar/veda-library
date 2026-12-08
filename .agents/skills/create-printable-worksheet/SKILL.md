---
name: create-printable-worksheet
description: Creates a parameterized, deterministic, print-ready printable worksheet in veda-library under items/<subject>/<slug>/ using shared/worksheet.css and shared/worksheet-kit.js. Use whenever asked to author or generate a new printable worksheet.
---
# Create Printable Worksheet

Build a self-contained, zero-dependency, print-ready worksheet that produces unlimited verified problem variations via seeded randomization, includes a toggleable Answer Key, and prints cleanly onto US Letter / A4 paper.

## Non-Negotiable Architecture Rules

1. **Subject-only folder structure**: Place the worksheet at `items/<subject>/<slug>/` (NEVER nest under grade folders).
   - Valid subjects: `math`, `literacy`, `science`, `social-studies`, `art`, `logic`, `music`, `coding`.
   - Directory must contain exactly `meta.json` and `index.html` (plus optional local pure-JS generator module if testing math logic separately).
2. **Multi-dimensional metadata (`meta.json`)**:
   - Must validate cleanly against `schema/item-meta.schema.json`.
   - Set `"type": "worksheet"`, `"supportsShuffle": true`, `"supportsAnswerKey": true`, `"embeddable": true`.
   - List all applicable `"grades"` (array, e.g., `["kindergarten", "grade-1"]`), kebab-case `"topics"`, human-readable `"skills"`, and curriculum `"standards"` when applicable.
3. **Zero external network dependencies**:
   - Do NOT load external CDNs, remote fonts, remote images, or analytics scripts.
   - Use crisp inline SVG for all illustrations, diagrams, arrays, scales, and shapes so lines stay razor-sharp at 300+ DPI print resolution.
4. **Shared runtime kit**:
   - Link `../../../shared/worksheet.css` and load `../../../shared/worksheet-kit.js` (`type="module"`).
   - Use `initWorksheet({ itemId, defaultSeed, render })` from `worksheet-kit.js`, which wires:
     - Deterministic Mulberry32 PRNG (`rng`) seeded from `?seed=` (defaulting to a readable seed)
     - **Shuffle New Sheet** button (generates a new seed & updates `?seed=`)
     - **Show Answer Key** toggle (toggles `.show-answers` on `.sheet`)
     - **Print Worksheet** button (`window.print()`)
     - **Back to Library** link (hidden when embedded in an iframe or printing)
     - Optional `?answers=1` and `?autoprint=1` query params
5. **Print craftsmanship (`@media print`)**:
   - The `.sheet` container represents a clean US Letter page (`8.5in` width, `0.45in`–`0.55in` padding).
   - Every `.no-print` toolbar disappears in print.
   - Use crisp black/dark-slate ink (`#111827`) and light gray borders (`#cbd5e1`) on white paper so worksheets photocopy and print cleanly in black-and-white!
   - Never rely on color alone to convey a problem; use patterns, labels, and distinct shapes.
   - Include a clean header with worksheet title, **Name: ____________**, **Date: __________**, and a subtle footer with `Sheet Seed #` (so parents/teachers can reprint the exact matching answer key later!).
6. **Verified deterministic generation**:
   - NEVER hardcode answers separately from problem parameters. Compute every answer directly from the generated problem data structure in code.
   - Avoid duplicate problems within the same section (track a `Set` of problem keys).
   - Keep visual density age-appropriate:
     - `pre-k` – `grade-1`: large generous writing lines (`>= 18px` font, big illustrations, 6–8 items max per page).
     - `grade-2` – `grade-5`: clear 2-column grids, 8–12 problems max, space to show work.
     - `grade-6` – `grade-8`: structured multi-step boxes with workspace.

## Implementation Checklist

1. Create `items/<subject>/<slug>/meta.json` conforming to `schema/item-meta.schema.json`.
2. Create `items/<subject>/<slug>/index.html`:
   - Include `<meta charset="utf-8">` and responsive viewport meta.
   - Include `<link rel="stylesheet" href="../../../shared/worksheet.css">` and any minimal page-specific `<style>` (including `@media print` refinements if needed).
   - Build the toolbar (`<header class="ws-toolbar no-print">`) with IDs `ws-shuffle`, `ws-toggle-answers`, `ws-print`, and `ws-seed-badge`.
   - Build `<main class="sheet" id="ws-sheet">` with clean header (`Name` / `Date`), clearly numbered sections with brief kid-friendly directions, and `<div id="ws-content"></div>`.
   - Mark answer elements with class `ws-answer` (revealed only when `.sheet.show-answers` is active) and answer-highlight targets with `data-correct="true"`.
3. Run the `validate-and-index-library` skill (`npm run build && npm test`) to validate schema, HTML safety, regenerate `api/catalog.json`, and run tests.
