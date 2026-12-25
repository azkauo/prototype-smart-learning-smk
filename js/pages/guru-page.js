import { store } from '../store.js';
import { mountAppShell, escapeHtml, formatTimeAgo, showToast } from '../app-common.js';

mountAppShell({ activePage: 'guru' });

let activeTab = 'escalations';
let revealTarget = null;

function render() {
  const data = store.getTeacherDashboardData();

  const openEscCount = data.escalations.filter((e) => e.status !== 'resolved').length;
  const pendingEvalCount = data.pendingEvaluations.filter((a) => a.grading_status === 'pending_teacher').length;
  const pendingRepCount = data.reports.filter((r) => r.status === 'pending').length;

  document.getElementById('kpi-escalations').textContent = String(openEscCount);
  document.getElementById('kpi-evaluations').textContent = String(pendingEvalCount);
  document.getElementById('kpi-reports').textContent = String(pendingRepCount);

  document.getElementById('class-dist-badges').innerHTML = `
    <span class="badge badge-calm">Dasar: ${data.pathwayCounts.dasar || 0}</span>
    <span class="badge badge-primary">Menengah: ${data.pathwayCounts.menengah || 0}</span>
    <span class="badge badge-success">Lanjutan: ${data.pathwayCounts.lanjutan || 0}</span>
  `;

  document.querySelectorAll('[data-guru-tab]').forEach((btn) => {
    const active = btn.dataset.guruTab === activeTab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  const host = document.getElementById('guru-tab-content');
  host.classList.remove('panel-swap');
  void host.offsetWidth;
  host.classList.add('panel-swap');
  if (activeTab === 'escalations') renderEscalations(host, data.escalations);
  else if (activeTab === 'evaluations') renderEvaluations(host, data.pendingEvaluations);
  else if (activeTab === 'moderation') renderModeration(host, data.reports, data.auditLogs);
  else renderCalibration(host, data.settings);
}

function renderEscalations(host, list) {
  if (list.length === 0) {
    host.innerHTML = `<p class="text-sm text-muted">Belum ada tiket eskalasi dari siswa.</p>`;
    return;
  }
  host.innerHTML = `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Siswa &amp; Topik</th><th>Alasan / Siklus</th><th>Status</th><th>Aksi Guru</th></tr>
        </thead>
        <tbody>
          ${list.map((e) => `
            <tr>
              <td>
                <strong>${escapeHtml(e.student_name)}</strong>
                <div class="text-xs text-muted">${escapeHtml(e.topic_title)} · ${formatTimeAgo(e.created_at)}</div>
              </td>
              <td>
                <div class="text-sm">${escapeHtml(e.reason)}</div>
                <div class="text-xs text-muted mt-1">Ulang saat eskalasi: ${e.retry_cycle_at_trigger}x</div>
                ${e.teacher_resolution_note ? `<div class="text-xs mt-1"><em>Catatan: ${escapeHtml(e.teacher_resolution_note)}</em></div>` : ''}
              </td>
              <td>
                <span class="badge ${e.status === 'resolved' ? 'badge-success' : e.status === 'scheduled' ? 'badge-primary' : 'badge-warn'}">
                  ${e.status === 'resolved' ? 'Selesai' : e.status === 'scheduled' ? 'Terjadwal' : 'Terbuka'}
                </span>
              </td>
              <td>
                ${e.status !== 'resolved' ? `
                  <div class="row">
                    ${e.status === 'open' ? `<button type="button" class="btn btn-secondary btn-sm" data-esc-schedule="${e.id}">Jadwalkan</button>` : ''}
                    <button type="button" class="btn btn-success btn-sm" data-esc-resolve="${e.id}">Selesaikan &amp; Reset Ulang</button>
                  </div>` : `<span class="text-xs text-muted">retry_cycle_count telah direset ke 0</span>`}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  host.querySelectorAll('[data-esc-schedule]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.scheduleEscalation(btn.dataset.escSchedule);
      showToast('Tiket ditandai Terjadwal.');
      render();
    });
  });

  host.querySelectorAll('[data-esc-resolve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.resolveEscalation(btn.dataset.escResolve, 'Pendampingan selesai di kelas/lab; siswa siap mencoba latihan ulang.');
      showToast('Tiket selesai & retry_cycle_count siswa otomatis direset ke 0.');
      render();
    });
  });
}

