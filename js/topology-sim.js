/**
 * Smart Learning SMK — Dual/Triple-Mode Topology Simulator Engine
 * 1) Drag-and-Drop (desktop)
 * 2) Tap-to-Connect (ponsel & keyboard)
 * 3) Dropdown Aksesibilitas (screen reader: "Hubungkan [A] ke [B]")
 */
import { normalizeEdge, validateTopologyEdges } from './adaptive-engine.js';

function nodeIconSvg(nodeId) {
  switch (nodeId) {
    case 'pc':
      return `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>`;
    case 'utp':
      return `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 12c2.5-4 5.5 4 8 0s5.5 4 8 0"/><rect x="2" y="9" width="3" height="6" rx="1"/><rect x="19" y="9" width="3" height="6" rx="1"/></svg>`;
    case 'switch':
      return `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="7" width="20" height="10" rx="2"/><circle cx="6.5" cy="12" r="1"/><circle cx="10.5" cy="12" r="1"/><circle cx="14.5" cy="12" r="1"/><circle cx="18" cy="12" r="1"/></svg>`;
    case 'router':
      return `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M8 12h8M12 8v8M10 10l-2 2 2 2M14 10l2 2-2 2"/></svg>`;
    default:
      return `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 7 9a4 4 0 0 0 0 9Z"/></svg>`;
  }
}

