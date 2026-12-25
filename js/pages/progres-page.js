import { store } from '../store.js';
import { getPathwayMeta } from '../adaptive-engine.js';
import { mountAppShell, escapeHtml, formatTimeAgo, showToast, animateCountUp } from '../app-common.js';

mountAppShell({ activePage: 'progres' });

function renderScoreChart(attempts) {
  const host = document.getElementById('score-chart-host');
  const scored = attempts.filter((a) => a.score_final !== null || a.score_raw !== null).slice(0, 8).reverse();
  if (scored.length === 0) {
    host.innerHTML = `<p class="text-sm text-muted">Belum ada percobaan latihan/evaluasi. Mulailah dari halaman <a href="./simulasi.html">Latihan &amp; Simulasi</a>.</p>`;
    return;
  }

  const w = 520;
  const h = 160;
  const pad = 28;
  const barW = Math.min(44, Math.floor((w - pad * 2) / scored.length) - 10);

  const bars = scored.map((a, idx) => {
    const val = Number(a.score_final ?? a.score_raw ?? 0);
    const bh = Math.max(4, Math.round((val / 100) * (h - pad * 2)));
    const x = pad + idx * (barW + 12);
    const y = h - pad - bh;
    const fill = a.grading_status === 'pending_teacher' ? '#f59e0b' : val >= 80 ? '#059669' : val >= 60 ? '#2563eb' : '#0d9488';
    return `
      <rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="6" fill="${fill}"/>
      <text x="${x + barW / 2}" y="${y - 5}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${Math.round(val)}</text>
      <text x="${x + barW / 2}" y="${h - 10}" text-anchor="middle" font-size="10" fill="currentColor" opacity="0.7">#${idx + 1}</text>
    `;
  }).join('');

  host.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafik batang riwayat nilai pribadi" style="width:100%;height:auto;color:var(--text-primary);">
      <line x1="${pad - 6}" y1="${h - pad}" x2="${w - 12}" y2="${h - pad}" stroke="var(--border-color)" stroke-width="1.2"/>
      ${bars}
    </svg>
    <p class="text-xs text-muted" style="margin:6px 0 0;">Warna kuning menandakan evaluasi uraian sementara yang masih menunggu verifikasi guru.</p>
  `;
}

async function render() {
  const topics = await store.loadTopics();
  const attempts = store.getAttempts();
  const cardsEl = document.getElementById('progres-topics-cards');

  cardsEl.innerHTML = topics
    .map((t) => {
      const st = store.getTopicState(t.slug);
      const meta = getPathwayMeta(st.current_pathway);
      return `
        <article class="stat-card stack" style="gap:8px;">
          <div class="row-between">
            <span class="badge ${meta.badgeClass}">${meta.label}</span>
            <span class="text-xs text-muted">Ulang: ${st.retry_cycle_count}/2</span>
          </div>
          <h2 style="margin:0;font-size:1rem;">${escapeHtml(t.short_title)}</h2>
          <div class="stat-value"><span data-count-target="${st.latest_composite_score}">0</span> <span class="text-xs text-muted font-bold">/ 100</span></div>
          <div class="text-xs text-muted">L: ${st.last_two_avg_score} · H: ${st.last_hint_independence} · M: ${Math.round(st.material_completion_pct)}%</div>
          <a href="./simulasi.html?topic=${encodeURIComponent(t.slug)}" class="btn btn-secondary btn-sm">Buka Latihan</a>
        </article>
      `;
    })
    .join('');

  cardsEl.querySelectorAll('[data-count-target]').forEach((el) => {
    const raw = Number(el.dataset.countTarget || 0);
    animateCountUp(el, raw, { decimals: Number.isInteger(raw) ? 0 : 1 });
  });

  // Rincian bobot topik utama
  const mainState = store.getTopicState('topologi-jaringan');
  const contribL = (0.6 * mainState.last_two_avg_score).toFixed(2);
  const contribH = (0.25 * mainState.last_hint_independence).toFixed(2);
  const contribM = (0.15 * mainState.material_completion_pct).toFixed(2);
  document.getElementById('weight-breakdown').innerHTML = `
    <div>
      <div class="row-between text-sm mb-1"><span>Nilai Latihan (L × 60%)</span><strong>${mainState.last_two_avg_score} → +${contribL}</strong></div>
      <div class="progress-track"><div class="progress-fill" style="width:${mainState.last_two_avg_score}%;"></div></div>
    </div>
    <div>
      <div class="row-between text-sm mb-1"><span>Kemandirian Tanpa Hint (H × 25%)</span><strong>${mainState.last_hint_independence} → +${contribH}</strong></div>
      <div class="progress-track"><div class="progress-fill calm" style="width:${mainState.last_hint_independence}%;"></div></div>
    </div>
    <div>
      <div class="row-between text-sm mb-1"><span>Penyelesaian Materi Wajib (M × 15%)</span><strong>${Math.round(mainState.material_completion_pct)}% → +${contribM}</strong></div>
      <div class="progress-track"><div class="progress-fill success" style="width:${Math.round(mainState.material_completion_pct)}%;"></div></div>
    </div>
  `;

  renderScoreChart(attempts);

  // Tabel riwayat
  const tblHost = document.getElementById('attempts-table-host');
  if (attempts.length === 0) {
    tblHost.innerHTML = `<div style="padding:14px;" class="text-sm text-muted">Belum ada riwayat sesi latihan atau evaluasi.</div>`;
  } else {
    tblHost.innerHTML = `
      <table class="data-table">
        <thead>
          <tr><th>Waktu</th><th>Topik</th><th>Jenis</th><th>Nilai</th><th>Hint</th><th>Status</th></tr>
        </thead>
        <tbody>
          ${attempts.map((a) => {
            const topicLabel = topics.find((t) => t.slug === a.topic_slug)?.short_title || a.topic_slug;
            const statusBadge = a.grading_status === 'verified'
              ? `<span class="badge badge-success">Terverifikasi Guru</span>`
              : a.grading_status === 'pending_teacher'
              ? `<span class="badge badge-warn">Menunggu Verifikasi Guru</span>`
              : `<span class="badge badge-primary">Otomatis</span>`;
            const scoreLabel = a.score_final !== null ? `${a.score_final}` : `${a.score_raw} (sementara)`;
            const note = a.teacher_note ? `<div class="text-xs text-muted mt-1">Catatan guru: ${escapeHtml(a.teacher_note)}</div>` : '';
            return `
              <tr>
                <td class="text-xs">${formatTimeAgo(a.submitted_at)}</td>
                <td>${escapeHtml(topicLabel)}${note}</td>
                <td>${a.attempt_type === 'evaluation' ? 'Evaluasi Hibrida' : 'Latihan'}</td>
                <td class="font-bold">${scoreLabel}</td>
                <td>${a.total_hints_used || 0}${a.total_auto_hints ? ` (${a.total_auto_hints} auto)` : ''}</td>
                <td>${statusBadge}</td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  // Toggle Mitra Sebaya
  const eligible = store.isEligibleForPeerMentor();
  const prefs = store.getUserPreferences();
  const toggle = document.getElementById('peer-optin-toggle');
  const note = document.getElementById('peer-optin-note');
  toggle.checked = prefs.is_peer_mentor_opt_in;
  toggle.disabled = !eligible;
  note.textContent = eligible
    ? 'Kamu memenuhi syarat Jalur Lanjutan! Pilihan ini menampilkan namamu di kartu Mitra Diskusi Sebaya.'
    : 'Selesaikan latihan topik hingga mencapai Jalur Lanjutan (Skor Komposit ≥ 80, L ≥ 80, Hint ≤ 1) untuk membuka opsi ini.';

  toggle.onchange = () => {
    store.updateUserPreferences({ is_peer_mentor_opt_in: toggle.checked });
    showToast(toggle.checked ? 'Terima kasih! Kamu kini terdaftar sebagai Mitra Diskusi Sebaya.' : 'Status Mitra Diskusi Sebaya dinonaktifkan.');
  };

  // Escalations pribadi
  const esc = store.getMyEscalations();
  const escHost = document.getElementById('my-escalations-host');
  if (esc.length === 0) {
    escHost.innerHTML = `<p class="text-sm text-muted" style="margin:0;">Tidak ada tiket pendampingan aktif saat ini.</p>`;
  } else {
    escHost.innerHTML = esc
      .map((e) => `
        <div style="padding:10px;border-radius:8px;background:var(--bg-subtle);border:1px solid var(--border-soft);margin-bottom:8px;">
          <div class="row-between">
            <strong>${escapeHtml(e.topic_title)}</strong>
            <span class="badge ${e.status === 'resolved' ? 'badge-success' : e.status === 'scheduled' ? 'badge-primary' : 'badge-warn'}">${e.status === 'resolved' ? 'Selesai' : e.status === 'scheduled' ? 'Terjadwal' : 'Terbuka'}</span>
          </div>
          <p class="text-xs text-muted mt-1" style="margin-bottom:0;">${escapeHtml(e.teacher_resolution_note || e.reason)}</p>
        </div>
      `)
      .join('');
  }

  // Log jeda layar
  const breakLogs = store.getBreakLogs();
  const blHost = document.getElementById('break-logs-host');
  const actionMap = { taken_break: 'Mengambil jeda 2 menit', snoozed: 'Menunda 5 menit', dismissed: 'Menutup pengingat' };
  if (breakLogs.length === 0) {
    blHost.innerHTML = `<p class="text-sm text-muted" style="margin:0;">Belum ada interaksi pengingat jeda tercatat.</p>`;
  } else {
    blHost.innerHTML = breakLogs.slice(0, 5)
      .map((l) => `<div class="row-between text-xs" style="padding:6px 0;border-bottom:1px solid var(--border-soft);"><span>${actionMap[l.action_taken] || l.action_taken}</span><span class="text-muted">${formatTimeAgo(l.triggered_at)}</span></div>`)
      .join('');
  }
}

document.getElementById('btn-reset-demo').addEventListener('click', () => {
  if (window.confirm('Reset seluruh progres lokal demo ke kondisi awal?')) {
    store.resetDemoData();
    showToast('Data demo berhasil direset ke awal.');
    render();
  }
});

render();
