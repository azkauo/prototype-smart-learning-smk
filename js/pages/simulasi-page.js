import { store } from '../store.js';
import {
  computeHintIndependence,
  countEffectiveHints,
  getPathwayMeta,
} from '../adaptive-engine.js';
import { createTopologySimulator } from '../topology-sim.js';
import { mountAppShell, escapeHtml, openHelpModal, showToast } from '../app-common.js';

const { timer } = mountAppShell({ activePage: 'latihan' });

let topics = [];
let allQuestions = null;
let currentTopic = null;
let sessionQuestions = [];
let questionMode = 'adaptive'; // 'adaptive' | 'all'
let qIndex = 0;
let hintEvents = []; // { questionId, level, isAutoTriggered }
let consecutiveWrongMap = {};
let answeredResults = [];
let currentTopoSim = null;
let sessionFailedAfterHint2 = false;

function updateSidebar() {
  if (!currentTopic) return;
  const st = store.getTopicState(currentTopic.slug);
  const meta = getPathwayMeta(st.current_pathway);
  const countAuto = store.getSettings().count_auto_hints_as_penalty !== false;
  const effHints = countEffectiveHints(hintEvents, countAuto);
  const H = computeHintIndependence(effHints);

  const badge = document.getElementById('side-pathway-badge');
  badge.className = `badge ${meta.badgeClass}`;
  badge.textContent = meta.short;
  document.getElementById('side-composite').textContent = `${st.latest_composite_score} / 100`;
  document.getElementById('side-hints-used').textContent = `${effHints} hint (H = ${H})`;
  document.getElementById('side-mat-pct').textContent = `${Math.round(st.material_completion_pct)}%`;
  document.getElementById('side-retry-count').textContent = `${st.retry_cycle_count} / 2`;
  document.getElementById('side-materi-link').href = `./materi.html?topic=${encodeURIComponent(currentTopic.slug)}`;
  document.getElementById('side-auto-hint-rule').textContent = countAuto
    ? 'Kalibrasi guru: Auto-hint ikut dihitung ke indeks H (hint unik sesi ini).'
    : 'Kalibrasi guru: Auto-hint dikecualikan dari penalti indeks H.';
}

function recordHint(questionId, level, isAutoTriggered = false) {
  if (hintEvents.some((h) => h.questionId === questionId && h.level === level)) return false;
  hintEvents.push({ questionId, level, isAutoTriggered });
  updateSidebar();
  return true;
}

function hasHint(questionId, level) {
  return hintEvents.some((h) => h.questionId === questionId && h.level === level);
}

function selectQuestionsForPathway(topicQuestions, pathway) {
  if (questionMode === 'all') return topicQuestions;

  // Sesuai tabel adaptasi makalah hal. 28:
  // - Dasar: penguatan konsep dasar + simulasi topologi dasar
  // - Menengah: simulasi topologi + studi kasus menengah (plus dasar bila soal sedikit)
  // - Lanjutan: studi kasus lanjutan (plus simulasi bila tidak ada soal lanjutan cukup)
  const topo = topicQuestions.filter((q) => q.question_type === 'topology_dnd');
  const dasar = topicQuestions.filter((q) => q.difficulty === 'dasar');
  const menengah = topicQuestions.filter((q) => q.difficulty === 'menengah');
  const lanjutan = topicQuestions.filter((q) => q.difficulty === 'lanjutan');

  let chosen = [];
  if (pathway === 'dasar') {
    chosen = dasar.length > 0 ? dasar : topicQuestions;
  } else if (pathway === 'lanjutan') {
    chosen = lanjutan.length > 0 ? lanjutan : menengah.length > 0 ? menengah : topicQuestions;
    if (chosen.length < 2 && topo.length > 0) chosen = [...topo, ...chosen];
  } else {
    chosen = [...topo, ...menengah];
    if (chosen.length < 2) chosen = [...dasar, ...menengah];
  }

  // Hapus duplikat dengan mempertahankan urutan
  const seen = new Set();
  return chosen.filter((q) => {
    if (seen.has(q.id)) return false;
    seen.add(q.id);
    return true;
  });
}

