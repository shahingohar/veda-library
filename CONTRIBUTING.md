# Contributing to Veda Open Learning Library

We welcome new printable worksheets, interactive learning games, accessibility improvements, and subject expansions from parents, teachers, developers, and AI coding agents!

## Quick Start

1. Pick a subject folder under `items/<subject>/` (`math`, `literacy`, `science`, `social-studies`, `art`, `logic`, `music`, `coding`). Never create grade folders.
2. Follow the relevant reusable skill:
   - Printable worksheet: `.agents/skills/create-printable-worksheet/SKILL.md`
   - Interactive game: `.agents/skills/create-interactive-game/SKILL.md`
3. Validate, rebuild the static API, and run tests:
   ```bash
   npm run build
   npm test
   ```
4. Commit your new item folder **and** the regenerated `api/*.json` files, then open a Pull Request.
