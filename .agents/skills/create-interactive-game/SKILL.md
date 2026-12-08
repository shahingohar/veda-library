---
name: create-interactive-game
description: Creates a touch-friendly, sandbox-safe interactive learning game in veda-library under items/<subject>/<slug>/ using shared/game.css and shared/game-kit.js with Veda postMessage integration. Use whenever asked to author or generate a new interactive game.
---
# Create Interactive Learning Game

Build a joyful, touch-first, zero-dependency interactive learning game that works standalone on GitHub Pages AND safely inside a sandboxed `<iframe>` (`sandbox="allow-scripts"`) embedded in Veda or any third-party app.

## Non-Negotiable Architecture Rules

1. **Subject-only folder structure**: Place the game at `items/<subject>/<slug>/` (NEVER nest under grade folders).
   - Directory must contain `meta.json` and `index.html`.
2. **Multi-dimensional metadata (`meta.json`)**:
   - Must validate cleanly against `schema/item-meta.schema.json`.
   - Set `"type": "game"`, `"supportsShuffle": true`, `"supportsAnswerKey": false`, `"embeddable": true`.
   - Include accurate `"topics"`, `"grades"`, `"ageRange"`, `"skills"`, and `"standards"`.
3. **Sandbox & Privacy Safety**:
   - Must run inside `<iframe sandbox="allow-scripts">` with NO access to `localStorage`, `document.cookie`, or parent DOM! Never assume `localStorage` is readable (always wrap any optional storage access in `try/catch`).
   - Zero external network requests (no CDNs, remote fonts, remote images, or trackers). Use crisp inline SVG + optional synthesized Web Audio API feedback (muted cleanly on failure).
4. **Standardized Veda `postMessage` Protocol**:
   - Link `../../../shared/game.css` and import `{ createRng, createVedaBridge, playTone }` from `../../../shared/game-kit.js`.
   - Instantiate `const bridge = createVedaBridge({ itemId, skills })`.
   - Call:
     - `bridge.ready()` on load (also auto-reports container height via `VEDA_RESIZE`)
     - `bridge.start({ totalRounds, seed })` when a game session starts
     - `bridge.progress({ round, totalRounds, score })` after each answered round
     - `bridge.complete({ score, total, accuracy, durationSec, seed, details })` when the game finishes!
   - All `postMessage` events follow `{ source: 'veda-library', type: 'VEDA_ACTIVITY_*', itemId, payload, timestamp }`.
5. **Pedagogical & Touch UX Standards**:
   - **Mobile & iPad first**: Touch targets `>= 48px × 48px`, zero horizontal overflow at `360px` width, crisp visual feedback on tap.
   - **Encouraging, never punishing**: Wrong answers should explain *why* visually (e.g., show the scale tilting too far or highlight the correct grouping) and let the learner understand before advancing.
   - **Clear progress & short sessions**: 6–8 rounds (3–8 minutes) with a visible progress bar, score/star indicator, and a celebratory completion screen showing accuracy, skills practiced, and a **"Play Again (New Round)"** button with a fresh seed.
   - **Accessibility**: Semantic `<button>` elements, keyboard support, high contrast, and `aria-live="polite"` feedback announcements.

## Implementation Checklist

1. Create `items/<subject>/<slug>/meta.json` conforming to `schema/item-meta.schema.json`.
2. Create `items/<subject>/<slug>/index.html` using `shared/game.css` and `shared/game-kit.js`:
   - Deterministic seeded round generator (`createRng(seed)` supporting `?seed=`).
   - Distinct visual interactive mechanic (e.g., animated SVG balance scale, clickable/draggable array grid, manipulatives — NEVER just a boring plain-text multiple-choice quiz!).
   - Sound mute toggle (gentle Web Audio chimes, off-able with 1 tap).
   - Full `bridge.ready()`, `bridge.start()`, `bridge.progress()`, and `bridge.complete()` integration.
3. Run the `validate-and-index-library` skill (`npm run build && npm test`) to validate schema, `postMessage` wiring, regenerate `api/catalog.json`, and run tests.