function updateModeBar() {
  const st = store.getTopicState(currentTopic.slug);
  const meta = getPathwayMeta(st.current_pathway);
  const btnAd = document.getElementById('btn-mode-adaptive');
  const btnAll = document.getElementById('btn-mode-all');
  const desc = document.getElementById('adaptive-mode-desc');
  if (btnAd && btnAll) {
    btnAd.className = `btn btn-sm ${questionMode === 'adaptive' ? 'btn-primary' : 'btn-secondary'}`;
    btnAll.className = `btn btn-sm ${questionMode === 'all' ? 'btn-primary' : 'btn-secondary'}`;
  }
  if (desc) {
    desc.innerHTML = questionMode === 'adaptive'
      ? `Menampilkan <strong>${sessionQuestions.length} soal</strong> yang disarankan untuk <strong>${meta.label}</strong> (kamu tetap bebas berpindah ke Semua Soal kapan saja).`
      : `Menampilkan seluruh <strong>${sessionQuestions.length} soal</strong> pada topik ini (Dasar, Menengah, dan Lanjutan).`;
  }
}

function startTopicSession(slug, modeOverride = null) {
  currentTopic = topics.find((t) => t.slug === slug) || topics[0];
  if (modeOverride) questionMode = modeOverride;
  store.setLastTopicSlug(currentTopic.slug);
  document.getElementById('sim-topic-select').value = currentTopic.slug;
  const st = store.getTopicState(currentTopic.slug);
  const topicQs = (allQuestions.practice || []).filter((q) => q.topic_id === currentTopic.id);
  sessionQuestions = selectQuestionsForPathway(topicQs, st.current_pathway);
  qIndex = 0;
  hintEvents = [];
  consecutiveWrongMap = {};
  answeredResults = [];
  sessionFailedAfterHint2 = false;
  updateSidebar();
  updateModeBar();
  renderCurrentQuestion();
}

function renderHintBoxes(q, host) {
  const show1 = hasHint(q.id, 1);
  const show2 = hasHint(q.id, 2);
  let html = '';
  if (show1) {
    const isAuto = hintEvents.find((h) => h.questionId === q.id && h.level === 1)?.isAutoTriggered;
    html += `
      <div class="callout callout-calm mt-2" aria-live="polite">
        <strong>Hint 1 ${isAuto ? '(Ditampilkan Otomatis)' : ''}:</strong>
        <p class="text-sm mt-1" style="margin-bottom:0;">${escapeHtml(q.hint_1_text)}</p>
      </div>`;
  }
  if (show2) {
    html += `
      <div class="callout callout-calm mt-2" aria-live="polite">
        <strong>Hint 2 (Panduan Lengkap):</strong>
        <p class="text-sm mt-1" style="margin-bottom:${q.hint_2_image_url ? '10px' : '0'};">${escapeHtml(q.hint_2_text)}</p>
        ${q.hint_2_image_url ? `<img src="${escapeHtml(q.hint_2_image_url)}" alt="Skema panduan Hint 2 urutan koneksi topologi" style="border-radius:10px;">` : ''}
      </div>`;
  }
  host.innerHTML = html;
}

