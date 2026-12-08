/**
 * Veda Library — Shared Printable Worksheet Runtime Kit
 * Zero-dependency seeded PRNG + toolbar controls (Shuffle, Answer Key, Print).
 */

export function hashSeed(input) {
  const str = String(input ?? 'veda-1');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seedInput) {
  let a = hashSeed(seedInput) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function shuffle(rng, list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function initWorksheet({ itemId, defaultSeed = '1042', render }) {
  if (typeof window === 'undefined') return;

  if (window.self !== window.top) {
    document.body.classList.add('is-embedded');
  }

  const params = new URLSearchParams(window.location.search);
  let currentSeed = params.get('seed') || defaultSeed;
  let showAnswers = params.get('answers') === '1';

  const sheetEl = document.getElementById('ws-sheet');
  const contentEl = document.getElementById('ws-content');
  const seedBadgeEl = document.getElementById('ws-seed-badge');
  const footerSeedEl = document.getElementById('ws-footer-seed');
  const shuffleBtn = document.getElementById('ws-shuffle');
  const answersBtn = document.getElementById('ws-toggle-answers');
  const printBtn = document.getElementById('ws-print');

  function syncUrl() {
    try {
      const next = new URL(window.location.href);
      next.searchParams.set('seed', currentSeed);
      if (showAnswers) {
        next.searchParams.set('answers', '1');
      } else {
        next.searchParams.delete('answers');
      }
      window.history.replaceState({}, '', next.toString());
    } catch {
      // Sandboxed iframes with opaque origins may disallow replaceState.
    }
  }

  function applyAnswerState() {
    if (sheetEl) sheetEl.classList.toggle('show-answers', showAnswers);
    if (answersBtn) {
      answersBtn.setAttribute('aria-pressed', String(showAnswers));
      answersBtn.textContent = showAnswers ? 'Hide Answer Key' : 'Show Answer Key';
    }
  }

  function renderCurrent() {
    const rng = createRng(`${itemId}:${currentSeed}`);
    if (seedBadgeEl) seedBadgeEl.textContent = `Sheet #${currentSeed}`;
    if (footerSeedEl) footerSeedEl.textContent = `Sheet #${currentSeed}`;
    if (contentEl) {
      render({
        rng,
        seed: currentSeed,
        container: contentEl,
        randInt: (min, max) => randInt(rng, min, max),
        pick: (list) => pick(rng, list),
        shuffle: (list) => shuffle(rng, list),
      });
    }
    applyAnswerState();
    syncUrl();
    try {
      window.parent.postMessage(
        {
          source: 'veda-library',
          type: 'VEDA_RESIZE',
          itemId,
          payload: { height: document.documentElement.scrollHeight },
          timestamp: new Date().toISOString(),
        },
        '*'
      );
    } catch {
      // Ignore when standalone.
    }
  }

  shuffleBtn?.addEventListener('click', () => {
    currentSeed = randomSeed();
    renderCurrent();
  });

  answersBtn?.addEventListener('click', () => {
    showAnswers = !showAnswers;
    applyAnswerState();
    syncUrl();
  });

  printBtn?.addEventListener('click', () => {
    window.print();
  });

  renderCurrent();

  if (params.get('autoprint') === '1') {
    setTimeout(() => window.print(), 250);
  }
}