function renderEvaluations(host, list) {
  if (list.length === 0) {
    host.innerHTML = `<p class="text-sm text-muted">Belum ada pengumpulan evaluasi uraian. Coba kirim jawaban di halaman <a href="./evaluasi.html">Evaluasi Hibrida</a>.</p>`;
    return;
  }

  host.innerHTML = `<div class="stack">${list.map((a) => `
    <article class="card card-compact stack" style="background:var(--bg-subtle);gap:10px;">
      <div class="row-between">
        <div>
          <strong>${escapeHtml(a.student_name)}</strong> <span class="text-xs text-muted">· ID #${a.id} · ${formatTimeAgo(a.submitted_at)}</span>
        </div>
        <div class="row">
          <span class="badge ${a.keyword_check?.hasSource ? 'badge-success' : 'badge-warn'}">
            ${a.keyword_check?.hasSource ? '✓ Cek Sumber Terlampir' : '! Sumber Tidak Lengkap'}
          </span>
          <span class="badge ${a.grading_status === 'verified' ? 'badge-success' : 'badge-warn'}">
            ${a.grading_status === 'verified' ? `Terverifikasi (${a.teacher_score})` : 'Menunggu Verifikasi'}
          </span>
        </div>
      </div>

      <div class="text-sm"><strong>Sumber rujukan siswa:</strong> ${escapeHtml(a.source_citation_text || '-')}</div>
      <div class="text-sm" style="padding:10px;background:var(--bg-surface);border-radius:8px;border:1px solid var(--border-soft);">
        ${escapeHtml(a.essay_text || '-')}
      </div>
      <div class="row text-xs">
        <span>Graf Topologi: <strong>${a.topology_validation?.score ?? 0}/100</strong></span>
        <span>·</span>
        <span>Keyword terdeteksi: <strong>${a.keyword_check?.matchedCount ?? 0}/${a.keyword_check?.totalKeywords ?? 0}</strong></span>
        <span>·</span>
        <span>Skor sementara: <strong>${a.score_raw ?? 0}</strong></span>
      </div>

      <form class="row" data-verify-form="${a.id}">
        <label class="sr-only" for="vscore-${a.id}">Nilai akhir guru</label>
        <input type="number" id="vscore-${a.id}" class="input" min="0" max="100" value="${a.teacher_score ?? a.score_raw ?? 75}" style="width:110px;" required>
        <label class="sr-only" for="vnote-${a.id}">Catatan guru</label>
        <input type="text" id="vnote-${a.id}" class="input" value="${escapeHtml(a.teacher_note || '')}" placeholder="Catatan umpan balik untuk siswa…" style="flex:1;min-width:180px;">
        <button type="submit" class="btn btn-primary btn-sm">${a.grading_status === 'verified' ? 'Perbarui Nilai' : 'Verifikasi & Hitung Ulang'}</button>
      </form>
    </article>
  `).join('')}</div>`;

  host.querySelectorAll('[data-verify-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = Number(form.dataset.verifyForm);
      const score = Number(form.querySelector('input[type="number"]').value);
      const note = form.querySelector('input[type="text"]').value;
      store.verifyEvaluationAttempt(id, score, note);
      showToast(`Evaluasi #${id} terverifikasi (${score}). Skor Komposit siswa dihitung ulang.`);
      render();
    });
  });
}

function renderModeration(host, reports, auditLogs) {
  const reportsHtml = reports.length === 0
    ? `<p class="text-sm text-muted">Belum ada laporan forum masuk.</p>`
    : `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Target</th><th>Alasan Laporan</th><th>Status</th><th>Aksi &amp; Audit</th></tr></thead>
        <tbody>
          ${reports.map((r) => `
            <tr>
              <td>
                <span class="badge badge-neutral">${r.target_type === 'thread' ? 'Utas' : 'Balasan'} #${r.target_id}</span>
                ${r.target_is_anonymous ? `<span class="badge badge-calm">Anonim</span>` : ''}
                <div class="text-xs mt-1">${escapeHtml(r.target_excerpt)}</div>
              </td>
              <td>
                <div class="text-sm">${escapeHtml(r.reason)}</div>
                <div class="text-xs text-muted mt-1">Pelapor: ${escapeHtml(r.reporter_name)} · ${formatTimeAgo(r.created_at)}</div>
              </td>
              <td>
                <span class="badge ${r.status === 'pending' ? 'badge-warn' : 'badge-neutral'}">${escapeHtml(r.status)}</span>
                <div class="text-xs text-muted mt-1">Pesan: ${escapeHtml(r.target_status)}</div>
              </td>
              <td>
                <div class="row">
                  <button type="button" class="btn btn-warn btn-sm" data-reveal-type="${r.target_type}" data-reveal-id="${r.target_id}">Lihat Log Identitas</button>
                  ${r.target_status !== 'hidden'
                    ? `<button type="button" class="btn btn-danger-outline btn-sm" data-mod-id="${r.id}" data-mod-action="hide">Sembunyikan</button>`
                    : `<button type="button" class="btn btn-secondary btn-sm" data-mod-id="${r.id}" data-mod-action="restore">Pulihkan</button>`}
                  <button type="button" class="btn btn-secondary btn-sm" data-mod-id="${r.id}" data-mod-action="dismiss">Abaikan</button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>`;

  const auditHtml = auditLogs.length === 0
    ? `<p class="text-sm text-muted">Belum ada catatan pembukaan identitas anonim.</p>`
    : `<div class="table-wrap"><table class="data-table">
        <thead><tr><th>Waktu</th><th>Guru</th><th>Target</th><th>Identitas Dibuka</th><th>Alasan Wajib</th></tr></thead>
        <tbody>
          ${auditLogs.map((l) => `
            <tr>
              <td class="text-xs">${formatTimeAgo(l.viewed_at)}</td>
              <td class="text-sm">${escapeHtml(l.teacher_name)}</td>
              <td><code>${escapeHtml(l.target_type)} #${l.target_id}</code></td>
              <td class="font-bold">${escapeHtml(l.revealed_author)}</td>
              <td class="text-sm">${escapeHtml(l.reason)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table></div>`;

  host.innerHTML = `
    <div class="stack">
      <h3 style="margin:0;font-size:1.05rem;">Antrean Laporan Forum (forum_reports)</h3>
      ${reportsHtml}
      <hr class="divider">
      <h3 style="margin:0;font-size:1.05rem;">Riwayat Audit Identitas Anonim (anonymous_audit_logs)</h3>
      ${auditHtml}
    </div>
  `;

  host.querySelectorAll('[data-mod-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.moderateReport(btn.dataset.modId, btn.dataset.modAction);
      showToast('Status laporan moderasi diperbarui.');
      render();
    });
  });

  host.querySelectorAll('[data-reveal-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      revealTarget = { type: btn.dataset.revealType, id: Number(btn.dataset.revealId) };
      document.getElementById('reveal-reason').value = '';
      document.getElementById('reveal-result').classList.add('hidden');
      document.getElementById('reveal-submit').disabled = false;
      document.getElementById('reveal-modal').hidden = false;
    });
  });
}