async function handleWrongAttempt(q, feedbackHost, hintHost, extraReason = '') {
  consecutiveWrongMap[q.id] = (consecutiveWrongMap[q.id] || 0) + 1;
  const wrongCount = consecutiveWrongMap[q.id];

  // Kasus 1: Masih gagal setelah Hint 2 -> Retry Social atau Eskalasi Guru
  if (hasHint(q.id, 2) && wrongCount >= 3) {
    sessionFailedAfterHint2 = true;
    const outcome = store.registerFailedAfterHint2(currentTopic.id, currentTopic.slug, currentTopic.title);
    const msg = await store.pickEmpathyMessage(outcome.action === 'escalated' ? 'escalation' : 'retry_social');
    updateSidebar();

    if (outcome.action === 'escalated') {
      feedbackHost.innerHTML = `
        <div class="callout callout-calm" role="status" aria-live="polite">
          <strong>Eskalasi Ramah ke Guru Terkirim</strong>
          <p class="text-sm mt-1">${escapeHtml(msg)}</p>
          <p class="text-xs mt-1">Batas ulang 2 siklus tercapai. Tiket pendampingan berstatus <code>Terbuka</code> telah masuk ke Dasbor Guru.</p>
          <div class="row mt-2">
            <a href="./progres.html" class="btn btn-primary btn-sm">Lihat Status di Progres</a>
            <a href="./guru.html" class="btn btn-secondary btn-sm">Buka Dasbor Guru (Demo)</a>
          </div>
        </div>`;
    } else {
      feedbackHost.innerHTML = `
        <div class="callout callout-calm" role="status" aria-live="polite">
          <strong>Yuk Tenang Sejenak &amp; Cari Dukungan (Siklus Ulang ${outcome.retry_cycle_count} / 2)</strong>
          <p class="text-sm mt-1">${escapeHtml(msg)}</p>
          <div class="row mt-2">
            <a href="./diskusi.html?topic=${encodeURIComponent(currentTopic.slug)}&anon=1" class="btn btn-calm btn-sm">Tanya Anonim di Forum</a>
            <a href="./materi.html?topic=${encodeURIComponent(currentTopic.slug)}&format=illustration" class="btn btn-secondary btn-sm">Tinjau Materi Visual</a>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-retry-now">Coba Lagi Nanti / Lanjut</button>
          </div>
        </div>`;
      feedbackHost.querySelector('#btn-retry-now')?.addEventListener('click', () => {
        showToast('Kamu bisa mencoba ulang soal ini kapan saja setelah meninjau materi.');
      });
    }
    return;
  }

  // Kasus 2: Salah 2x berturut-turut -> Pesan Empatik + Auto Hint 1 + Opsi Jeda 2 Menit
  if (wrongCount === 2) {
    const empathy = await store.pickEmpathyMessage('two_wrong');
    recordHint(q.id, 1, true);
    renderHintBoxes(q, hintHost);
    feedbackHost.innerHTML = `
      <div class="callout callout-calm" role="status" aria-live="polite">
        <div class="row-between">
          <strong>Dukungan Belajar (Salah 2x Berturut-turut)</strong>
          <span class="badge badge-calm">Auto Hint 1 Aktif</span>
        </div>
        <p class="text-sm mt-1">${escapeHtml(empathy)}</p>
        ${extraReason ? `<p class="text-xs mt-1"><strong>Catatan teknis:</strong> ${escapeHtml(extraReason)}</p>` : ''}
        <div class="row mt-2">
          <button type="button" class="btn btn-calm btn-sm" id="btn-empathy-break">Jeda 2 Menit</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-empathy-hint2">Lihat Hint 2</button>
        </div>
      </div>`;
    feedbackHost.querySelector('#btn-empathy-break').addEventListener('click', () => timer.startTwoMinuteBreak());
    feedbackHost.querySelector('#btn-empathy-hint2').addEventListener('click', () => {
      recordHint(q.id, 2, false);
      renderHintBoxes(q, hintHost);
      showToast('Hint 2 dibuka. Jika masih gagal pada percobaan berikutnya, sistem mengarahkan ke bantuan sosial.');
    });
    return;
  }

  // Kasus 3: Salah pertama
  feedbackHost.innerHTML = `
    <div class="callout callout-warn" role="status" aria-live="polite">
      <strong>Belum sepenuhnya tepat — coba periksa kembali, ya!</strong>
      <p class="text-sm mt-1" style="margin-bottom:0;">${escapeHtml(extraReason || 'Kamu bisa mencoba lagi atau menekan tombol Hint 1 untuk petunjuk awal.')}</p>
    </div>`;
}

