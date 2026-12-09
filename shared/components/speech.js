/**
 * Veda Library — Shared Read-Aloud Speech Helper
 * Wraps all window.speechSynthesis access in try/catch so sandboxed iframes
 * and headless browsers never throw.
 */

/**
 * Returns true if the browser exposes Web Speech synthesis APIs safely.
 * @returns {boolean}
 */
export function isSpeechSupported() {
  try {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.speechSynthesis === 'object' &&
      window.speechSynthesis !== null &&
      typeof window.speechSynthesis.speak === 'function' &&
      typeof window.SpeechSynthesisUtterance === 'function'
    );
  } catch {
    return false;
  }
}

/**
 * Cancels any currently queued or active speech utterance safely.
 */
export function stopSpeech() {
  try {
    if (isSpeechSupported() && typeof window.speechSynthesis.cancel === 'function') {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore errors in sandboxed/headless environments.
  }
}

/**
 * Speaks `text` aloud using Web Speech Synthesis.
 *
 * @param {string} text Text to read aloud.
 * @param {object} [options]
 * @param {boolean} [options.muted=false] Skip speaking when muted.
 * @param {number} [options.rate=0.92] Speech rate (clamped 0.5..1.6).
 * @param {number} [options.pitch=1.0] Speech pitch (clamped 0.5..1.5).
 * @param {string} [options.lang='en-US'] BCP-47 language tag.
 * @param {() => void} [options.onStart] Optional callback when speaking starts.
 * @param {() => void} [options.onEnd] Optional callback when speaking finishes or errors.
 * @returns {boolean} true if speech was initiated, false otherwise.
 */
export function speakText(
  text,
  { muted = false, rate = 0.92, pitch = 1.0, lang = 'en-US', onStart, onEnd } = {}
) {
  if (muted || !text) return false;
  if (!isSpeechSupported()) return false;

  try {
    const clean = String(text).replace(/\s+/g, ' ').trim();
    if (!clean) return false;

    stopSpeech();

    const utterance = new window.SpeechSynthesisUtterance(clean);
    utterance.lang = lang || 'en-US';
    utterance.rate = Math.max(0.5, Math.min(1.6, Number(rate) || 0.92));
    utterance.pitch = Math.max(0.5, Math.min(1.5, Number(pitch) || 1.0));

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (typeof onEnd === 'function') {
        try {
          onEnd();
        } catch {
          // Ignore callback errors.
        }
      }
    };

    utterance.onstart = () => {
      if (typeof onStart === 'function') {
        try {
          onStart();
        } catch {
          // Ignore callback errors.
        }
      }
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

/**
 * Wires a Read Aloud `<button>` to speak dynamic prompt text cleanly.
 * Automatically hides the button if speech synthesis is unavailable.
 *
 * @param {HTMLButtonElement | null} buttonEl
 * @param {string | (() => string)} getText Function returning text (or static string)
 * @param {boolean | (() => boolean)} [isMuted=false] Function returning muted state (or boolean)
 * @param {{ rate?: number, lang?: string }} [options]
 * @returns {() => void} Cleanup function to unbind listener and stop speech.
 */
export function bindReadAloudButton(buttonEl, getText, isMuted = false, options = {}) {
  if (!buttonEl) return () => {};

  if (!isSpeechSupported()) {
    buttonEl.hidden = true;
    return () => {};
  }

  buttonEl.hidden = false;
  buttonEl.setAttribute('aria-pressed', 'false');

  const resolveMuted = () => (typeof isMuted === 'function' ? Boolean(isMuted()) : Boolean(isMuted));
  const resolveText = () => (typeof getText === 'function' ? getText() : getText);

  let speaking = false;
  const setSpeaking = (active) => {
    speaking = active;
    buttonEl.classList.toggle('is-speaking', active);
    buttonEl.setAttribute('aria-pressed', active ? 'true' : 'false');
  };

  const onClick = () => {
    if (speaking) {
      stopSpeech();
      setSpeaking(false);
      return;
    }
    const text = resolveText();
    if (!text) return;
    const started = speakText(text, {
      muted: resolveMuted(),
      rate: options.rate ?? 0.92,
      lang: options.lang ?? 'en-US',
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
    if (!started) {
      setSpeaking(false);
    }
  };

  buttonEl.addEventListener('click', onClick);

  return () => {
    buttonEl.removeEventListener('click', onClick);
    stopSpeech();
    setSpeaking(false);
  };
}