function renderCalibration(host, settings) {
  host.innerHTML = `
    <div class="stack" style="max-width:640px;">
      <div class="card card-compact stack" style="background:var(--bg-subtle);gap:10px;">
        <h3 style="margin:0;font-size:1.05rem;">Aturan Penalti Auto-Hint (Edge Case #3)</h3>
        <label class="checkbox-row">
          <input type="checkbox" id="cal-auto-hint" ${settings.count_auto_hints_as_penalty !== false ? 'checked' : ''}>
          <span>Hitung <strong>Auto-Hint 1</strong> (saat salah 2x berturut-turut) sebagai penalti pada indeks kemandirian <em>H</em>.</span>
        </label>
        <p class="text-xs text-muted" style="margin:0;">Jika dimatikan, hanya hint yang dibuka manual oleh siswa yang mengurangi skor <em>H</em>.</p>
      </div>

      <div class="card card-compact stack" style="background:var(--bg-subtle);gap:10px;">
        <h3 style="margin:0;font-size:1.05rem;">Interval Pengingat Jeda Layar</h3>
        <div class="field">
          <label for="cal-break-min">Muncul setiap (rentang ergonomis 20–30 menit):</label>
          <select id="cal-break-min" class="select" style="width:200px;">
            <option value="20" ${Number(settings.break_interval_minutes) === 20 ? 'selected' : ''}>20 menit</option>
            <option value="25" ${Number(settings.break_interval_minutes) === 25 ? 'selected' : ''}>25 menit (default)</option>
            <option value="30" ${Number(settings.break_interval_minutes) === 30 ? 'selected' : ''}>30 menit</option>
          </select>
        </div>
      </div>

      <button type="button" id="cal-save-btn" class="btn btn-primary" style="align-self:flex-start;">Simpan Pengaturan Kalibrasi</button>
    </div>
  `;

  document.getElementById('cal-save-btn').addEventListener('click', () => {
    store.updateSettings({
      count_auto_hints_as_penalty: document.getElementById('cal-auto-hint').checked,
      break_interval_minutes: Number(document.getElementById('cal-break-min').value),
    });
    showToast('Pengaturan kalibrasi uji coba disimpan.');
    render();
  });
}

document.querySelectorAll('[data-guru-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.guruTab;
    render();
  });
});

document.getElementById('reveal-close').addEventListener('click', () => {
  document.getElementById('reveal-modal').hidden = true;
  render();
});

document.getElementById('reveal-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!revealTarget) return;
  try {
    const reason = document.getElementById('reveal-reason').value;
    const entry = store.revealAnonymousIdentity({
      targetType: revealTarget.type,
      targetId: revealTarget.id,
      reason,
    });
    const resBox = document.getElementById('reveal-result');
    resBox.classList.remove('hidden');
    resBox.innerHTML = `
      <strong>Identitas Pengirim Asli:</strong> ${escapeHtml(entry.revealed_author)}<br>
      <span class="text-xs">Tercatat pada <code>anonymous_audit_logs</code> (#${entry.id}) dengan alasan: "${escapeHtml(entry.reason)}".</span>
    `;
    document.getElementById('reveal-submit').disabled = true;
    render();
    showToast('Akses identitas anonim telah tercatat di audit log.');
  } catch (err) {
    showToast(err.message || 'Gagal membuka identitas.');
  }
});

render();