function renderCurrentQuestion() {
  const stage = document.getElementById('sim-stage');
  const q = sessionQuestions[qIndex];
  currentTopoSim = null;

  if (!q) {
    renderSummary();
    return;
  }

  const total = sessionQuestions.length;
  stage.innerHTML = `
    <div class="row-between">
      <div class="row">
        <span class="badge badge-primary">Soal ${qIndex + 1} dari ${total}</span>
        <span class="badge badge-neutral">Tingkat: ${escapeHtml(q.difficulty)}</span>
        <span class="badge badge-neutral">${q.question_type === 'topology_dnd' ? 'Simulasi Topologi' : 'Pilihan Ganda'}</span>
      </div>
      <span class="text-xs text-muted">Kesalahan beruntun soal ini: <strong id="wrong-counter">${consecutiveWrongMap[q.id] || 0}</strong></span>
    </div>
    <div class="progress-track"><div class="progress-fill" style="width:${Math.round(((qIndex + 1) / total) * 100)}%;"></div></div>

    <h2 style="margin:4px 0 0;font-size:1.18rem;">${escapeHtml(q.prompt_text)}</h2>

    <div id="question-body" class="panel-swap"></div>

    <div class="row">
      <button type="button" class="btn btn-primary" id="btn-check-answer">Periksa Jawaban</button>
      <button type="button" class="btn btn-calm btn-sm" id="btn-hint-1">Hint 1</button>
      <button type="button" class="btn btn-calm btn-sm" id="btn-hint-2">Hint 2</button>
      <button type="button" class="btn btn-secondary btn-sm hidden" id="btn-next-q">
        ${qIndex === total - 1 ? 'Lihat Hasil &amp; Jalur Adaptif' : 'Soal Berikutnya →'}
      </button>
    </div>

    <div id="feedback-host"></div>
    <div id="hint-host"></div>
  `;

  const body = document.getElementById('question-body');
  const feedbackHost = document.getElementById('feedback-host');
  const hintHost = document.getElementById('hint-host');
  const nextBtn = document.getElementById('btn-next-q');
  let selectedMcq = null;

  renderHintBoxes(q, hintHost);

  if (q.question_type === 'topology_dnd') {
    currentTopoSim = createTopologySimulator({
      container: body,
      spec: q.topology_spec,
    });
  } else {
    body.innerHTML = `
      <div class="choice-list" role="radiogroup" aria-label="Pilihan jawaban soal">
        ${q.options.map((opt) => `
          <button type="button" class="choice-card" data-mcq="${escapeHtml(opt.id)}">
            <span class="choice-key">${escapeHtml(opt.id.toUpperCase())}</span>
            <span>${escapeHtml(opt.text)}</span>
          </button>
        `).join('')}
      </div>
    `;
    body.querySelectorAll('[data-mcq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedMcq = btn.dataset.mcq;
        body.querySelectorAll('[data-mcq]').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });
  }

  document.getElementById('btn-hint-1').addEventListener('click', () => {
    recordHint(q.id, 1, false);
    renderHintBoxes(q, hintHost);
  });
  document.getElementById('btn-hint-2').addEventListener('click', () => {
    if (!hasHint(q.id, 1)) recordHint(q.id, 1, false);
    recordHint(q.id, 2, false);
    renderHintBoxes(q, hintHost);
  });

  document.getElementById('btn-check-answer').addEventListener('click', async () => {
    if (q.question_type === 'topology_dnd') {
      const checkBtn = document.getElementById('btn-check-answer');
      checkBtn.disabled = true;
      const res = await currentTopoSim.runPingTest();
      if (res.isValid) {
        answeredResults[qIndex] = { questionId: q.id, isCorrect: true, score: 100 };
        feedbackHost.innerHTML = `
          <div class="callout callout-success" role="status" aria-live="polite">
            <strong>Koneksi Topologi Benar! Paket Berhasil Sampai ke Internet 🎉</strong>
            <p class="text-sm mt-1" style="margin-bottom:0;">${escapeHtml(q.explanation_text)}</p>
          </div>`;
        nextBtn.classList.remove('hidden');
      } else {
        checkBtn.disabled = false;
        const hintMsg = res.feedbackMessages[0] || `Masih ada ${res.missingKeys.length} koneksi wajib yang belum tepat.`;
        await handleWrongAttempt(q, feedbackHost, hintHost, hintMsg);
        document.getElementById('wrong-counter').textContent = String(consecutiveWrongMap[q.id] || 0);
        if ((consecutiveWrongMap[q.id] || 0) >= 3) {
          answeredResults[qIndex] = { questionId: q.id, isCorrect: false, score: res.score };
          nextBtn.classList.remove('hidden');
        }
      }
      return;
    }

    if (!selectedMcq) {
      showToast('Pilih salah satu jawaban terlebih dahulu.');
      return;
    }
    if (selectedMcq === q.correct_answer) {
      answeredResults[qIndex] = { questionId: q.id, isCorrect: true, score: 100 };
      body.querySelectorAll('[data-mcq]').forEach((b) => {
        if (b.dataset.mcq === q.correct_answer) b.classList.add('correct');
      });
      feedbackHost.innerHTML = `
        <div class="callout callout-success" role="status" aria-live="polite">
          <strong>Jawaban Tepat!</strong>
          <p class="text-sm mt-1" style="margin-bottom:0;">${escapeHtml(q.explanation_text)}</p>
        </div>`;
      nextBtn.classList.remove('hidden');
      document.getElementById('btn-check-answer').disabled = true;
    } else {
      body.querySelectorAll('[data-mcq]').forEach((b) => {
        b.classList.remove('incorrect');
        if (b.dataset.mcq === selectedMcq) b.classList.add('incorrect');
      });
      await handleWrongAttempt(q, feedbackHost, hintHost, 'Perhatikan kembali peran perangkat atau standar jaringan pada materi.');
      document.getElementById('wrong-counter').textContent = String(consecutiveWrongMap[q.id] || 0);
      if ((consecutiveWrongMap[q.id] || 0) >= 3) {
        answeredResults[qIndex] = { questionId: q.id, isCorrect: false, score: 30 };
        nextBtn.classList.remove('hidden');
      }
    }
  });

  nextBtn.addEventListener('click', () => {
    qIndex += 1;
    renderCurrentQuestion();
  });
}

