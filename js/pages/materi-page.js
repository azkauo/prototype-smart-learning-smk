import { store } from '../store.js';
import { getPathwayMeta } from '../adaptive-engine.js';
import { mountAppShell, escapeHtml, openHelpModal, showToast } from '../app-common.js';
import { formatMmSs } from '../break-timer.js';

mountAppShell({ activePage: 'materi' });

let topics = [];
let currentTopic = null;
let currentFormat = 'text';
let activeMaterialId = null;
let videoTimerId = null;
let videoPlaying = false;
let videoSec = 0;
let videoRes = '360p';
let lastUserActivity = Date.now();

['mousemove', 'keydown', 'scroll', 'touchstart'].forEach((ev) => {
  window.addEventListener(ev, () => { lastUserActivity = Date.now(); }, { passive: true });
});

function stopVideoLoop() {
  if (videoTimerId) {
    clearInterval(videoTimerId);
    videoTimerId = null;
  }
  videoPlaying = false;
}

function getProgressRec(matId) {
  return store.getMaterialProgressList().find((p) => p.material_id === matId) || { is_completed: false, active_seconds: 0 };
}

function drawVideoScene(canvas, topic, sec, resolution) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const scenes = topic.video?.scenes || [];
  const scene = scenes.find((s) => sec >= s.start && sec < s.end) || scenes[scenes.length - 1] || {
    title: topic.title,
    caption: topic.description,
    highlight: [],
  };

  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Label resolusi & hemat kuota
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(18, 16, 210, 28);
  ctx.fillStyle = '#99f6e4';
  ctx.font = 'bold 13px ui-monospace, monospace';
  ctx.fillText(resolution === '360p' ? 'MODE 360p · HEMAT KUOTA' : 'MODE 720p · KUALITAS JERNIH', 28, 35);

  // Judul adegan
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(scene.title, 28, 86);

  // Diagram animasi sederhana 5 node
  const nodes = [
    { id: 'pc', label: 'PC Client', x: 75 },
    { id: 'utp', label: 'Kabel UTP', x: 220 },
    { id: 'switch', label: 'Switch', x: 365 },
    { id: 'router', label: 'Router', x: 510 },
    { id: 'internet', label: 'Internet', x: 655 },
  ];
  const cy = 175;
  nodes.forEach((n, i) => {
    const active = (scene.highlight || []).includes(n.id);
    if (i < nodes.length - 1) {
      const next = nodes[i + 1];
      const lineActive = active && (scene.highlight || []).includes(next.id);
      ctx.strokeStyle = lineActive ? '#2dd4bf' : 'rgba(148,163,184,0.45)';
      ctx.lineWidth = lineActive ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(n.x + 48, cy);
      ctx.lineTo(next.x - 48, cy);
      ctx.stroke();

      if (lineActive && videoPlaying) {
        const t = ((sec * 1.4 + i * 0.25) % 1);
        const px = n.x + 48 + (next.x - n.x - 96) * t;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(px, cy, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = active ? '#0d9488' : '#1e293b';
    ctx.strokeStyle = active ? '#5eead4' : '#64748b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(n.x - 48, cy - 32, 96, 64, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(n.label, n.x, cy + 5);
    ctx.textAlign = 'left';
  });

  // Ringkasan bawah canvas
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.fillRect(0, h - 60, w, 60);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '14px system-ui, sans-serif';
  const words = scene.caption.split(' ');
  let line1 = '';
  let line2 = '';
  words.forEach((word) => {
    if ((line1 + ' ' + word).length <= 82) line1 = (line1 + ' ' + word).trim();
    else line2 = (line2 + ' ' + word).trim();
  });
  ctx.fillText(line1, 24, h - 35);
  if (line2) ctx.fillText(line2, 24, h - 14);

  const capBar = document.getElementById('video-caption-bar');
  if (capBar) capBar.textContent = `[${formatMmSs(sec)}] ${scene.caption}`;
}

function updateProgressSidebar() {
  const st = store.getTopicState(currentTopic.slug);
  document.getElementById('material-pct-text').textContent = `${Math.round(st.material_completion_pct)}%`;
  document.getElementById('material-pct-bar').style.width = `${Math.round(st.material_completion_pct)}%`;
  const rec = activeMaterialId ? getProgressRec(activeMaterialId) : { active_seconds: 0 };
  document.getElementById('material-heartbeat-status').textContent =
    `Waktu baca/tonton aktif pada bagian ini: ${rec.active_seconds} detik.`;
}

function renderPanel() {
  stopVideoLoop();
  document.querySelectorAll('.tab-btn[data-format]').forEach((btn) => {
    const active = btn.dataset.format === currentFormat;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  const panel = document.getElementById('panel-content');
  panel.classList.remove('panel-swap');
  void panel.offsetWidth;
  panel.classList.add('panel-swap');
  const st = store.getTopicState(currentTopic.slug);
  const currentPathway = st.current_pathway || 'dasar';
  const items = currentTopic.materials
    .filter((m) => m.format_type === currentFormat)
    .slice()
    .sort((a, b) => {
      const aMatch = a.tier_level === currentPathway ? 0 : 1;
      const bMatch = b.tier_level === currentPathway ? 0 : 1;
      return aMatch - bMatch || (a.order_index || 0) - (b.order_index || 0);
    });
  activeMaterialId = items[0]?.id || null;

  if (currentFormat === 'text') {
    panel.innerHTML = items.map((m) => {
      const rec = getProgressRec(m.id);
      const isRecommended = m.tier_level === currentPathway;
      return `
        <article class="card card-compact mb-2" style="background:var(--bg-subtle);${isRecommended ? 'border:1.5px solid var(--accent-primary);' : ''}">
          <div class="row-between mb-1">
            <div class="row">
              <span class="badge badge-neutral">Tingkat: ${escapeHtml(m.tier_level)}</span>
              ${m.is_required ? `<span class="badge badge-primary">Wajib</span>` : `<span class="badge badge-neutral">Pengayaan</span>`}
              ${isRecommended ? `<span class="badge badge-calm">Disarankan untuk Jalurmu</span>` : ''}
            </div>
            <button type="button" class="btn btn-sm ${rec.is_completed ? 'btn-success' : 'btn-secondary'}" data-toggle-done="${m.id}">
              ${rec.is_completed ? '✓ Sudah Selesai' : 'Tandai Selesai'}
            </button>
          </div>
          <h2 style="margin:6px 0 10px;font-size:1.15rem;">${escapeHtml(m.title)}</h2>
          <div class="prose">${m.content_html}</div>
          <p class="text-xs text-muted mt-2" style="margin-bottom:0;"><strong>Sumber:</strong> ${escapeHtml(m.source_reference)} · Kurator: ${escapeHtml(m.curated_by)}</p>
        </article>
      `;
    }).join('');
  } else if (currentFormat === 'illustration') {
    panel.innerHTML = items.map((m) => {
      const rec = getProgressRec(m.id);
      return `
        <article class="stack">
          <div class="row-between">
            <h2 style="margin:0;font-size:1.15rem;">${escapeHtml(m.title)}</h2>
            <button type="button" class="btn btn-sm ${rec.is_completed ? 'btn-success' : 'btn-secondary'}" data-toggle-done="${m.id}">
              ${rec.is_completed ? '✓ Sudah Selesai' : 'Tandai Selesai'}
            </button>
          </div>
          <figure style="margin:0;background:var(--bg-subtle);padding:12px;border-radius:12px;border:1px solid var(--border-soft);">
            <img src="${escapeHtml(m.media_url)}" alt="${escapeHtml(m.image_alt || m.title)}" style="display:block;margin:0 auto;border-radius:8px;">
            <figcaption class="text-xs text-muted mt-1">${escapeHtml(m.image_alt || m.title)}</figcaption>
          </figure>
          <div class="prose">${m.content_html}</div>
          <p class="text-xs text-muted" style="margin:0;"><strong>Sumber:</strong> ${escapeHtml(m.source_reference)} · Kurator: ${escapeHtml(m.curated_by)}</p>
        </article>
      `;
    }).join('');
  } else {
    const m = items[0];
    const rec = m ? getProgressRec(m.id) : { is_completed: false };
    const vid = currentTopic.video;
    const duration = vid.duration_seconds || 180;
    const extUrl = vid.external_urls?.[videoRes];
    videoSec = 0;

    panel.innerHTML = `
      <div class="stack">
        <div class="row-between">
          <div>
            <h2 style="margin:0;font-size:1.15rem;">${escapeHtml(vid.title)}</h2>
            <span class="text-xs text-muted">Durasi: ${escapeHtml(vid.duration_label)} · Dilengkapi teks transkrip WebVTT</span>
          </div>
          <button type="button" class="btn btn-sm ${rec.is_completed ? 'btn-success' : 'btn-secondary'}" data-toggle-done="${m.id}">
            ${rec.is_completed ? '✓ Sudah Selesai' : 'Tandai Selesai'}
          </button>
        </div>

        <div class="row-between">
          <div class="row" role="group" aria-label="Pilih resolusi video">
            ${vid.resolutions.map((r) => `
              <button type="button" class="btn btn-sm ${videoRes === r.id ? 'btn-primary' : 'btn-secondary'}" data-res="${r.id}">
                ${escapeHtml(r.label)} (${escapeHtml(r.estimate)})
              </button>
            `).join('')}
          </div>
          <span class="text-xs text-muted mono" id="video-bitrate-label">Bitrate: ${escapeHtml(vid.resolutions.find((r) => r.id === videoRes)?.bitrate || '170 kbps')}</span>
        </div>

        <div class="video-stage">
          ${extUrl
            ? `<video controls preload="metadata" style="width:100%;display:block;">
                 <source src="${escapeHtml(extUrl)}" type="video/mp4">
                 <track kind="captions" srclang="id" label="Bahasa Indonesia" src="${escapeHtml(vid.transcript_vtt)}" default>
               </video>`
            : `<canvas id="edu-video-canvas" width="760" height="300" aria-label="Animasi penjelasan materi ${escapeHtml(vid.title)}"></canvas>
               <div class="video-caption-bar" id="video-caption-bar" aria-live="polite"></div>
               <div class="video-controls">
                 <button type="button" class="btn btn-primary btn-sm" id="btn-vid-play">▶ Putar</button>
                 <label for="vid-seek" class="sr-only">Posisi waktu video</label>
                 <input type="range" id="vid-seek" min="0" max="${duration}" value="0" style="flex:1;min-width:120px;">
                 <span id="vid-time" class="mono text-xs" style="color:#e2e8f0;">00:00 / ${escapeHtml(vid.duration_label)}</span>
               </div>`}
        </div>

        <div class="prose">${m.content_html}</div>

        <details open class="card card-compact" style="background:var(--bg-subtle);">
          <summary class="font-bold" style="cursor:pointer;min-height:36px;">Panel Transkrip Teks (Aksesibilitas &amp; Hemat Kuota)</summary>
          <pre style="white-space:pre-wrap;font-family:inherit;font-size:0.9rem;margin:8px 0 0;line-height:1.6;">${escapeHtml(m.transcript_text || '')}</pre>
          <a href="${escapeHtml(vid.transcript_vtt)}" download class="text-xs font-bold mt-2" style="display:inline-block;">Unduh berkas transkrip WebVTT (.vtt)</a>
        </details>
        <p class="text-xs text-muted" style="margin:0;"><strong>Sumber:</strong> ${escapeHtml(m.source_reference)} · Kurator: ${escapeHtml(m.curated_by)}</p>
      </div>
    `;

    const canvas = document.getElementById('edu-video-canvas');
    if (canvas) {
      drawVideoScene(canvas, currentTopic, videoSec, videoRes);
      const playBtn = document.getElementById('btn-vid-play');
      const seek = document.getElementById('vid-seek');
      const timeEl = document.getElementById('vid-time');

      const syncFrame = () => {
        drawVideoScene(canvas, currentTopic, videoSec, videoRes);
        seek.value = String(videoSec);
        timeEl.textContent = `${formatMmSs(videoSec)} / ${vid.duration_label}`;
      };

      playBtn.addEventListener('click', () => {
        if (videoPlaying) {
          stopVideoLoop();
          playBtn.textContent = '▶ Putar';
        } else {
          videoPlaying = true;
          playBtn.textContent = '❚❚ Jeda';
          if (videoSec >= duration) videoSec = 0;
          videoTimerId = setInterval(() => {
            videoSec += 1;
            if (videoSec >= duration) {
              stopVideoLoop();
              playBtn.textContent = '↻ Putar Ulang';
              store.updateMaterialHeartbeat(m.id, currentTopic.slug, 5, true).then(updateProgressSidebar);
            }
            syncFrame();
          }, 1000);
        }
      });

      seek.addEventListener('input', () => {
        videoSec = Number(seek.value);
        syncFrame();
      });
    }

    panel.querySelectorAll('[data-res]').forEach((btn) => {
      btn.addEventListener('click', () => {
        videoRes = btn.dataset.res;
        showToast(`Resolusi video diatur ke ${videoRes === '360p' ? '360p Hemat Kuota' : '720p Jernih'}.`);
        renderPanel();
      });
    });
  }

  panel.querySelectorAll('[data-toggle-done]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const matId = Number(btn.dataset.toggleDone);
      const curr = getProgressRec(matId).is_completed;
      const res = await store.updateMaterialHeartbeat(matId, currentTopic.slug, 0, !curr);
      showToast(!curr ? `Materi ditandai selesai! Progres (M): ${res.materialPct}%` : 'Tanda selesai dibatalkan.');
      renderPanel();
      updateProgressSidebar();
    });
  });

  updateProgressSidebar();
}

function loadTopic(slug, preferredTab = null) {
  currentTopic = topics.find((t) => t.slug === slug) || topics[0];
  store.setLastTopicSlug(currentTopic.slug);
  const st = store.getTopicState(currentTopic.slug);
  currentFormat = preferredTab || st.preferred_format || 'text';

  document.getElementById('topic-select').value = currentTopic.slug;
  document.getElementById('materi-topic-title').textContent = currentTopic.title;
  document.getElementById('materi-topic-desc').textContent = currentTopic.description;
  document.getElementById('link-to-sim').href = `./simulasi.html?topic=${encodeURIComponent(currentTopic.slug)}`;
  document.getElementById('pdf-download-link').href = currentTopic.pdf_summary_path;

  const meta = getPathwayMeta(st.current_pathway);
  const pwBadge = document.getElementById('materi-pathway-badge');
  if (pwBadge) {
    pwBadge.className = `badge ${meta.badgeClass}`;
    pwBadge.textContent = meta.label;
  }

  const objList = document.getElementById('learning-objectives-list');
  if (objList) {
    objList.innerHTML = (currentTopic.learning_objectives || [])
      .map((obj) => `<li>${escapeHtml(obj)}</li>`)
      .join('');
  }

  const weBox = document.getElementById('worked-example-box');
  if (weBox) {
    const we = currentTopic.worked_example;
    if (we) {
      const steps = we.steps || [];
      let revealedCount = 1;
      const drawWe = () => {
        weBox.classList.remove('hidden');
        const doneAll = revealedCount >= steps.length;
        weBox.innerHTML = `
          <div class="row-between mb-1">
            <span class="badge badge-calm">Scaffolding (Vygotsky)</span>
            <span class="text-xs font-bold">${Math.min(revealedCount, steps.length)} / ${steps.length} langkah terbuka</span>
          </div>
          <h3 id="worked-example-title" style="margin:4px 0 6px;font-size:1.02rem;">${escapeHtml(we.title)}</h3>
          <p class="text-sm mb-2"><strong>Pertanyaan:</strong> ${escapeHtml(we.question)}</p>
          <div class="stack" style="gap:8px;margin-bottom:10px;">
            ${steps.slice(0, revealedCount).map((s) => `<div class="we-step text-sm">${escapeHtml(s)}</div>`).join('')}
          </div>
          ${doneAll ? `<div class="callout callout-success text-sm" style="margin-bottom:10px;"><strong>Kesimpulan:</strong> ${escapeHtml(we.answer_summary)}</div>` : ''}
          <div class="row">
            ${!doneAll
              ? `<button type="button" class="btn btn-calm btn-sm" id="we-next-step">Tampilkan Langkah Berikutnya →</button>
                 <button type="button" class="btn btn-secondary btn-sm" id="we-show-all">Buka Semua</button>`
              : `<button type="button" class="btn btn-secondary btn-sm" id="we-reset">Ulangi Langkah</button>`}
          </div>
        `;
        weBox.querySelector('#we-next-step')?.addEventListener('click', () => { revealedCount += 1; drawWe(); });
        weBox.querySelector('#we-show-all')?.addEventListener('click', () => { revealedCount = steps.length; drawWe(); });
        weBox.querySelector('#we-reset')?.addEventListener('click', () => { revealedCount = 1; drawWe(); });
      };
      drawWe();
    } else {
      weBox.classList.add('hidden');
    }
  }

  const refsList = document.getElementById('references-list');
  refsList.innerHTML = (currentTopic.references || [])
    .map((r) => `
      <li class="text-sm" style="padding:10px;background:var(--bg-subtle);border-radius:8px;border:1px solid var(--border-soft);">
        <a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="font-bold">${escapeHtml(r.title)}</a>
        <div class="text-xs text-muted mt-1">${escapeHtml(r.publisher)} — ${escapeHtml(r.note)}</div>
      </li>
    `)
    .join('');

  renderPanel();
}

async function init() {
  topics = await store.loadTopics();
  const sel = document.getElementById('topic-select');
  topics.forEach((t) => sel.add(new Option(t.title, t.slug)));

  const params = new URLSearchParams(window.location.search);
  const startSlug = params.get('topic') || store.getLastTopicSlug();
  const startTab = params.get('format');
  loadTopic(startSlug, startTab);

  sel.addEventListener('change', () => loadTopic(sel.value, currentFormat));

  document.querySelectorAll('.tab-btn[data-format]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentFormat = btn.dataset.format;
      renderPanel();
    });
  });

  document.getElementById('btn-need-help').addEventListener('click', () => {
    openHelpModal(currentTopic.slug);
  });

  document.getElementById('btn-cache-offline').addEventListener('click', async () => {
    const status = document.getElementById('offline-cache-status');
    try {
      if ('caches' in window) {
        const cache = await caches.open('smart-learning-smk-v4');
        await cache.addAll([
          './assets/pdf/ringkasan-jaringan.pdf',
          './assets/img/topology-overview.svg',
          './assets/img/osi-tcpip-layers.svg',
          './assets/img/ip-addressing.svg',
          './assets/img/transmission-media.svg',
          './assets/img/protocols-services.svg',
          './assets/img/security-troubleshooting.svg',
          './assets/vtt/dasar-jaringan.vtt',
        ]);
        status.textContent = '✓ Ringkasan PDF dan diagram tersimpan luring di browser.';
        showToast('Aset ringkasan PDF siap dibuka tanpa koneksi Internet.');
      } else {
        status.textContent = 'Gunakan tombol Unduh Ringkasan PDF di atas untuk menyimpan ke perangkat.';
      }
    } catch (_) {
      status.textContent = 'Penyimpanan cache luring memerlukan akses HTTPS atau localhost.';
    }
  });

  // Heartbeat waktu aktif setiap 5 detik saat tab aktif & tidak idle
  setInterval(async () => {
    const isVisible = document.visibilityState === 'visible';
    const isActive = Date.now() - lastUserActivity < 2 * 60 * 1000;
    if (isVisible && isActive && activeMaterialId && currentTopic) {
      await store.updateMaterialHeartbeat(activeMaterialId, currentTopic.slug, 5, null);
      updateProgressSidebar();
    }
  }, 5000);
}

init();
