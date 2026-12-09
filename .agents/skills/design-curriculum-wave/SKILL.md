---
name: design-curriculum-wave
description: Plans a cohesive wave of elementary K-5 learning games and worksheets in veda-library by consulting curriculum-map.json, mapping standards to tactile mechanics, and avoiding quiz-clones or duplicates. Use when designing new curriculum waves or prioritizing what to build next.
---
# Design a Curriculum Wave

Use this skill before authoring a batch of new items in `veda-library` so every addition fills a real K-5 standards gap with a genuinely distinct, tactile learning mechanic.

## Step 1: Audit Current Coverage in `curriculum-map.json`

1. Read `curriculum-map.json` at the repo root and compare `waves` (`foundation`, `wave-1`, `wave-2`, `wave-3`) against `items/*/*/meta.json`.
2. Check coverage balance across:
   - **Subjects**: `math`, `literacy`, `science`, `logic`, `social-studies` (plus `art`, `music`, `coding` when relevant).
   - **Grade bands**: Early elementary (`pre-k`, `kindergarten`, `grade-1`, `grade-2`) vs. upper elementary (`grade-3`, `grade-4`, `grade-5`).
   - **Types**: Pair high-impact interactive games with complementary printable worksheets when a skill benefits from offline pencil-and-paper reinforcement.
3. Never duplicate an existing `<subject>/<slug>` or re-skin the exact same standard + mechanic already covered by a shipped item.

## Step 2: Map Standards to Tactile, Intrinsically Integrated Mechanics

For every candidate item in the wave, define a crisp 5-field design spec before writing code:

| Field | Requirement |
|---|---|
| **Canonical ID** | `<subject>/<kebab-slug>-game` (or `-worksheet`), strictly under subject-only folders |
| **Target Standards & Grades** | Exact CCSS / NGSS / CSTA / C3 codes and realistic 1–3 grade span |
| **Core Manipulative Mechanic** | How the learner *acts on the concept directly* (e.g., rotating clock hands, placing coins, snapping circuit parts, plotting fraction pins, running command blocks) — **never** a plain 4-button text quiz |
| **Difficulty Tiers** | Concrete `Warm-up`, `Practice`, and `Challenge` parameter ranges (e.g., hours/half-hours -> 5-minute marks -> 1-minute & elapsed time) |
| **2-Step Visual Scaffold** | What the game visually highlights on miss #1 (hint) and animates on miss #2 (guided reveal) |

### Anti-Patterns to Reject During Wave Design
- **Quiz-Clone Rejection**: If replacing the SVG with plain text leaves the gameplay unchanged, redesign the mechanic until manipulating the visual *is* solving the problem.
- **Narrow Single-Fact Generators**: Every item must support seeded randomization (`?seed=`) generating varied, mathematically/scientifically verified rounds across replays.
- **Desktop-Only Interactions**: Any drag interaction must also work via tap-to-select -> tap-to-place (`createTapSlotController`) at `360px` mobile width.

## Step 3: Check Shared Engine Reuse

Before building bespoke widgets inside a single item, check `shared/components/`:
- `juice.js` (confetti, shake, pop, floating badges)
- `speech.js` (sandbox-safe Read Aloud button)
- `manipulatives.js` (analog clock SVG, number line SVG, tap/drag slot controller, difficulty bar)

If 2+ items in a planned wave share a new manipulative (e.g., ruler SVG, coordinate grid, base-ten blocks), propose adding it to `shared/components/manipulatives.js` first so every game benefits with zero duplication.

## Step 4: Update `curriculum-map.json`

Once the wave is approved or shipped:
1. Move completed items into the appropriate strand's `existingItems` (or mark the wave `"status": "shipped"`).
2. Record newly identified downstream gaps in the next planned wave so future waves remain intentional and balanced.
