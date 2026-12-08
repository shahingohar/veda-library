/**
 * Veda Library — Shared Interactive Game Kit
 * Sandbox-safe (works inside <iframe sandbox="allow-scripts">), seeded PRNG,
 * Web Audio chimes, and standardized VEDA_ACTIVITY_* postMessage bridge.
 */

export { hashSeed, createRng, randomSeed, randInt, pick, shuffle } from './worksheet-kit.js';

let audioCtx = null;

export function playTone(kind, muted = false) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) audioCtx = new AudioContextCtor();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const notes =
      kind === 'correct'
        ? [523.25, 659.25, 783.99]
        : kind === 'complete'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'tap'
        ? [440]
        : [260, 220];

    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = kind === 'wrong' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.085);
      gain.gain.setValueAtTime(0.001, now + i * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.11, now + i * 0.085 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.085 + 0.22);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.24);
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

  function reportHeight() {
    if (typeof document === 'undefined') return;
    post('VEDA_RESIZE', { height: document.documentElement.scrollHeight });
  }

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
    reportHeight,
  };
}
