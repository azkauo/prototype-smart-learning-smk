import { store } from '../store.js';
import { evaluateEssayKeywords } from '../adaptive-engine.js';
import { createTopologySimulator } from '../topology-sim.js';
import { mountAppShell, escapeHtml, showToast } from '../app-common.js';

mountAppShell({ activePage: 'evaluasi' });

let evalItem = null;
let topoSim = null;
const hintEvents = [];

async function init() {
  const allQ = await store.loadQuestions();
  evalItem = (allQ.evaluation || [])[0];
  if (!evalItem) return;

  document.getElementById('eval-title').textContent = evalItem.title;
  document.getElementById('eval-prompt').textContent = evalItem.prompt_text;

  topoSim = createTopologySimulator({
    container: document.getElementById('eval-topo-container'),
    spec: evalItem.topology_spec,
    onChange: ({ validation }) => {
      const badge = document.getElementById('eval-topo-status');
      if (validation.isValid) {
        badge.className = 'badge badge-success';
        badge.textContent = 'Topologi Valid (100)';
      } else {
        badge.className = 'badge badge-neutral';
        const filled = topoSim ? topoSim.getEdges().length : 0;
        badge.textContent = filled > 0 ? `${filled} sambungan terpasang` : 'Belum diuji';
      }
    },
  });

  document.getElementById('eval-btn-hint').addEventListener('click', () => {
    const box = document.getElementById('eval-hint-box');
    if (!hintEvents.some((h) => h.level === 1)) {
      hintEvents.push({ questionId: evalItem.id, level: 1, isAutoTriggered: false });
    }
    box.classList.remove('hidden');
    box.innerHTML = `<strong>Panduan Penulisan:</strong> ${escapeHtml(evalItem.hint_1_text)}<br><span class="text-sm">${escapeHtml(evalItem.hint_2_text)}</span>`;
  });

  document.getElementById('eval-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const sourceText = document.getElementById('eval-source-box').value.trim();
    const essayText = document.getElementById('eval-essay').value.trim();

    if (evalItem.keyword_checklist_json?.require_source_box && sourceText.length < 5) {
      showToast('Mohon isi Kotak Sumber Rujukan terlebih dahulu (min. 5 karakter).');
      document.getElementById('eval-source-box').focus();
      return;
    }
    if (essayText.length < 20) {
      showToast('Tuliskan jawaban uraian minimal 20 karakter agar guru dapat menilai pemahamanmu.');
      document.getElementById('eval-essay').focus();
      return;
    }

    const topoValidation = topoSim.validate();
    const keywordCheck = evaluateEssayKeywords(essayText, sourceText, evalItem.keyword_checklist_json);

    const attempt = store.submitHybridEvaluation({
      topicId: evalItem.topic_id,
      topicSlug: 'topologi-jaringan',
      topologyEdges: topoSim.getEdges(),
      topologyValidation: topoValidation,
      essayText,
      sourceCitation: sourceText,
      keywordCheck,
      hintEvents,
    });

    renderResult(attempt, topoValidation, keywordCheck);
    showToast('Evaluasi terkirim! Status saat ini: Menunggu Verifikasi Guru.');
  });
}

function renderResult(attempt, topoValidation, keywordCheck) {
  const sec = document.getElementById('eval-result-section');
  sec.classList.remove('hidden');
  sec.innerHTML = `
    <div class="row-between">
      <h2 class="card-title" style="margin:0;">Ringkasan Pengumpulan Evaluasi Hibrida</h2>
      <span class="badge badge-warn">Menunggu Verifikasi Guru</span>
    </div>
    <p class="text-sm text-muted" style="margin:0;">
      Skor sementara dihitung otomatis sebagai bantuan umpan balik awal. <strong>Nilai akhir dan pembaruan Skor Komposit</strong> akan aktif setelah Bapak/Ibu Guru memverifikasi jawaban uraian dan sumber rujukanmu di Dasbor Guru.
    </p>

    <div class="grid grid-2">
      <div class="card card-compact" style="background:var(--bg-subtle);">
        <div class="text-xs text-muted font-bold">Validasi Graf Topologi Otomatis</div>
        <div class="stat-value">${topoValidation.score} / 100</div>
        <div class="text-xs mt-1">${topoValidation.isValid ? 'Semua 4 koneksi jalur utama benar.' : `${topoValidation.matchedKeys.length} valid, ${topoValidation.missingKeys.length} belum terhubung.`}</div>
      </div>
      <div class="card card-compact" style="background:var(--bg-subtle);">
        <div class="text-xs text-muted font-bold">Checklist Kata Kunci Uraian (Sementara)</div>
        <div class="stat-value">${keywordCheck.matchedCount} / ${keywordCheck.totalKeywords}</div>
        <div class="text-xs mt-1">${keywordCheck.meetsTarget ? 'Mencapai target kata kunci awal!' : 'Guru akan menilai kedalaman penjelasan secara menyeluruh.'}</div>
      </div>
    </div>

    <div>
      <p class="text-sm font-bold mb-1">Kata Kunci yang Terdeteksi:</p>
      <div class="row">
        ${keywordCheck.details.map((d) => `
          <span class="badge ${d.found ? 'badge-success' : 'badge-neutral'}">${d.found ? '✓' : '○'} ${escapeHtml(d.keyword)}</span>
        `).join('')}
        <span class="badge ${keywordCheck.hasSource ? 'badge-success' : 'badge-warn'}">${keywordCheck.hasSource ? '✓ Sumber Terlampir' : '! Sumber Belum Lengkap'}</span>
      </div>
    </div>

    <div class="callout callout-calm">
      <strong>Langkah Selanjutnya:</strong> Kamu dapat memantau status verifikasi (ID Percobaan <code>#${attempt.id}</code>) pada halaman <a href="./progres.html">Progres Belajar Privat</a>, atau beralih ke <a href="./guru.html">Dasbor Guru</a> untuk mencoba alur verifikasi nilai.
    </div>
  `;
  sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

init();
