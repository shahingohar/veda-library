# AGENTS.md — AI Contributor Guide for `veda-library`

This repository is an **AI-forward, open-source library** of printable worksheets and interactive learning games designed to be browsed directly on GitHub Pages and embedded in learning apps like [Veda](https://familyveda.com).

## Repository Philosophy

1. **Subject-only folders, multi-dimensional metadata**:
   - Organize content strictly under `items/<subject>/<slug>/` (e.g., `items/math/multiplication-arrays-worksheet/`).
   - **Never** create grade-based folders. Learning topics span grades; grades, topics, age ranges, skills, and standards live in `meta.json` and power cross-grade filtering in the static API.
2. **Deterministic templates over one-shot generation**:
   - Every worksheet and game is a tested, self-contained HTML/CSS/JS artifact using seeded randomization (`?seed=`) so it generates unlimited accurate problem sets at `$0` runtime cost.
3. **Zero external dependencies & sandbox-safe**:
   - No external CDNs, trackers, or build steps required for items. Interactive games must run cleanly inside `<iframe sandbox="allow-scripts">` and report completion via `shared/game-kit.js` (`VEDA_ACTIVITY_COMPLETE`).
4. **Static JSON API as single source of truth**:
   - `npm run build:api` compiles all `items/*/*/meta.json` files into `api/catalog.json`, `api/facets.json`, and `api/subjects/<subject>.json`.
   - Both the GitHub Pages viewer (`index.html`) and external apps (like Veda) fetch the exact same `api/catalog.json` endpoint.

## Reusable Agent Skills

Before creating or modifying content, read and follow the matching skill in `.agents/skills/`:

- **New Printable Worksheet**: `.agents/skills/create-printable-worksheet/SKILL.md`
- **New Interactive Game**: `.agents/skills/create-interactive-game/SKILL.md`
- **Validate & Rebuild API**: `.agents/skills/validate-and-index-library/SKILL.md`

## Required Checks Before Opening a PR

```bash
npm run build   # runs validate + regenerates api/*.json
npm test        # runs unit & integrity tests
```
