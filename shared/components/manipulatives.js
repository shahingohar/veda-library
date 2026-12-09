/**
 * Veda Library — Shared Tactile Manipulatives & Controls
 * Zero-dependency SVG/DOM helpers with dual drag-and-drop AND tap-select -> tap-place
 * accessibility (>=48px touch targets).
 */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

/**
 * Generates an inline SVG string for a crisp, kid-friendly analog clock.
 *
 * @param {object} [opts]
 * @param {number} [opts.hours=12] Hour value (1..12 or 0..23)
 * @param {number} [opts.minutes=0] Minute value (0..59)
 * @param {boolean} [opts.showMinuteTicks=true] Show 60 minute tick marks
 * @param {boolean} [opts.showMinuteNumbers=false] Show outer 5-minute labels (05..60)
 * @param {boolean} [opts.highlightHands=false] Color-code hour (indigo) vs minute (teal) hands
 * @param {number} [opts.size=220] SVG viewBox/display size in px
 * @param {string} [opts.ariaLabel] Accessible label for the SVG
 * @returns {string} Inline SVG markup
 */
export function createAnalogClockSVG({
  hours = 12,
  minutes = 0,
  showMinuteTicks = true,
  showMinuteNumbers = false,
  highlightHands = false,
  size = 220,
  ariaLabel,
} = {}) {
  const safeMin = ((Number(minutes) || 0) % 60 + 60) % 60;
  const rawHour = ((Number(hours) || 0) % 12 + 12) % 12;
  const displayHour = rawHour === 0 ? 12 : rawHour;

  // Accurate continuous hour hand progression + exact minute hand angle.
  const minuteAngle = safeMin * 6;
  const hourAngle = (rawHour + safeMin / 60) * 30;

  const cx = 120;
  const cy = 120;
  const faceR = showMinuteNumbers ? 86 : 96;

  const ticks = [];
  for (let i = 0; i < 60; i++) {
    const isHour = i % 5 === 0;
    if (!isHour && !showMinuteTicks) continue;
    const rad = ((i * 6 - 90) * Math.PI) / 180;
    const outer = faceR - 4;
    const inner = isHour ? faceR - 14 : faceR - 9;
    const x1 = (cx + Math.cos(rad) * inner).toFixed(2);
    const y1 = (cy + Math.sin(rad) * inner).toFixed(2);
    const x2 = (cx + Math.cos(rad) * outer).toFixed(2);
    const y2 = (cy + Math.sin(rad) * outer).toFixed(2);
    ticks.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${
        isHour ? '#334155' : '#94a3b8'
      }" stroke-width="${isHour ? '2.6' : '1.4'}" stroke-linecap="round"/>`
    );
  }

  const hourNumbers = [];
  const numR = faceR - 26;
  for (let h = 1; h <= 12; h++) {
    const rad = ((h * 30 - 90) * Math.PI) / 180;
    const x = (cx + Math.cos(rad) * numR).toFixed(2);
    const y = (cy + Math.sin(rad) * numR + 5.5).toFixed(2);
    hourNumbers.push(
      `<text x="${x}" y="${y}" text-anchor="middle" font-size="${
        showMinuteNumbers ? '15' : '16'
      }" font-weight="800" fill="#0f172a" font-family="system-ui, sans-serif">${h}</text>`
    );
  }

  const minuteNumbers = [];
  if (showMinuteNumbers) {
    const outerR = faceR + 14;
    for (let m = 5; m <= 60; m += 5) {
      const label = m === 60 ? '00' : String(m).padStart(2, '0');
      const rad = ((m * 6 - 90) * Math.PI) / 180;
      const x = (cx + Math.cos(rad) * outerR).toFixed(2);
      const y = (cy + Math.sin(rad) * outerR + 3.8).toFixed(2);
      minuteNumbers.push(
        `<text x="${x}" y="${y}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0f766e" font-family="system-ui, sans-serif">${label}</text>`
      );
    }
  }

  const hourColor = highlightHands ? '#4f46e5' : '#1e293b';
  const minuteColor = highlightHands ? '#0d9488' : '#334155';
  const hourLen = faceR * 0.5;
  const minLen = faceR * 0.74;

  const paddedMin = String(Math.round(safeMin)).padStart(2, '0');
  const label = ariaLabel || `Analog clock showing ${displayHour}:${paddedMin}`;

  return `<svg viewBox="0 0 240 240" width="${size}" height="${size}" role="img" aria-label="${escapeHtml(
    label
  )}" xmlns="http://www.w3.org/2000/svg">
    <circle cx="${cx}" cy="${cy}" r="${faceR + 6}" fill="#e2e8f0"/>
    <circle cx="${cx}" cy="${cy}" r="${faceR}" fill="#ffffff" stroke="#4f46e5" stroke-width="4"/>
    ${ticks.join('')}
    ${hourNumbers.join('')}
    ${minuteNumbers.join('')}
    <g transform="rotate(${hourAngle.toFixed(2)} ${cx} ${cy})" data-hand="hour">
      <line x1="${cx}" y1="${cy + 8}" x2="${cx}" y2="${(cy - hourLen).toFixed(
        2
      )}" stroke="${hourColor}" stroke-width="7" stroke-linecap="round"/>
    </g>
    <g transform="rotate(${minuteAngle.toFixed(2)} ${cx} ${cy})" data-hand="minute">
      <line x1="${cx}" y1="${cy + 10}" x2="${cx}" y2="${(cy - minLen).toFixed(
        2
      )}" stroke="${minuteColor}" stroke-width="4.5" stroke-linecap="round"/>
    </g>
    <circle cx="${cx}" cy="${cy}" r="6.5" fill="#0f172a"/>
    <circle cx="${cx}" cy="${cy}" r="2.8" fill="#ffffff"/>
  </svg>`;
}

