/**
 * Smart Learning SMK — Minigame Drag & Drop Topologi Jaringan
 * Mendukung 3 mode interaksi penuh:
 * 1) Pointer Drag & Drop nyata (mouse desktop + touch layar sentuh, ghost element + magnetic snap + swap)
 * 2) Tap-to-Place (ketuk kartu di rak -> ketuk slot tujuan)
 * 3) Dropdown Aksesibilitas (pembaca layar & keyboard penuh)
 *
 * Fitur minigame: kabel SVG dinamis, animasi paket Ping hop-by-hop, audio Web Audio API opsional,
 * timer santai & penghitung langkah, serta confetti lembut saat berhasil.
 */
import { normalizeEdge, validateTopologyEdges } from './adaptive-engine.js';

function nodeIconSvg(nodeId) {
  switch (nodeId) {
    case 'pc':
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>`;
    case 'utp':
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><path d="M4 12c2.5-4 5.5 4 8 0s5.5 4 8 0"/><rect x="2" y="9" width="3" height="6" rx="1"/><rect x="19" y="9" width="3" height="6" rx="1"/></svg>`;
    case 'switch':
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><rect x="2" y="7" width="20" height="10" rx="2"/><circle cx="6.5" cy="12" r="1"/><circle cx="10.5" cy="12" r="1"/><circle cx="14.5" cy="12" r="1"/><circle cx="18" cy="12" r="1"/></svg>`;
    case 'router':
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M8 12h8M12 8v8M10 10l-2 2 2 2M14 10l2 2-2 2"/></svg>`;
    default:
      return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 7 9a4 4 0 0 0 0 9Z"/></svg>`;
  }
}

// Efek suara halus Web Audio API (tanpa file mp3 eksternal!)
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }
  _ensure() {
    if (!this.enabled) return null;
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  tone(freq, dur = 0.08, type = 'sine', vol = 0.055, delay = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }
  snap() { this.tone(520, 0.06, 'triangle', 0.05); this.tone(680, 0.06, 'sine', 0.04, 0.03); }
  pick() { this.tone(390, 0.045, 'sine', 0.035); }
  hop(i) { this.tone(440 + i * 90, 0.09, 'sine', 0.05); }
  error() { this.tone(240, 0.14, 'triangle', 0.055); this.tone(195, 0.18, 'triangle', 0.045, 0.08); }
  win() {
    [523, 659, 784, 1046].forEach((f, idx) => this.tone(f, 0.18, 'triangle', 0.06, idx * 0.075));
  }
}

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  // Pastikan tidak langsung terurut 100% benar saat awal
  if (copy.map((x) => x.id).join(',') === arr.map((x) => x.id).join(',') && copy.length > 1) {
    [copy[0], copy[copy.length - 1]] = [copy[copy.length - 1], copy[0]];
  }
  return copy;
}

