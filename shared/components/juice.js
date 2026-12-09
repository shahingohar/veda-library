/**
 * Veda Library — Shared Tactile "Juice" Micro-Interactions
 * Zero external dependencies, sandbox-safe, respects prefers-reduced-motion.
 */

const CONFETTI_COLORS = [
  '#4f46e5',
  '#0d9488',
  '#f59e0b',
  '#ec4899',
  '#16a34a',
  '#38bdf8',
  '#fb7185',
];

function prefersReducedMotion() {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

/**
 * Fires a lightweight HTML5 Canvas confetti burst that self-cleans after ~1.6s.
 * Respects `prefers-reduced-motion` and never throws in headless/sandboxed iframes.
 *
 * @param {number} [count=48] Number of confetti particles to emit (clamped 8..120).
 */
export function launchConfetti(count = 48) {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) {
    return;
  }
  if (prefersReducedMotion()) return;

  try {
    const n = Math.max(8, Math.min(120, Math.round(Number(count) || 48)));
    const canvas = document.createElement('canvas');
    canvas.className = 'g-confetti-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth || document.documentElement.clientWidth || 360;
    const height = window.innerHeight || document.documentElement.clientHeight || 640;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    document.body.appendChild(canvas);

    const originX = width * 0.5;
    const originY = Math.min(height * 0.32, 220);

    const particles = Array.from({ length: n }, (_, i) => {
      const spread = (Math.random() - 0.5) * Math.PI * 1.15;
      const speed = 3.2 + Math.random() * 5.8;
      return {
        x: originX + (Math.random() - 0.5) * 60,
        y: originY + (Math.random() - 0.5) * 20,
        vx: Math.sin(spread) * speed * 1.35,
        vy: -Math.cos(spread) * speed - 1.5,
        size: 6 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.28,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        shape: i % 3, // 0 = rect, 1 = circle, 2 = strip
      };
    });

    const DURATION_MS = 1600;
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let rafId = 0;

    const cleanup = () => {
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      if (canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
    };

    const tick = (nowTs) => {
      const now = typeof nowTs === 'number' ? nowTs : Date.now();
      const elapsed = now - start;
      if (elapsed >= DURATION_MS) {
        cleanup();
        return;
      }

      const progress = elapsed / DURATION_MS;
      const alpha = progress > 0.65 ? Math.max(0, 1 - (progress - 0.65) / 0.35) : 1;

      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = alpha;

      for (const p of particles) {
        p.vy += 0.22; // gravity
        p.vx *= 0.99; // light drag
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 2) {
          ctx.fillRect(-p.size * 0.65, -p.size * 0.22, p.size * 1.3, p.size * 0.44);
        } else {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
        }
        ctx.restore();
      }

      if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(tick);
      } else {
        cleanup();
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(tick);
    } else {
      cleanup();
    }
    // Safety fallback in case tab is backgrounded and rAF pauses.
    setTimeout(cleanup, DURATION_MS + 350);
  } catch {
    // Decorative effect must never disrupt gameplay.
  }
}

function triggerClassAnimation(el, className, fallbackMs = 450) {
  if (!el || !el.classList) return;
  try {
    el.classList.remove(className);
    // Force reflow so rapid re-triggers restart the CSS keyframe.
    void el.offsetWidth;
    el.classList.add(className);

    let done = false;
    const clear = () => {
      if (done) return;
      done = true;
      el.classList.remove(className);
      el.removeEventListener('animationend', clear);
    };
    el.addEventListener('animationend', clear, { once: true });
    setTimeout(clear, fallbackMs);
  } catch {
    // Ignore DOM animation errors.
  }
}

/**
 * Applies a gentle horizontal shake animation (`.g-shake`) to an element.
 * @param {Element | null | undefined} el
 */
export function shakeEl(el) {
  triggerClassAnimation(el, 'g-shake', 420);
}

/**
 * Applies a celebratory pop/bounce animation (`.g-pop`) to an element.
 * @param {Element | null | undefined} el
 */
export function popEl(el) {
  triggerClassAnimation(el, 'g-pop', 380);
}

/**
 * Shows a floating badge (e.g. "+1", "3x Streak!") above an anchor element and auto-removes it.
 * Positions via fixed coordinates clamped inside the viewport so it never causes overflow.
 *
 * @param {Element | null | undefined} anchorEl
 * @param {string} text
 */
export function showFloatingBadge(anchorEl, text) {
  if (typeof document === 'undefined' || !document.body || !text) return;
  try {
    const badge = document.createElement('div');
    badge.className = 'g-float-badge';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = String(text);

    const vw = window.innerWidth || document.documentElement.clientWidth || 360;
    const vh = window.innerHeight || document.documentElement.clientHeight || 640;

    let x = vw * 0.5;
    let y = vh * 0.35;
    if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
      const rect = anchorEl.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        x = rect.left + rect.width / 2;
        y = rect.top - 4;
      }
    }

    // Keep badge safely inside the viewport so mobile screens never clip or overflow.
    const clampedX = Math.max(56, Math.min(vw - 56, x));
    const clampedY = Math.max(24, Math.min(vh - 36, y));

    badge.style.left = `${Math.round(clampedX)}px`;
    badge.style.top = `${Math.round(clampedY)}px`;
    document.body.appendChild(badge);

    const remove = () => {
      if (badge.parentNode) badge.parentNode.removeChild(badge);
    };
    badge.addEventListener('animationend', remove, { once: true });
    setTimeout(remove, prefersReducedMotion() ? 250 : 1200);
  } catch {
    // Non-fatal UI garnish.
  }
}