function renderSummary() {
  const total = sessionQuestions.length;
  const rawScore = total > 0
    ? Math.round(answeredResults.reduce((acc, r) => acc + (r?.score || 0), 0) / total)
    : 0;

  const { evaluation } = store.recordPracticeAttempt({
    topicId: currentTopic.id,
    topicSlug: currentTopic.slug,
    scoreRaw,
    hintEvents,
    answers: answeredResults,
    failedAfterHint2: sessionFailedAfterHint2,
  });
  updateSidebar();

  const meta = getPathwayMeta(evaluation.pathway);
  const stage = document.getElementById('sim-stage');
  stage.innerHTML = `
    <span class="badge ${meta.badgeClass}" style="align-self:flex-start;">Rekomendasi: ${meta.label}</span>
    <h2 style="margin:0;font-size:1.35rem;">Hasil Sesi Latihan — ${escapeHtml(currentTopic.short_title)}</h2>
    <p class="text-muted" style="margin:0;">${escapeHtml(meta.summary)}</p>

    <div class="grid grid-2">
      <div class="stat-card" style="background:var(--bg-subtle);">
        <div class="stat-label">Skor Komposit Berbobot</div>
        <div class="stat-value">${evaluation.composite}</div>
        <div class="text-xs text-muted mt-1">Rumus: 0,60×L + 0,25×H + 0,15×M</div>
      </div>
      <div class="stat-card" style="background:var(--bg-subtle);">
        <div class="stat-label">Skor Sesi Ini / Hint Unik</div>
        <div class="stat-value">${rawScore} <span class="text-sm text-muted">(${evaluation.hints} hint)</span></div>
        <div class="text-xs text-muted mt-1">Indeks kemandirian H = ${evaluation.H}</div>
      </div>
    </div>

    <div class="stack" style="gap:10px;">
      <div>
        <div class="row-between text-sm mb-1"><span>Rata-rata Nilai Latihan (L · bobot 60%)</span><strong>${evaluation.L}</strong></div>
        <div class="progress-track"><div class="progress-fill" style="width:${evaluation.L}%;"></div></div>
      </div>
      <div>
        <div class="row-between text-sm mb-1"><span>Kemandirian Tanpa Hint (H · bobot 25%)</span><strong>${evaluation.H}</strong></div>
        <div class="progress-track"><div class="progress-fill calm" style="width:${evaluation.H}%;"></div></div>
      </div>
      <div>
        <div class="row-between text-sm mb-1"><span>Penyelesaian Materi Wajib (M · bobot 15%)</span><strong>${evaluation.M}%</strong></div>
        <div class="progress-track"><div class="progress-fill success" style="width:${evaluation.M}%;"></div></div>
      </div>
    </div>

    ${evaluation.pathway === 'lanjutan' ? `
      <div class="callout callout-success">
        <strong>Tawaran Mitra Diskusi Sebaya!</strong>
        <p class="text-sm mt-1" style="margin-bottom:8px;">Kamu berhasil mencapai Jalur Lanjutan. Maukah kamu secara sukarela membantu teman sekelas di forum diskusi?</p>
        <a href="./progres.html" class="btn btn-success btn-sm">Atur Opt-in Mitra Sebaya</a>
      </div>` : ''}

    <div class="row mt-1">
      <button type="button" class="btn btn-primary" id="btn-retry-session">Mulai Sesi ${meta.label}</button>
      <button type="button" class="btn btn-secondary" id="btn-try-all-q">Coba Semua Soal Topik</button>
      <a href="./evaluasi.html" class="btn btn-secondary">Evaluasi Hibrida</a>
      <a href="./progres.html" class="btn btn-secondary">Progres Privat</a>
    </div>
  `;

  document.getElementById('btn-retry-session').addEventListener('click', () => startTopicSession(currentTopic.slug, 'adaptive'));
  document.getElementById('btn-try-all-q').addEventListener('click', () => startTopicSession(currentTopic.slug, 'all'));
}

async function init() {
  topics = await store.loadTopics();
  allQuestions = await store.loadQuestions();
  const sel = document.getElementById('sim-topic-select');
  topics.forEach((t) => sel.add(new Option(t.title, t.slug)));

  const params = new URLSearchParams(window.location.search);
  const startSlug = params.get('topic') || store.getLastTopicSlug();
  startTopicSession(startSlug);

  sel.addEventListener('change', () => startTopicSession(sel.value));
  document.getElementById('btn-mode-adaptive')?.addEventListener('click', () => startTopicSession(currentTopic.slug, 'adaptive'));
  document.getElementById('btn-mode-all')?.addEventListener('click', () => startTopicSession(currentTopic.slug, 'all'));
  document.getElementById('sim-help-btn').addEventListener('click', () => openHelpModal(currentTopic.slug));
}

init();
