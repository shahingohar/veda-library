/**
 * Veda Library — Shared Interactive Game Kit
 * Sandbox-safe (works inside <iframe sandbox="allow-scripts">), seeded PRNG,
 * Web Audio chimes, and standardized VEDA_ACTIVITY_* postMessage bridge.
 */

export { hashSeed, createRng, randomSeed, randInt, pick, shuffle } from './worksheet-kit.js';

let audioCtx = null;

/** Tone recipes. Kinds: correct, wrong, complete, tap, streak, pop, hint. Unknown kinds fall back to 'wrong'. */
const TONES = {
  correct: { notes: [523.25, 659.25, 783.99] },
  complete: { notes: [523.25, 659.25, 783.99, 1046.5] },
  tap: { notes: [440] },
  wrong: { notes: [260, 220], type: 'triangle' },
  // Cheerful ascending triad, a bit higher and snappier than 'correct'.
  streak: { notes: [659.25, 830.61, 987.77, 1318.51], step: 0.07, peak: 0.1, len: 0.2 },
  // Soft tactile tap/drop: short low-mid blip, quick decay.
  pop: { notes: [330, 262], step: 0.04, peak: 0.09, len: 0.1 },
  // Gentle warm double tone.
  hint: { notes: [392, 392], step: 0.16, peak: 0.07, len: 0.28 },
};

/** Single source of truth for stars so every game and Veda agree: >=90% 3, >=60% 2, else 1. */
export function computeStars(score, total) {
  const pct = total > 0 ? score / total : 0;
  return pct >= 0.9 ? 3 : pct >= 0.6 ? 2 : 1;
}

export function playTone(kind, muted = false) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) audioCtx = new AudioContextCtor();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const spec = TONES[kind] || TONES.wrong;
    const step = spec.step || 0.085;
    const peak = spec.peak || 0.11;

    spec.notes.forEach((freq, i) => {
      const t0 = now + i * step;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = spec.type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (spec.len || 0.22));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + (spec.len || 0.22) + 0.02);
    });
  } catch {
    // Ignore audio errors when blocked by browser policy.
  }
}

export function createVedaBridge({ itemId, skills = [] }) {
  if (typeof window !== 'undefined' && window.self !== window.top) {
    document.body.classList.add('is-embedded');
  }

  let startedAt = Date.now();

  function post(type, payload) {
    if (typeof window === 'undefined') return;
    const message = {
      source: 'veda-library',
      type,
      itemId,
      payload,
      timestamp: new Date().toISOString(),
    };
    try {
      window.parent.postMessage(message, '*');
    } catch {
      // Standalone mode.
    }
  }

  const FEEDBACK_KINDS = ['correct', 'wrong', 'hint', 'streak', 'nudge'];
  const clamp01 = (n) => Math.min(1, Math.max(0, Math.round(n * 100) / 100));

  // Automatic, throttled pointer gaze tracking (embedded only) so a companion can react to where the child is looking/touching.
  function installGazeTracking() {
    try {
      if (typeof window === 'undefined' || typeof document === 'undefined') return;
      if (window.self === window.top) return;
      if (window.__vedaGazeInstalled) return;
      window.__vedaGazeInstalled = true;
      let last = 0;
      const onMove = (e) => {
        try {
          const now = Date.now();
          if (e.type !== 'pointerdown' && now - last < 180) return;
          last = now;
          const w = window.innerWidth || document.documentElement.clientWidth || 1;
          const h = window.innerHeight || document.documentElement.clientHeight || 1;
          if (typeof e.clientX !== 'number' || typeof e.clientY !== 'number') return;
          post('VEDA_ACTIVITY_GAZE', { x: clamp01(e.clientX / w), y: clamp01(e.clientY / h) });
        } catch {
          // Never throw from a pointer handler.
        }
      };
      document.addEventListener('pointermove', onMove, { passive: true });
      document.addEventListener('pointerdown', onMove, { passive: true });
    } catch {
      // Gaze tracking is best-effort.
    }
  }

  function reportHeight() {
    if (typeof document === 'undefined') return;
    post('VEDA_RESIZE', { height: document.documentElement.scrollHeight });
  }

  installGazeTracking();

  return {
    ready() {
      post('VEDA_ACTIVITY_READY', { skills });
      reportHeight();
      if (typeof ResizeObserver !== 'undefined' && document.body) {
        const ro = new ResizeObserver(() => reportHeight());
        ro.observe(document.body);
      }
    },
    start({ totalRounds, seed }) {
      startedAt = Date.now();
      post('VEDA_ACTIVITY_START', { totalRounds, seed });
      reportHeight();
    },
    progress({ round, totalRounds, score }) {
      post('VEDA_ACTIVITY_PROGRESS', { round, totalRounds, score });
      reportHeight();
    },
    complete({ score, total, seed, details = {} }) {
      const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const accuracy = total > 0 ? Math.round((score / total) * 100) / 100 : 0;
      post('VEDA_ACTIVITY_COMPLETE', {
        score,
        total,
        accuracy,
        durationSec,
        seed,
        skills,
        details,
      });
      reportHeight();
    },
    /**
     * Child-facing feedback event so a companion (e.g. Veda's helper character) can react.
     * kind: 'correct' | 'wrong' | 'hint' | 'streak' | 'nudge'.
     */
    feedback({ kind, streak = 0, round, totalRounds, prompt, hintText } = {}) {
      const k = FEEDBACK_KINDS.includes(kind) ? kind : 'nudge';
      const payload = { kind: k, streak: Number(streak) || 0 };
      if (round !== undefined) payload.round = round;
      if (totalRounds !== undefined) payload.totalRounds = totalRounds;
      if (prompt !== undefined) payload.prompt = String(prompt).slice(0, 240);
      if (hintText !== undefined) payload.hintText = String(hintText).slice(0, 240);
      post('VEDA_ACTIVITY_FEEDBACK', payload);
    },
    computeStars,
    reportHeight,
  };
}