/**
 * Generates an inline SVG string for an elementary math number line supporting
 * whole numbers, fractional subdivisions, marker pins, and jump-hop arcs.
 *
 * @param {object} [opts]
 * @param {number} [opts.min=0] Starting value on the number line
 * @param {number} [opts.max=1] Ending value on the number line
 * @param {number} [opts.denominator=4] Subdivisions per whole unit (1 = integers only)
 * @param {number | { value: number, label?: string, color?: string } | null} [opts.markerValue=null]
 * @param {boolean} [opts.showTicks=true] Render tick marks at every 1/denominator step
 * @param {boolean} [opts.showLabels=true] Render labels under ticks
 * @param {Array<{ from: number, to: number, label?: string, color?: string }>} [opts.hops=[]]
 * @param {number} [opts.width=440] SVG viewBox width
 * @param {number} [opts.height=116] SVG viewBox height
 * @param {string} [opts.ariaLabel]
 * @returns {string} Inline SVG markup
 */
export function createNumberLineSVG({
  min = 0,
  max = 1,
  denominator = 4,
  markerValue = null,
  showTicks = true,
  showLabels = true,
  hops = [],
  width = 440,
  height = 116,
  ariaLabel,
} = {}) {
  const safeMin = Number.isFinite(Number(min)) ? Number(min) : 0;
  const safeMax = Number.isFinite(Number(max)) && Number(max) > safeMin ? Number(max) : safeMin + 1;
  const denom = Math.max(1, Math.min(24, Math.round(Number(denominator) || 1)));

  const padX = 28;
  const lineY = 66;
  const usableW = width - padX * 2;
  const valueToX = (v) => padX + ((v - safeMin) / (safeMax - safeMin)) * usableW;

  const totalSteps = Math.round((safeMax - safeMin) * denom);
  const tickEls = [];
  const labelEls = [];

  if (showTicks) {
    for (let s = 0; s <= totalSteps; s++) {
      const val = safeMin + s / denom;
      const x = valueToX(val);
      const isWhole = Math.abs(val - Math.round(val)) < 1e-6;
      const tickHalf = isWhole ? 11 : 6;
      tickEls.push(
        `<line x1="${x.toFixed(2)}" y1="${lineY - tickHalf}" x2="${x.toFixed(2)}" y2="${
          lineY + tickHalf
        }" stroke="${isWhole ? '#0f172a' : '#64748b'}" stroke-width="${
          isWhole ? '2.6' : '1.6'
        }" stroke-linecap="round"/>`
      );

      if (showLabels) {
        const dense = totalSteps > 12;
        if (isWhole) {
          labelEls.push(
            `<text x="${x.toFixed(2)}" y="${
              lineY + 29
            }" text-anchor="middle" font-size="14" font-weight="800" fill="#0f172a" font-family="system-ui, sans-serif">${Math.round(
              val
            )}</text>`
          );
        } else if (!dense && denom > 1) {
          const rawNum = Math.round(val * denom);
          const labelStr = `${rawNum}/${denom}`;
          labelEls.push(
            `<text x="${x.toFixed(2)}" y="${
              lineY + 26
            }" text-anchor="middle" font-size="11" font-weight="700" fill="#475569" font-family="system-ui, sans-serif">${labelStr}</text>`
          );
        }
      }
    }
  }

  const hopEls = [];
  if (Array.isArray(hops)) {
    hops.forEach((hop) => {
      if (!hop || typeof hop.from !== 'number' || typeof hop.to !== 'number') return;
      const x1 = valueToX(hop.from);
      const x2 = valueToX(hop.to);
      const midX = (x1 + x2) / 2;
      const span = Math.abs(x2 - x1);
      const arcTop = Math.max(16, lineY - Math.min(44, Math.max(22, span * 0.42)));
      const color = hop.color || '#0d9488';

      hopEls.push(
        `<path d="M ${x1.toFixed(2)} ${lineY - 6} Q ${midX.toFixed(2)} ${arcTop.toFixed(
          2
        )} ${x2.toFixed(2)} ${
          lineY - 6
        }" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/>`
      );
      // Small directional arrowhead near destination
      const dir = x2 >= x1 ? 1 : -1;
      hopEls.push(
        `<polygon points="${x2.toFixed(2)},${lineY - 5} ${(x2 - dir * 6).toFixed(2)},${
          lineY - 12
        } ${(x2 - dir * 2).toFixed(2)},${lineY - 14}" fill="${color}"/>`
      );
      if (hop.label) {
        hopEls.push(
          `<text x="${midX.toFixed(2)}" y="${Math.max(13, arcTop - 3).toFixed(
            2
          )}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${color}" font-family="system-ui, sans-serif">${escapeHtml(
            hop.label
          )}</text>`
        );
      }
    });
  }

  let markerEl = '';
  if (markerValue !== null && markerValue !== undefined) {
    const mObj =
      typeof markerValue === 'object' ? markerValue : { value: Number(markerValue) };
    if (Number.isFinite(mObj.value)) {
      const mx = valueToX(Math.max(safeMin, Math.min(safeMax, mObj.value)));
      const mColor = mObj.color || '#4f46e5';
      let mLabel = mObj.label;
      if (!mLabel && denom > 1 && Math.abs(mObj.value - Math.round(mObj.value)) > 1e-6) {
        const num = Math.round(mObj.value * denom);
        const g = gcd(num, denom);
        mLabel = `${num / g}/${denom / g}`;
      }
      markerEl = `<g data-marker="true">
        <circle cx="${mx.toFixed(2)}" cy="${lineY}" r="9" fill="${mColor}" stroke="#ffffff" stroke-width="3"/>
        ${
          mLabel
            ? `<rect x="${(mx - 22).toFixed(2)}" y="${lineY - 36}" width="44" height="20" rx="10" fill="${mColor}"/>
               <text x="${mx.toFixed(2)}" y="${
                 lineY - 22
               }" text-anchor="middle" font-size="11.5" font-weight="800" fill="#ffffff" font-family="system-ui, sans-serif">${escapeHtml(
                 mLabel
               )}</text>`
            : ''
        }
      </g>`;
    }
  }

  const label = ariaLabel || `Number line from ${safeMin} to ${safeMax}`;

  return `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="${escapeHtml(
    label
  )}" xmlns="http://www.w3.org/2000/svg">
    <line x1="${padX - 10}" y1="${lineY}" x2="${width - padX + 10}" y2="${lineY}" stroke="#334155" stroke-width="3.2" stroke-linecap="round"/>
    <polygon points="${padX - 16},${lineY} ${padX - 8},${lineY - 5} ${padX - 8},${lineY + 5}" fill="#334155"/>
    <polygon points="${width - padX + 16},${lineY} ${width - padX + 8},${lineY - 5} ${
      width - padX + 8
    },${lineY + 5}" fill="#334155"/>
    ${tickEls.join('')}
    ${labelEls.join('')}
    ${hopEls.join('')}
    ${markerEl}
  </svg>`;
}