export function createTopologySimulator({ container, spec, onChange = null }) {
  const nodes = spec.nodes || [];
  const slotCount = nodes.length || 5;
  const sfx = new SoundFX();

  // State papan minigame
  let slots = new Array(slotCount).fill(null); // index 0..4 berisi nodeId atau null
  let rackOrder = shuffleArray(nodes).map((n) => n.id);
  let pickedNode = null; // untuk mode tap-to-place
  let moves = 0;
  let elapsedSec = 0;
  let timerStarted = false;
  let timerId = null;
  let verifiedState = null; // null sebelum Uji Ping, atau { slotStatus:[], edgeStatus:[], isValid, pingLog }
  let isAnimatingPing = false;

  const validEdgesSet = new Set((spec.valid_edges_undirected || []).map(([a, b]) => normalizeEdge(a, b)));
  const getNode = (id) => nodes.find((n) => n.id === id);
  const getLabel = (id) => getNode(id)?.label || id;

  function buildEdgesFromSlots() {
    const edges = [];
    for (let i = 0; i < slots.length - 1; i++) {
      if (slots[i] && slots[i + 1]) edges.push([slots[i], slots[i + 1]]);
    }
    return edges;
  }

  function startTimerIfNeeded() {
    if (timerStarted) return;
    timerStarted = true;
    timerId = setInterval(() => {
      if (document.body.contains(container)) {
        elapsedSec += 1;
        const el = container.querySelector('#mg-timer');
        if (el) el.textContent = `${elapsedSec}d`;
      } else {
        clearInterval(timerId);
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  container.innerHTML = `
    <div class="mg-shell">
      <div class="mg-confetti-layer" id="mg-confetti" aria-hidden="true"></div>

      <!-- HUD Minigame -->
      <div class="mg-hud">
        <div class="row" style="gap:14px;">
          <span class="mg-stat">Terpasang <code id="mg-placed-count">0/${slotCount}</code></span>
          <span class="mg-stat">Langkah <code id="mg-moves">0</code></span>
          <span class="mg-stat">Waktu <code id="mg-timer">0d</code></span>
        </div>
        <div class="row" style="gap:6px;">
          <button type="button" class="btn btn-secondary btn-sm" id="mg-sound-btn" aria-pressed="true" title="Suara efek minigame">🔊 Suara</button>
          <button type="button" class="btn btn-secondary btn-sm" id="mg-shuffle-btn">↻ Acak Rak</button>
          <button type="button" class="btn btn-secondary btn-sm" id="mg-reset-btn">Reset</button>
        </div>
      </div>

      <!-- Papan Rangkaian Slot + Kabel SVG -->
      <div class="mg-board" id="mg-board">
        <div class="mg-zone-label">
          <span>◀ Sisi Pengguna (LAN)</span>
          <span>Sisi Luar (WAN) ▶</span>
        </div>
        <div class="mg-slots-stage" id="mg-slots-stage">
          <svg class="mg-wire-svg" id="mg-wire-svg" aria-hidden="true"></svg>
          <div class="mg-slots-grid" id="mg-slots-grid" role="group" aria-label="Slot perakitan topologi jaringan dari Slot 1 hingga Slot 5"></div>
        </div>
        <div class="row-between mt-3" style="gap:10px;">
          <div class="mg-ping-terminal" id="mg-ping-terminal" aria-live="polite" style="flex:1;min-width:220px;">
            $ Seret perangkat dari rak di bawah ke Slot 1 → Slot ${slotCount}, lalu tekan Uji Koneksi!
          </div>
          <button type="button" class="btn btn-calm" id="mg-ping-btn">⚡ Uji Koneksi (Ping!)</button>
        </div>
      </div>

      <!-- Rak Perangkat (Drag source) -->
      <div class="mg-rack" id="mg-rack">
        <div class="mg-rack-title">
          <span>Rak Perangkat — <strong>seret &amp; lepas</strong> ke slot di atas (atau ketuk perangkat lalu ketuk slot)</span>
          <span class="badge badge-neutral" id="mg-rack-left">${slotCount} tersisa</span>
        </div>
        <div class="mg-rack-items" id="mg-rack-items"></div>
      </div>

      <!-- Alternatif Aksesibilitas (Keyboard & Pembaca Layar) -->
      <details class="card card-compact" style="padding:12px 14px;">
        <summary class="text-sm font-bold" style="cursor:pointer;min-height:28px;">Alternatif Keyboard &amp; Pembaca Layar (Pilih Slot Manual)</summary>
        <div class="row mt-2">
          <label class="sr-only" for="mg-sel-node">Perangkat</label>
          <select id="mg-sel-node" class="select" style="width:auto;flex:1;min-width:130px;"></select>
          <span class="text-sm font-bold">→</span>
          <label class="sr-only" for="mg-sel-slot">Slot Tujuan</label>
          <select id="mg-sel-slot" class="select" style="width:auto;flex:1;min-width:120px;"></select>
          <button type="button" class="btn btn-primary btn-sm" id="mg-a11y-place">Pasang</button>
        </div>
      </details>

      <!-- Checklist Langkah (hijau hanya setelah diuji valid!) -->
      <div>
        <p class="text-sm font-bold mb-1">Status Jalur Koneksi (Hijau setelah diuji valid):</p>
        <ul class="step-checklist" id="mg-checklist"></ul>
      </div>
    </div>
  `;

  const gridEl = container.querySelector('#mg-slots-grid');
  const rackEl = container.querySelector('#mg-rack-items');
  const rackBox = container.querySelector('#mg-rack');
  const svgEl = container.querySelector('#mg-wire-svg');
  const termEl = container.querySelector('#mg-ping-terminal');
  const checklistEl = container.querySelector('#mg-checklist');
  const selNode = container.querySelector('#mg-sel-node');
  const selSlot = container.querySelector('#mg-sel-slot');
  const confettiEl = container.querySelector('#mg-confetti');

  nodes.forEach((n) => selNode.add(new Option(n.label, n.id)));
  for (let i = 0; i < slotCount; i++) selSlot.add(new Option(`Slot ${i + 1}`, String(i)));

  function emitChange() {
    if (typeof onChange === 'function') {
      const edges = buildEdgesFromSlots();
      onChange({ edges, validation: validateTopologyEdges(edges, spec) });
    }
  }

  function setTerminal(msg, tone = '') {
    termEl.className = `mg-ping-terminal ${tone}`.trim();
    termEl.textContent = msg;
  }

  function spawnConfetti() {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const colors = ['#2563eb', '#059669', '#0d9488', '#f59e0b', '#38bdf8'];
    confettiEl.innerHTML = '';
    for (let i = 0; i < 24; i++) {
      const piece = document.createElement('span');
      piece.className = 'mg-confetti-piece';
      piece.style.left = `${8 + Math.random() * 84}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--dx', `${(Math.random() - 0.5) * 90}px`);
      piece.style.setProperty('--rot', `${160 + Math.random() * 280}deg`);
      piece.style.animationDelay = `${Math.random() * 220}ms`;
      confettiEl.appendChild(piece);
    }
    setTimeout(() => { confettiEl.innerHTML = ''; }, 1700);
  }

  function createCardEl(nodeId, inSlotIdx = null) {
    const n = getNode(nodeId);
    const el = document.createElement('div');
    el.className = `mg-card ${inSlotIdx !== null ? 'in-slot' : ''} ${pickedNode === nodeId ? 'is-picked' : ''}`;
    el.dataset.node = nodeId;
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', `${n.label} (${n.sublabel}). ${inSlotIdx !== null ? `Terpasang di Slot ${inSlotIdx + 1}.` : 'Di rak.'} Seret atau ketuk untuk memindahkan.`);
    el.innerHTML = `
      <span class="mg-card-icon">${nodeIconSvg(nodeId)}</span>
      <span class="mg-card-title">${n.label}</span>
      <span class="mg-card-sub">${n.sublabel}</span>
    `;

    // Keyboard support
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        handleCardTap(nodeId, inSlotIdx);
      }
    });

    // Pointer Events Drag & Drop (mouse + touch mulus 60fps!)
    el.addEventListener('pointerdown', (ev) => {
      if (isAnimatingPing) return;
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;

      const startX = ev.clientX;
      const startY = ev.clientY;
      let dragging = false;
      let ghost = null;
      let hoveredSlot = null;

      const onMove = (mv) => {
        const dx = mv.clientX - startX;
        const dy = mv.clientY - startY;
        if (!dragging && Math.hypot(dx, dy) > 6) {
          dragging = true;
          startTimerIfNeeded();
          sfx.pick();
          el.classList.add('is-dragging-source');
          ghost = document.createElement('div');
          ghost.className = 'mg-drag-ghost';
          ghost.dataset.node = nodeId;
          ghost.innerHTML = `
            <span class="mg-card-icon">${nodeIconSvg(nodeId)}</span>
            <span class="mg-card-title">${n.label}</span>
          `;
          document.body.appendChild(ghost);
        }

        if (dragging && ghost) {
          ghost.style.left = `${mv.clientX}px`;
          ghost.style.top = `${mv.clientY}px`;
          ghost.style.display = 'none';
          const under = document.elementFromPoint(mv.clientX, mv.clientY);
          ghost.style.display = '';
          const slotEl = under?.closest?.('.mg-slot') || null;
          if (hoveredSlot && hoveredSlot !== slotEl) hoveredSlot.classList.remove('is-over');
          hoveredSlot = slotEl;
          if (hoveredSlot) hoveredSlot.classList.add('is-over');
          rackBox.style.borderColor = under?.closest?.('#mg-rack') ? 'var(--accent-primary)' : '';
        }
      };

      const onUp = (up) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);

        if (hoveredSlot) hoveredSlot.classList.remove('is-over');
        rackBox.style.borderColor = '';
        el.classList.remove('is-dragging-source');

        if (dragging) {
          ghost?.remove();
          const under = document.elementFromPoint(up.clientX, up.clientY);
          const targetSlot = under?.closest?.('.mg-slot');
          if (targetSlot) {
            placeNodeInSlot(nodeId, Number(targetSlot.dataset.slotIndex));
          } else if (inSlotIdx !== null && under?.closest?.('#mg-rack')) {
            removeFromSlot(inSlotIdx);
          }
        } else {
          // Dianggap tap/click!
          handleCardTap(nodeId, inSlotIdx);
        }
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    return el;
  }

  function handleCardTap(nodeId, inSlotIdx) {
    if (isAnimatingPing) return;
    startTimerIfNeeded();
    if (!pickedNode) {
      pickedNode = nodeId;
      sfx.pick();
      setTerminal(`$ "${getLabel(nodeId)}" dipilih. Ketuk Slot tujuan untuk memasang${inSlotIdx !== null ? ' / menukar posisi' : ''}.`);
      render();
    } else if (pickedNode === nodeId) {
      pickedNode = null;
      setTerminal('$ Pilihan dibatalkan. Seret atau ketuk perangkat lagi.');
      render();
    } else if (inSlotIdx !== null) {
      const moving = pickedNode;
      pickedNode = null;
      placeNodeInSlot(moving, inSlotIdx);
    } else {
      pickedNode = nodeId;
      sfx.pick();
      setTerminal(`$ "${getLabel(nodeId)}" dipilih. Ketuk Slot tujuan di papan atas.`);
      render();
    }
  }

  function placeNodeInSlot(nodeId, slotIdx) {
    startTimerIfNeeded();
    const prevIdx = slots.indexOf(nodeId);
    const occupant = slots[slotIdx];

    if (prevIdx === slotIdx) return;

    if (prevIdx !== -1) {
      // Tukar posisi antar slot
      slots[prevIdx] = occupant;
      slots[slotIdx] = nodeId;
    } else {
      // Dari rak ke slot
      slots[slotIdx] = nodeId;
      if (occupant && !rackOrder.includes(occupant)) rackOrder.push(occupant);
      rackOrder = rackOrder.filter((id) => id !== nodeId);
    }

    moves += 1;
    verifiedState = null; // Reset status uji tiap kali papan diubah
    pickedNode = null;
    sfx.snap();
    setTerminal(`$ ${getLabel(nodeId)} terpasang di Slot ${slotIdx + 1}. Tekan Uji Koneksi jika jalur sudah siap!`);
    render();
    emitChange();
  }

  function removeFromSlot(slotIdx) {
    const id = slots[slotIdx];
    if (!id) return;
    slots[slotIdx] = null;
    if (!rackOrder.includes(id)) rackOrder.push(id);
    moves += 1;
    verifiedState = null;
    pickedNode = null;
    sfx.pick();
    setTerminal(`$ ${getLabel(id)} dikembalikan ke rak.`);
    render();
    emitChange();
  }

  function drawWires(pingDotProgress = null) {
    const stageRect = container.querySelector('#mg-slots-stage').getBoundingClientRect();
    if (stageRect.width === 0) return;

    svgEl.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
    const slotEls = [...gridEl.querySelectorAll('.mg-slot')];
    const parts = [];

    for (let i = 0; i < slotEls.length - 1; i++) {
      const a = slotEls[i].getBoundingClientRect();
      const b = slotEls[i + 1].getBoundingClientRect();

      const sameRow = Math.abs(a.top - b.top) < 30;
      const x1 = sameRow ? a.right - stageRect.left : a.left + a.width / 2 - stageRect.left;
      const y1 = sameRow ? a.top + a.height / 2 - stageRect.top : a.bottom - stageRect.top;
      const x2 = sameRow ? b.left - stageRect.left : b.left + b.width / 2 - stageRect.left;
      const y2 = sameRow ? b.top + b.height / 2 - stageRect.top : b.top - stageRect.top;

      const d = sameRow
        ? `M ${x1} ${y1} C ${x1 + (x2 - x1) * 0.4} ${y1}, ${x2 - (x2 - x1) * 0.4} ${y2}, ${x2} ${y2}`
        : `M ${x1} ${y1} C ${x1} ${y1 + 18}, ${x2} ${y2 - 18}, ${x2} ${y2}`;

      parts.push(`<path class="mg-wire-bg" d="${d}"/>`);

      if (slots[i] && slots[i + 1]) {
        const edgeSt = verifiedState?.edgeStatus?.[i] || '';
        const cls = edgeSt === 'valid' ? 'is-valid' : edgeSt === 'error' ? 'is-error' : '';
        parts.push(`<path class="mg-wire-active ${cls}" data-wire-idx="${i}" d="${d}"/>`);
      }

      if (pingDotProgress && pingDotProgress.hop === i) {
        const t = pingDotProgress.t;
        const px = x1 + (x2 - x1) * t;
        const py = y1 + (y2 - y1) * t;
        parts.push(`<circle class="mg-ping-dot" cx="${px}" cy="${py}" r="7"/>`);
      }
    }

    svgEl.innerHTML = parts.join('');
  }

  function render() {
    const placed = slots.filter(Boolean).length;
    container.querySelector('#mg-placed-count').textContent = `${placed}/${slotCount}`;
    container.querySelector('#mg-moves').textContent = String(moves);
    container.querySelector('#mg-rack-left').textContent = `${rackOrder.length} tersisa`;

    // Render 5 slot papan
    gridEl.innerHTML = '';
    const slotRoleHints = ['Awal', 'Media', 'LAN', 'Gateway', 'WAN'];
    for (let i = 0; i < slotCount; i++) {
      const id = slots[i];
      const slotEl = document.createElement('div');
      const st = verifiedState?.slotStatus?.[i] || '';
      slotEl.className = `mg-slot ${id ? 'is-filled' : ''} ${st ? `is-${st}` : ''}`;
      slotEl.dataset.slotIndex = String(i);
      slotEl.setAttribute('aria-label', `Slot ${i + 1}${id ? `: berisi ${getLabel(id)}` : ' kosong'}`);

      slotEl.innerHTML = `
        <span class="mg-slot-num">#${i + 1}</span>
        ${st ? `<span class="mg-slot-status" aria-hidden="true">${st === 'valid' ? '✓' : '!'}</span>` : ''}
      `;

      if (id) {
        slotEl.appendChild(createCardEl(id, i));
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'edge-remove';
        rm.style.cssText = 'position:absolute;bottom:4px;right:4px;font-size:0.74rem;color:var(--text-muted);';
        rm.title = `Kembalikan ${getLabel(id)} ke rak`;
        rm.setAttribute('aria-label', `Lepas ${getLabel(id)} dari Slot ${i + 1}`);
        rm.textContent = '×';
        rm.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!isAnimatingPing) removeFromSlot(i);
        });
        slotEl.appendChild(rm);
      } else {
        const ph = document.createElement('div');
        ph.className = 'mg-slot-hint';
        ph.innerHTML = `Taruh perangkat<br><span style="opacity:0.7">(${slotRoleHints[i] || 'Slot'})</span>`;
        slotEl.appendChild(ph);
      }

      // Tap slot untuk memasang kartu yang sedang dipilih
      slotEl.addEventListener('click', (ev) => {
        if (isAnimatingPing) return;
        if (ev.target.closest('.mg-card') || ev.target.closest('.edge-remove')) return;
        if (pickedNode) placeNodeInSlot(pickedNode, i);
      });

      gridEl.appendChild(slotEl);
    }

    // Render rak perangkat
    rackEl.innerHTML = '';
    if (rackOrder.length === 0) {
      rackEl.innerHTML = `<span class="text-sm" style="color:var(--semantic-success);font-weight:700;">✓ Semua perangkat sudah di papan! Klik <strong>Uji Koneksi (Ping!)</strong> untuk melihat paket data berjalan.</span>`;
    } else {
      rackOrder.forEach((id) => rackEl.appendChild(createCardEl(id, null)));
    }

    // Render checklist langkah (HANYA hijau bila sudah diuji valid!)
    checklistEl.innerHTML = '';
    const testedValidSet = new Set(verifiedState?.matchedKeys || []);
    (spec.step_labels || []).forEach((step) => {
      const done = testedValidSet.has(normalizeEdge(step.edge[0], step.edge[1]));
      const li = document.createElement('li');
      li.className = `step-item ${done ? 'done' : ''}`;
      li.innerHTML = `
        <span class="step-check" aria-hidden="true">${done ? '✓' : ''}</span>
        <span>${step.label}</span>
      `;
      checklistEl.appendChild(li);
    });

    requestAnimationFrame(() => drawWires());
  }

  function animateHop(hopIdx, durationMs = 280) {
    return new Promise((resolve) => {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        drawWires();
        setTimeout(resolve, 60);
        return;
      }
      const start = performance.now();
      function step(now) {
        const t = Math.min(1, (now - start) / durationMs);
        drawWires({ hop: hopIdx, t });
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      }
      requestAnimationFrame(step);
    });
  }

  async function runPingTest() {
    if (isAnimatingPing) return validate();
    startTimerIfNeeded();
    isAnimatingPing = true;

    const pingBtn = container.querySelector('#mg-ping-btn');
    pingBtn.disabled = true;

    const slotStatus = new Array(slotCount).fill('');
    const edgeStatus = new Array(slotCount - 1).fill('');
    const matchedKeys = [];
    const expectedOrder = ['pc', 'utp', 'switch', 'router', 'internet'];
    const slotEls = [...gridEl.querySelectorAll('.mg-slot')];

    // Validasi setiap hop berurutan dengan animasi paket cahaya!
    verifiedState = { slotStatus, edgeStatus, matchedKeys };
    let failedAt = -1;

    for (let i = 0; i < slotCount; i++) {
      slotEls[i]?.classList.add('is-ping-active');
      if (!slots[i]) {
        slotStatus[i] = 'error';
        failedAt = i;
        sfx.error();
        setTerminal(`$ ping terhenti: Slot #${i + 1} masih kosong. Lengkapi dulu perangkatnya!`, 'warn');
        break;
      }
      if (i > 0) {
        const pairOk = validEdgesSet.has(normalizeEdge(slots[i - 1], slots[i])) &&
          (expectedOrder[i] ? slots[i] === expectedOrder[i] : true);
        await animateHop(i - 1, 290);
        if (pairOk) {
          edgeStatus[i - 1] = 'valid';
          slotStatus[i] = 'valid';
          matchedKeys.push(normalizeEdge(slots[i - 1], slots[i]));
          sfx.hop(i);
          setTerminal(`$ Hop ${i}: ${getLabel(slots[i - 1])} → ${getLabel(slots[i])} OK (${2 + i * 2} ms)`);
        } else {
          edgeStatus[i - 1] = 'error';
          slotStatus[i] = 'error';
          failedAt = i;
          sfx.error();
          break;
        }
      } else {
        if (slots[0] === expectedOrder[0]) {
          slotStatus[0] = 'valid';
          sfx.hop(0);
          setTerminal(`$ Mengirim paket ping dari ${getLabel(slots[0])}…`);
          await new Promise((r) => setTimeout(r, 180));
        } else {
          slotStatus[0] = 'error';
          failedAt = 0;
          sfx.error();
          break;
        }
      }
      slotEls[i]?.classList.remove('is-ping-active');
      drawWires();
    }

    slotEls.forEach((el) => el.classList.remove('is-ping-active'));
    const validation = validateTopologyEdges(buildEdgesFromSlots(), spec);
    const orderedOk = slots.every((id, idx) => id === expectedOrder[idx]);
    const finalValid = failedAt === -1 && orderedOk && validation.isValid;

    verifiedState = {
      slotStatus,
      edgeStatus,
      matchedKeys: finalValid ? [...validEdgesSet] : matchedKeys,
      isValid: finalValid,
    };

    render();
    pingBtn.disabled = false;
    isAnimatingPing = false;

    if (finalValid) {
      stopTimer();
      sfx.win();
      spawnConfetti();
      setTerminal(
        `$ Reply from Internet (ISP): time=12ms TTL=56 — Terkoneksi! (${moves} langkah, ${elapsedSec} dtk)`,
        'ok'
      );
      emitChange();
      return { ...validation, isValid: true, score: 100 };
    }

    const hintMsg = failedAt === 0
      ? `Ping harus dimulai dari perangkat pengguna (PC Client) di Slot #1.`
      : validation.feedbackMessages[0]
        || `Paket terhenti di Slot #${failedAt + 1}. Periksa urutan: PC Client → Kabel UTP → Switch → Router → Internet.`;
    setTerminal(`$ Request timed out di Slot #${failedAt + 1}: ${hintMsg}`, 'warn');
    emitChange();
    return { ...validation, isValid: false, feedbackMessages: [hintMsg, ...validation.feedbackMessages] };
  }

  function validate() {
    const edges = buildEdgesFromSlots();
    const res = validateTopologyEdges(edges, spec);
    const expectedOrder = ['pc', 'utp', 'switch', 'router', 'internet'];
    const orderedOk = slots.every((id, idx) => id === expectedOrder[idx]);
    return {
      ...res,
      isValid: res.isValid && orderedOk,
      score: res.isValid && orderedOk ? 100 : Math.min(90, res.score),
    };
  }

  // Event tombol minigame
  container.querySelector('#mg-ping-btn').addEventListener('click', runPingTest);
  container.querySelector('#mg-sound-btn').addEventListener('click', (e) => {
    sfx.enabled = !sfx.enabled;
    e.currentTarget.setAttribute('aria-pressed', String(sfx.enabled));
    e.currentTarget.textContent = sfx.enabled ? '🔊 Suara' : '🔇 Bisu';
  });
  container.querySelector('#mg-shuffle-btn').addEventListener('click', () => {
    if (isAnimatingPing) return;
    rackOrder = shuffleArray(rackOrder.map((id) => getNode(id))).map((n) => n.id);
    sfx.pick();
    render();
  });
  container.querySelector('#mg-reset-btn').addEventListener('click', () => {
    if (isAnimatingPing) return;
    slots = new Array(slotCount).fill(null);
    rackOrder = shuffleArray(nodes).map((n) => n.id);
    pickedNode = null;
    moves = 0;
    verifiedState = null;
    elapsedSec = 0;
    timerStarted = false;
    stopTimer();
    setTerminal('$ Papan direset. Seret perangkat dari rak ke Slot 1 → Slot ' + slotCount + '.');
    render();
    emitChange();
  });
  container.querySelector('#mg-a11y-place').addEventListener('click', () => {
    if (!isAnimatingPing) placeNodeInSlot(selNode.value, Number(selSlot.value));
  });

  // Responsif menggambar ulang kabel SVG
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => drawWires()) : null;
  ro?.observe(container.querySelector('#mg-slots-stage'));
  window.addEventListener('resize', () => drawWires(), { passive: true });

  render();

  return {
    getEdges: () => buildEdgesFromSlots(),
    validate,
    runPingTest,
    reset: () => container.querySelector('#mg-reset-btn').click(),
  };
}
