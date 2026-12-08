# Veda Open Learning Library

An open-source, **AI-forward** library of deterministic **printable worksheets** and **interactive learning games** &mdash; hosted free on GitHub Pages with a static JSON API that powers both the built-in web viewer and apps like [Veda](https://familyveda.com).

- **Live Viewer**: https://shahingohar.github.io/veda-library/
- **Static JSON API**: https://shahingohar.github.io/veda-library/api/catalog.json

## Design Principles

1. **Subject-only folders, rich multi-dimensional metadata**:
   - Items live under `items/<subject>/<slug>/` (never grade folders).
   - Topics, multi-grade arrays (`grades`), `ageRange`, `skills`, and `standards` live in `meta.json` so learners and apps can filter across any dimension.
2. **Deterministic templates, not fragile one-shot generation**:
   - Printable worksheets use seeded randomization (`?seed=`) for unlimited fresh sheets, clean 1-page `@media print` layouts, and toggleable Answer Keys.
   - Interactive games are touch-first, zero-dependency, and run cleanly inside `<iframe sandbox="allow-scripts">`.
3. **Same Static API Everywhere**:
   - `npm run build:api` compiles every `items/*/*/meta.json` into `api/catalog.json`, `api/facets.json`, and `api/subjects/<subject>.json`.
   - The GitHub Pages viewer (`index.html`) fetches `./api/catalog.json` directly &mdash; the exact same endpoint external apps consume.
4. **AI-Forward Authoring via Reusable Skills**:
   - `.agents/skills/create-printable-worksheet/SKILL.md`
   - `.agents/skills/create-interactive-game/SKILL.md`
   - `.agents/skills/validate-and-index-library/SKILL.md`
   - See [AGENTS.md](AGENTS.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## Embedding Interactive Games

```html
<iframe
  src="https://shahingohar.github.io/veda-library/items/math/balance-scale-mass-game/index.html"
  sandbox="allow-scripts"
  style="width:100%;min-height:600px;border:0;"
></iframe>
```

Games emit standardized `postMessage` events (`VEDA_ACTIVITY_READY`, `VEDA_ACTIVITY_START`, `VEDA_ACTIVITY_PROGRESS`, `VEDA_ACTIVITY_COMPLETE`, `VEDA_RESIZE`) with `{ source: 'veda-library', type, itemId, payload, timestamp }`.

## Local Validation & Build

```bash
npm run build   # Validates all meta.json & HTML files and rebuilds api/*.json
npm test        # Runs automated test suite (Node built-in test runner)
```