/**
 * Coordinates dual interaction for manipulatives:
 * 1) Tap a source token (adds `.is-selected`) -> tap a slot to place it (great for iPad/phone & keyboard).
 * 2) HTML5 drag-and-drop from source token to slot (great for mouse/trackpad).
 * Tapping an already-filled slot with no source selected invokes `onClear(slotEl)`.
 *
 * @param {object} opts
 * @param {string} opts.sourceSelector CSS selector for draggable/tappable source tokens
 * @param {string} opts.slotSelector CSS selector for target drop/tap slots
 * @param {Document | Element} [opts.container=document] Scoped delegation root
 * @param {(sourceEl: Element, slotEl: Element) => void} [opts.onPlace] Called when a source is placed into a slot
 * @param {(slotEl: Element) => void} [opts.onClear] Called when a filled slot is tapped to clear
 * @returns {{ clearSelection: () => void, getSelected: () => Element | null, destroy: () => void }}
 */
export function createTapSlotController({
  sourceSelector,
  slotSelector,
  container = typeof document !== 'undefined' ? document : null,
  onPlace,
  onClear,
} = {}) {
  if (!container || !sourceSelector || !slotSelector) {
    return { clearSelection() {}, getSelected: () => null, destroy() {} };
  }

  let selectedSource = null;
  let draggedSource = null;

  const setSlotsArmed = (armed) => {
    container.querySelectorAll(slotSelector).forEach((slot) => {
      slot.classList.toggle('is-armed', armed);
    });
  };

  const clearSelection = () => {
    if (selectedSource) {
      selectedSource.classList.remove('is-selected');
      selectedSource.setAttribute('aria-pressed', 'false');
      selectedSource = null;
    }
    setSlotsArmed(false);
  };

  const selectSource = (el) => {
    if (selectedSource === el) {
      clearSelection();
      return;
    }
    clearSelection();
    selectedSource = el;
    selectedSource.classList.add('is-selected');
    selectedSource.setAttribute('aria-pressed', 'true');
    setSlotsArmed(true);
  };

  // Ensure existing sources have draggable enabled when possible.
  const ensureDraggable = () => {
    container.querySelectorAll(sourceSelector).forEach((el) => {
      if (!el.hasAttribute('draggable')) {
        el.setAttribute('draggable', 'true');
      }
    });
  };
  ensureDraggable();

  const onClick = (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;

    const sourceEl = target.closest(sourceSelector);
    if (sourceEl && container.contains(sourceEl)) {
      if (sourceEl.classList.contains('is-used') || sourceEl.hasAttribute('disabled')) return;
      selectSource(sourceEl);
      return;
    }

    const slotEl = target.closest(slotSelector);
    if (slotEl && container.contains(slotEl)) {
      if (selectedSource) {
        const src = selectedSource;
        clearSelection();
        if (typeof onPlace === 'function') onPlace(src, slotEl);
      } else if (slotEl.classList.contains('is-filled') || slotEl.dataset.filled === 'true') {
        if (typeof onClear === 'function') onClear(slotEl);
      }
    }
  };

  const onPointerDown = (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const sourceEl = target.closest(sourceSelector);
    if (sourceEl && container.contains(sourceEl) && !sourceEl.hasAttribute('draggable')) {
      sourceEl.setAttribute('draggable', 'true');
    }
  };

  const onDragStart = (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const sourceEl = target.closest(sourceSelector);
    if (!sourceEl || !container.contains(sourceEl)) return;
    if (sourceEl.classList.contains('is-used') || sourceEl.hasAttribute('disabled')) {
      e.preventDefault();
      return;
    }
    draggedSource = sourceEl;
    sourceEl.classList.add('is-dragging');
    setSlotsArmed(true);
    try {
      e.dataTransfer?.setData('text/plain', sourceEl.dataset.value || sourceEl.textContent || '');
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    } catch {
      // Ignore DataTransfer errors in restricted browsers.
    }
  };

  const onDragEnd = () => {
    if (draggedSource) {
      draggedSource.classList.remove('is-dragging');
      draggedSource = null;
    }
    container.querySelectorAll(slotSelector).forEach((s) => s.classList.remove('is-over'));
    if (!selectedSource) setSlotsArmed(false);
  };

  const onDragOver = (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const slotEl = target.closest(slotSelector);
    if (!slotEl || !container.contains(slotEl)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    slotEl.classList.add('is-over');
  };

  const onDragLeave = (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const slotEl = target.closest(slotSelector);
    if (slotEl && container.contains(slotEl)) {
      slotEl.classList.remove('is-over');
    }
  };

  const onDrop = (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const slotEl = target.closest(slotSelector);
    if (!slotEl || !container.contains(slotEl)) return;
    e.preventDefault();
    slotEl.classList.remove('is-over');
    const src = draggedSource || selectedSource;
    clearSelection();
    if (draggedSource) {
      draggedSource.classList.remove('is-dragging');
      draggedSource = null;
    }
    if (src && typeof onPlace === 'function') {
      onPlace(src, slotEl);
    }
  };

  container.addEventListener('click', onClick);
  container.addEventListener('pointerdown', onPointerDown, { passive: true });
  container.addEventListener('dragstart', onDragStart);
  container.addEventListener('dragend', onDragEnd);
  container.addEventListener('dragover', onDragOver);
  container.addEventListener('dragleave', onDragLeave);
  container.addEventListener('drop', onDrop);

  return {
    clearSelection,
    getSelected: () => selectedSource,
    destroy() {
      clearSelection();
      container.removeEventListener('click', onClick);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('dragstart', onDragStart);
      container.removeEventListener('dragend', onDragEnd);
      container.removeEventListener('dragover', onDragOver);
      container.removeEventListener('dragleave', onDragLeave);
      container.removeEventListener('drop', onDrop);
    },
  };
}

const DEFAULT_LEVELS = [
  { id: 'warmup', label: 'Warm-up' },
  { id: 'practice', label: 'Practice' },
  { id: 'challenge', label: 'Challenge' },
];

/**
 * Renders a pill-group difficulty bar (`Warm-up` / `Practice` / `Challenge`) into `container`.
 *
 * @param {object} opts
 * @param {Element | null} opts.container Target DOM container
 * @param {Array<string | { id: string, label: string }>} [opts.levels]
 * @param {string} [opts.current='practice'] Active level id
 * @param {(levelId: string) => void} [opts.onChange] Invoked when user selects a different level
 * @returns {{ setCurrent: (id: string) => void, getCurrent: () => string, destroy: () => void }}
 */
export function createDifficultyBar({
  container,
  levels = DEFAULT_LEVELS,
  current = 'practice',
  onChange,
} = {}) {
  const normalized = (Array.isArray(levels) && levels.length ? levels : DEFAULT_LEVELS).map(
    (item) =>
      typeof item === 'string'
        ? { id: item.toLowerCase().replace(/[^a-z0-9]+/g, ''), label: item }
        : { id: String(item.id), label: String(item.label || item.id) }
  );

  let activeId = normalized.some((l) => l.id === current) ? current : normalized[0].id;

  if (!container) {
    return {
      setCurrent(id) {
        activeId = id;
      },
      getCurrent: () => activeId,
      destroy() {},
    };
  }

  const group = document.createElement('div');
  group.className = 'g-diff-group';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Difficulty level');

  const buttons = normalized.map((lvl) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'g-diff-btn';
    btn.dataset.level = lvl.id;
    btn.textContent = lvl.label;
    group.appendChild(btn);
    return btn;
  });

  const sync = () => {
    buttons.forEach((btn) => {
      const isActive = btn.dataset.level === activeId;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  };

  const onClick = (e) => {
    const btn = e.target instanceof Element ? e.target.closest('.g-diff-btn') : null;
    if (!btn || !group.contains(btn)) return;
    const nextId = btn.dataset.level;
    if (!nextId || nextId === activeId) return;
    activeId = nextId;
    sync();
    if (typeof onChange === 'function') {
      onChange(activeId);
    }
  };

  group.addEventListener('click', onClick);
  sync();

  container.innerHTML = '';
  container.appendChild(group);

  return {
    setCurrent(id) {
      if (normalized.some((l) => l.id === id)) {
        activeId = id;
        sync();
      }
    },
    getCurrent: () => activeId,
    destroy() {
      group.removeEventListener('click', onClick);
      if (group.parentNode === container) {
        container.removeChild(group);
      }
    },
  };
}
