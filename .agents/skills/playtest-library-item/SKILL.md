---
name: playtest-library-item
description: Playtests one or all interactive games in veda-library using scripts/playtest.mjs in headless Chrome, verifying sandboxed iframe behavior, mobile/tablet layout, VEDA_ACTIVITY_* postMessage events, and pedagogical/mathematical accuracy. Use after creating or modifying any game.
---
# Playtest Library Item

Run automated headless Chrome verification AND a focused pedagogical & interaction audit before marking any interactive game ready.

## Step 1: Run the Headless Chrome Playtest Runner

Run against a single game:
```bash
node scripts/playtest.mjs --item=<subject>/<slug>
```
Or run against every game in the library:
```bash
npm run playtest
```

### What `scripts/playtest.mjs` Verifies Automatically
Each game is hosted inside a strict sandboxed iframe harness (`<iframe sandbox="allow-scripts" referrerpolicy="no-referrer">`) and tested on both **mobile (`360x780`)** and **tablet (`768x1024`)** viewports:
1. **Zero Runtime Errors**: `0` uncaught exceptions (`pageerror`) and `0` `console.error` / browser error logs.
2. **Zero Horizontal Overflow**: `scrollWidth <= clientWidth + 2` inside the sandboxed iframe on both `360x780` and `768x1024`.
3. **Standardized Veda Protocol**: `VEDA_ACTIVITY_READY` and `VEDA_ACTIVITY_START` emitted via `window.parent.postMessage` with `source: 'veda-library'` and exact matching `itemId`.
4. **Strict Zero-External-Network Privacy**: `0` failed local requests and `0` outbound requests to external hosts/CDNs.

## Step 2: Verify Pedagogical & Mathematical Correctness

Automated boot checks cannot catch subtle math or science bugs — audit the game's generator and answer checker directly:
- **Math invariants**:
  - Clocks: hour hand advances smoothly (`(hours % 12 + minutes / 60) * 30` deg); `12:xx` displays `12`, not `0`.
  - Money: integer cents arithmetic (`Math.round`) to avoid floating-point drift (`0.1 + 0.2 !== 0.3`).
  - Fractions: equivalence checked via cross-multiplication (`a * d === b * c`), never imprecise floats.
  - Area & Perimeter: unit square count equals area; exposed boundary edges equal perimeter (including composite/L-shapes).
- **Literacy & Science facts**:
  - Phonics/Magic-E pairs are real, age-appropriate English words (`cap`/`cape`, `kit`/`kite`, `hop`/`hope`, `tub`/`tube`).
  - Food chains flow in the scientifically accurate energy direction (`Sun -> Producer -> Primary Consumer -> Secondary/Apex Consumer`).
  - Circuits require a closed conductive path between both battery terminals; insulators break the loop cleanly.
- **Seed determinism**: Passing `?seed=4242` produces the exact same round sequence every load, and "Play Again" uses a fresh `randomSeed()`.

## Step 3: Verify Tactile UX & Full Session Loop

1. **Difficulty Tiers**: Switching between `Warm-up`, `Practice`, and `Challenge` cleanly resets round state, updates difficulty parameters, and emits `bridge.start(...)`.
2. **2-Step Scaffolding**:
   - First wrong attempt displays a helpful visual hint without penalizing or skipping the round, and emits `bridge.feedback({ kind: 'hint', ... })`.
   - Second wrong attempt reveals the visual solution warmly and emits `bridge.feedback({ kind: 'wrong', ... })`.
3. **Dual Accessibility**: Every manipulative supports tap-to-select -> tap-to-place AND drag-and-drop (or large `>= 48px` buttons) without overlapping controls on `360px` screens.
4. **Completion & Stars**: Finishing the final round emits `VEDA_ACTIVITY_COMPLETE` with accurate `score`, `total`, `accuracy`, `durationSec`, `seed`, and `skills`, and displays stars computed with `computeStars(score, total)`.

## Step 4: Final Validation Gate

After `playtest.mjs` passes, always run:
```bash
npm run validate
npm test
```
