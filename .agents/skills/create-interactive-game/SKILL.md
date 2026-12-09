---
name: create-interactive-game
description: Creates a touch-friendly, sandbox-safe interactive learning game in veda-library under items/<subject>/<slug>/ using shared/game.css, shared/game-kit.js, and shared/components/* with Veda postMessage integration. Use whenever asked to author or generate a new interactive game.
---
# Create Interactive Learning Game

Build a joyful, touch-first, zero-dependency interactive learning game that works standalone on GitHub Pages AND safely inside a sandboxed `<iframe>` (`sandbox="allow-scripts"`) embedded in Veda or any third-party app.

## Core Design Principle: Intrinsic Integration (No Quiz Clones!)

Every game must teach through **intrinsic integration**: the core tactile mechanic *is* the concept, not a multiple-choice quiz with a decorative picture bolted on.

### Proven Elementary Game Archetypes
- **Virtual Manipulative & Construction**: Analog clocks, coin counters, fraction number lines, area/perimeter tile grids, snap-circuit breadboards, balance scales.
- **Word & Concept Transformer**: Tap/place a Magic-E tile onto a CVC word and watch the vowel lengthen and the SVG illustration morph; snap prefixes/roots/suffixes.
- **Living System / Simulation**: Place organisms into a food chain and watch energy pulse from Sun to Producer to Consumer; adjust temperature on a beaker of live particles.
- **Step-by-Step Algorithmic Sandbox**: Assemble command blocks and loops, press Run, and watch a character step tile-by-tile with live debugging highlights.

## Non-Negotiable Architecture Rules

1. **Subject-only folder structure**: Place the game at `items/<subject>/<slug>/` (NEVER nest under grade folders).
   - Directory must contain `meta.json` and `index.html`.
2. **Multi-dimensional metadata (`meta.json`)**:
   - Must validate cleanly against `schema/item-meta.schema.json`.
   - Set `"type": "game"`, `"supportsShuffle": true`, `"supportsAnswerKey": false`, `"embeddable": true`.
   - Include accurate `"topics"`, `"grades"`, `"ageRange"`, `"skills"`, and `"standards"`.
3. **Sandbox & Privacy Safety**:
   - Must run inside `<iframe sandbox="allow-scripts">` with NO access to `localStorage`, `document.cookie`, or parent DOM! Never assume `localStorage` is readable (wrap any optional access in `try/catch`).
   - Zero external network requests (no CDNs, remote fonts, remote images, or trackers). Use crisp inline SVG + Web Audio chimes + optional Web Speech Read Aloud.
4. **Standardized Veda `postMessage` Protocol (`../../../shared/game-kit.js`)**:
   - Link `../../../shared/game.css`.
   - Import `{ createRng, randomSeed, randInt, pick, shuffle, playTone, createVedaBridge, computeStars }` from `../../../shared/game-kit.js`.
   - Instantiate `const bridge = createVedaBridge({ itemId, skills })` (automatically installs throttled embedded pointer gaze tracking emitting `VEDA_ACTIVITY_GAZE`).
   - Call:
     - `bridge.ready()` on load (emits `VEDA_ACTIVITY_READY` and auto-reports height via `VEDA_RESIZE`)
     - `bridge.start({ totalRounds, seed })` when a game session starts
     - `bridge.progress({ round, totalRounds, score })` after each answered round
     - `bridge.feedback({ kind, streak, round, totalRounds, prompt, hintText })` on every notable learner event (`kind`: `'correct' | 'wrong' | 'hint' | 'streak' | 'nudge'`) so Veda's live companion can react!
     - `bridge.complete({ score, total, seed, details })` when the game finishes!
   - Use `computeStars(score, total)` (`>= 90%` -> 3 stars, `>= 60%` -> 2 stars, else 1 star) for the summary star display so in-game stars and Veda stay 100% aligned.
5. **Shared Components (`../../../shared/components/`)**:
   - **`juice.js`**: `launchConfetti(count?)`, `shakeEl(el)`, `popEl(el)`, `showFloatingBadge(anchorEl, text)`.
     - Use `popEl` + `playTone('correct', muted)` (or `'streak'` on 3+ streak!) + `showFloatingBadge` on wins; `launchConfetti()` on completion or hot streaks.
     - Use `shakeEl` + `playTone('wrong', muted)` gently on misses; `playTone('pop', muted)` on manipulative placements; `playTone('hint', muted)` on hints.
   - **`speech.js`**: `isSpeechSupported()`, `speakText(text, { muted, rate })`, `stopSpeech()`, `bindReadAloudButton(buttonEl, getText, isMuted)`.
     - Especially valuable for K-2 literacy & early math! Always use `speech.js` (never raw `window.speechSynthesis` without `try/catch`).
   - **`manipulatives.js`**:
     - `createAnalogClockSVG({ hours, minutes, showMinuteTicks, showMinuteNumbers, highlightHands })`
     - `createNumberLineSVG({ min, max, denominator, markerValue, showTicks, showLabels, hops })`
     - `createTapSlotController({ sourceSelector, slotSelector, container, onPlace, onClear })` — gives dual **tap-to-select -> tap-to-place** AND **HTML5 drag-and-drop** accessibility!
     - `createDifficultyBar({ container, levels, current, onChange })` — renders `.g-diff-group` / `.g-diff-btn` (`Warm-up`, `Practice`, `Challenge`).
6. **Difficulty Tiers & 2-Step Visual Scaffolding**:
   - Offer **3 difficulty tiers** (`Warm-up`, `Practice`, `Challenge`) using `createDifficultyBar`, or progressive round ramping within a session. Switching difficulty starts a clean new seeded round set and emits `bridge.start(...)`.
   - Implement **2-step visual scaffolding** on mistakes:
     - **1st wrong attempt**: Keep the round open! Show a concrete *visual* hint (e.g., highlight the minute ticks, show the hop arc on the number line, pulse the broken circuit gap), play `playTone('hint', muted)`, and emit `bridge.feedback({ kind: 'hint', ... })`.
     - **2nd wrong attempt**: Reveal and animate the correct visual model clearly, explain *why* in one warm sentence, emit `bridge.feedback({ kind: 'wrong', ... })`, and offer a **Next** button so the learner absorbs the concept without feeling punished.
7. **Pedagogical, Mobile & Accessibility Standards**:
   - **Mobile & iPad first**: Touch targets `>= 48px × 48px` (`.g-token`, `.g-slot`, `.g-btn`), **zero horizontal overflow** at `360px` (mobile) and `768px` (tablet).
   - **Short, joyful sessions**: 6–8 rounds (3–8 minutes), visible progress bar, streak pill (`.g-streak`), mute toggle, and celebratory summary screen with `computeStars(score, total)`, skills practiced, and **"Play Again (New Round)"**.
   - **Accessibility**: Semantic `<button>` elements, focus rings, keyboard reachability, and `aria-live="polite"` feedback regions.

## Implementation & Verification Checklist

1. Check `curriculum-map.json` to confirm the slug, standards, and mechanic avoid duplicating an existing item.
2. Create `items/<subject>/<slug>/meta.json` conforming to `schema/item-meta.schema.json`.
3. Create `items/<subject>/<slug>/index.html` using `shared/game.css`, `shared/game-kit.js`, and `shared/components/*`.
4. Run the mandatory browser playtest:
   ```bash
   node scripts/playtest.mjs --item=<subject>/<slug>
   ```
   Verify 0 console/page errors, 0 horizontal overflow on `360x780` and `768x1024`, `VEDA_ACTIVITY_READY` + `VEDA_ACTIVITY_START` emitted, and 0 external/failed network requests.
5. Run `validate-and-index-library` (`npm run build && npm test`) to validate schema, regenerate `api/*.json`, and run tests.