export function createTopologySimulator({ container, spec, onChange = null }) {
  let edges = []; // Array<[fromId, toId]>
  let selectedNodeId = null;
  let draggedNodeId = null;
  const nodes = spec.nodes || [];
  const validSet = new Set((spec.valid_edges_undirected || []).map(([a, b]) => normalizeEdge(a, b)));

  function getLabel(id) {
    return nodes.find((n) => n.id === id)?.label || id;
  }

  // Acak sedikit posisi visual awal agar menjadi latihan nyata? Pertahankan urutan ramah atau pisah slot:
  // Di sini tampilkan dalam urutan yang sedikit diacak secara deterministik untuk mode simulasi,
  // tetap diberi label jelas sehingga siswa harus berpikir menyambungkan jalurnya.
  const displayOrder = ['pc', 'switch', 'utp', 'internet', 'router']
    .map((id) => nodes.find((n) => n.id === id))
    .filter(Boolean);
  nodes.forEach((n) => {
    if (!displayOrder.some((d) => d.id === n.id)) displayOrder.push(n);
  });

  container.innerHTML = `
    <div class="stack">
      <div class="topo-wrap">
        <div class="row-between mb-2">
          <span class="text-sm font-bold">Kanvas Koneksi Perangkat</span>
          <div class="row">
            <span class="badge badge-neutral" id="topo-mode-badge">Seret-lepas / Ketuk berurutan</span>
            <button type="button" class="btn btn-secondary btn-sm" id="topo-reset-btn">Ulangi Kabel</button>
          </div>
        </div>
        <div class="topo-nodes" id="topo-nodes-grid" role="group" aria-label="Perangkat jaringan yang dapat dihubungkan"></div>
        <div class="edge-chips" id="topo-edge-chips" aria-label="Daftar koneksi aktif"></div>
        <p id="topo-live-msg" class="text-sm mt-2" aria-live="polite" style="min-height:1.4em;margin-bottom:0;"></p>
      </div>

      <div class="card card-compact">
        <p class="text-sm font-bold mb-1">Alternatif Aksesibilitas (Keyboard &amp; Pembaca Layar)</p>
        <div class="row">
          <label class="sr-only" for="topo-sel-a">Perangkat A</label>
          <select id="topo-sel-a" class="select" style="width:auto;flex:1;min-width:130px;"></select>
          <span class="text-sm font-bold" aria-hidden="true">ke</span>
          <label class="sr-only" for="topo-sel-b">Perangkat B</label>
          <select id="topo-sel-b" class="select" style="width:auto;flex:1;min-width:130px;"></select>
          <button type="button" class="btn btn-primary btn-sm" id="topo-a11y-connect">Hubungkan</button>
        </div>
      </div>

      <div>
        <p class="text-sm font-bold mb-1">Status Langkah Koneksi (Hijau hanya jika hubungan valid):</p>
        <ul class="step-checklist" id="topo-checklist"></ul>
      </div>
    </div>
  `;

  const gridEl = container.querySelector('#topo-nodes-grid');
  const chipsEl = container.querySelector('#topo-edge-chips');
  const liveEl = container.querySelector('#topo-live-msg');
  const checklistEl = container.querySelector('#topo-checklist');
  const selA = container.querySelector('#topo-sel-a');
  const selB = container.querySelector('#topo-sel-b');

  nodes.forEach((n, idx) => {
    const optA = new Option(n.label, n.id);
    const optB = new Option(n.label, n.id);
    selA.add(optA);
    selB.add(optB);
    if (idx === 1) selB.value = n.id;
  });

  function announce(msg) {
    liveEl.textContent = msg;
  }

  function addEdge(a, b) {
    if (!a || !b || a === b) {
      announce('Pilih dua perangkat berbeda untuk dihubungkan.');
      return;
    }
    const key = normalizeEdge(a, b);
    if (edges.some(([x, y]) => normalizeEdge(x, y) === key)) {
      announce(`${getLabel(a)} dan ${getLabel(b)} sudah terhubung.`);
      return;
    }
    edges.push([a, b]);
    const isOk = validSet.has(key);
    announce(
      isOk
        ? `Koneksi valid: ${getLabel(a)} terhubung ke ${getLabel(b)}.`
        : `Koneksi ditambahkan: ${getLabel(a)} ke ${getLabel(b)}. Periksa urutan jalurnya.`
    );
    render();
  }

  function removeEdge(key) {
    edges = edges.filter(([x, y]) => normalizeEdge(x, y) !== key);
    announce('Satu koneksi kabel dilepas.');
    render();
  }

  function render() {
    const validation = validateTopologyEdges(edges, spec);

    // Render nodes
    gridEl.innerHTML = '';
    displayOrder.forEach((n) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'topo-node';
      btn.setAttribute('draggable', 'true');
      btn.dataset.nodeId = n.id;
      const connectedValid = validation.matchedKeys.some((k) => k.split('--').includes(n.id));
      if (connectedValid) btn.classList.add('is-connected');
      if (selectedNodeId === n.id) btn.classList.add('is-selected');
      btn.setAttribute('aria-pressed', String(selectedNodeId === n.id));
      btn.setAttribute('aria-label', `${n.label} (${n.sublabel}). Klik atau seret untuk menghubungkan.`);
      btn.innerHTML = `
        ${nodeIconSvg(n.id)}
        <span class="topo-node-title">${n.label}</span>
        <span class="topo-node-sub">${n.sublabel}</span>
      `;

      // Tap-to-Connect & Keyboard
      btn.addEventListener('click', () => {
        if (!selectedNodeId) {
          selectedNodeId = n.id;
          announce(`${n.label} dipilih. Sekarang pilih perangkat tujuan untuk menyambungkan kabel.`);
          render();
        } else if (selectedNodeId === n.id) {
          selectedNodeId = null;
          announce(`Pilihan ${n.label} dibatalkan.`);
          render();
        } else {
          const from = selectedNodeId;
          selectedNodeId = null;
          addEdge(from, n.id);
        }
      });

      // Drag-and-Drop (Desktop)
      btn.addEventListener('dragstart', (ev) => {
        draggedNodeId = n.id;
        ev.dataTransfer?.setData('text/plain', n.id);
        if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'link';
      });
      btn.addEventListener('dragover', (ev) => {
        ev.preventDefault();
        if (draggedNodeId && draggedNodeId !== n.id) btn.classList.add('is-drop-target');
      });
      btn.addEventListener('dragleave', () => btn.classList.remove('is-drop-target'));
      btn.addEventListener('drop', (ev) => {
        ev.preventDefault();
        btn.classList.remove('is-drop-target');
        const from = ev.dataTransfer?.getData('text/plain') || draggedNodeId;
        draggedNodeId = null;
        if (from && from !== n.id) {
          selectedNodeId = null;
          addEdge(from, n.id);
        }
      });
      btn.addEventListener('dragend', () => {
        draggedNodeId = null;
        gridEl.querySelectorAll('.is-drop-target').forEach((el) => el.classList.remove('is-drop-target'));
      });

      gridEl.appendChild(btn);
    });

    // Render edge chips
    chipsEl.innerHTML = '';
    if (edges.length === 0) {
      chipsEl.innerHTML = `<span class="text-sm text-muted">Belum ada kabel tersambung.</span>`;
    } else {
      edges.forEach(([a, b]) => {
        const key = normalizeEdge(a, b);
        const ok = validSet.has(key);
        const chip = document.createElement('span');
        chip.className = `edge-chip ${ok ? 'valid' : 'invalid'}`;
        chip.innerHTML = `
          <span aria-hidden="true">${ok ? '✓' : '!'}</span>
          <span>${getLabel(a)} ↔ ${getLabel(b)}</span>
          <button type="button" class="edge-remove" aria-label="Lepas koneksi ${getLabel(a)} ke ${getLabel(b)}">×</button>
        `;
        chip.querySelector('.edge-remove').addEventListener('click', () => removeEdge(key));
        chipsEl.appendChild(chip);
      });
    }

    // Render checklist (hanya hijau jika koneksi valid benar-benar terpasang!)
    checklistEl.innerHTML = '';
    (spec.step_labels || []).forEach((st) => {
      const done = validation.matchedKeys.includes(normalizeEdge(st.edge[0], st.edge[1]));
      const li = document.createElement('li');
      li.className = `step-item ${done ? 'done' : ''}`;
      li.innerHTML = `
        <span class="step-check" aria-hidden="true">${done ? '✓' : ''}</span>
        <span>${st.label}</span>
      `;
      checklistEl.appendChild(li);
    });

    if (typeof onChange === 'function') onChange({ edges: edges.slice(), validation });
  }

  container.querySelector('#topo-a11y-connect').addEventListener('click', () => {
    addEdge(selA.value, selB.value);
  });

  container.querySelector('#topo-reset-btn').addEventListener('click', () => {
    edges = [];
    selectedNodeId = null;
    announce('Semua koneksi kabel telah direset.');
    render();
  });

  render();

  return {
    getEdges: () => edges.slice(),
    validate: () => validateTopologyEdges(edges, spec),
    reset: () => {
      edges = [];
      selectedNodeId = null;
      render();
    },
  };
}
