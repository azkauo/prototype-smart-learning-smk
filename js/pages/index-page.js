import { store } from '../store.js';
import { getPathwayMeta } from '../adaptive-engine.js';
import { mountAppShell, escapeHtml, showToast, getFriendlyGreeting } from '../app-common.js';

mountAppShell({ activePage: 'beranda' });

const FORMAT_LABELS = {
  text: 'Teks Terstruktur',
  illustration: 'Ilustrasi / Diagram',
  video: 'Video + Transkrip',
};

async function renderHome() {
  const topics = await store.loadTopics();
  const hasDiag = store.hasCompletedAnyDiagnostic();
  const lastSlug = store.getLastTopicSlug();
  const lastTopic = topics.find((t) => t.slug === lastSlug) || topics[0];
  const lastState = store.getTopicState(lastTopic.slug);

  const user = store.getCurrentUser();
  const greetEl = document.getElementById('hero-greeting');
  if (greetEl) {
    greetEl.textContent = `${getFriendlyGreeting()}, ${user.display_name}!`;
  }

  const actionsEl = document.getElementById('hero-actions');
  const noteEl = document.getElementById('hero-status-note');

  if (hasDiag) {
    const meta = getPathwayMeta(lastState.current_pathway);
    actionsEl.innerHTML = `
      <a href="./materi.html?topic=${encodeURIComponent(lastTopic.slug)}" class="btn btn-primary">Lanjutkan Topik Terakhir</a>
      <a href="./simulasi.html?topic=${encodeURIComponent(lastTopic.slug)}" class="btn btn-secondary">Latihan &amp; Simulasi</a>
      <button type="button" id="btn-retake-diag" class="btn btn-secondary btn-sm">Ulangi Diagnostik</button>
    `;
    noteEl.innerHTML = `Terakhir dibuka: <strong>${escapeHtml(lastTopic.short_title)}</strong> · Jalur: <span class="badge ${meta.badgeClass}">${meta.short}</span> · Format awal: <strong>${FORMAT_LABELS[lastState.preferred_format] || 'Teks'}</strong>`;
    document.getElementById('btn-retake-diag').addEventListener('click', openDiagnosticModal);
  } else {
    document.getElementById('btn-start-diagnostic')?.addEventListener('click', openDiagnosticModal);
    noteEl.textContent = 'Belum pernah mengikuti kuis diagnostik? Hanya butuh ±1 menit untuk menyesuaikan format materi awalmu.';
  }

  const grid = document.getElementById('topics-grid');
  grid.innerHTML = topics
    .map((topic) => {
      const st = store.getTopicState(topic.slug);
      const meta = getPathwayMeta(st.current_pathway);
      return `
        <article class="card card-interactive stack" style="gap:10px;">
          <img src="${escapeHtml(topic.thumbnail)}" alt="Pratinjau ${escapeHtml(topic.title)}" width="400" height="160" style="border-radius:10px;border:1px solid var(--border-soft);background:var(--bg-subtle);">
          <div class="row-between">
            <span class="badge ${meta.badgeClass}">${meta.label}</span>
            <span class="text-xs text-muted">${topic.estimated_minutes} menit</span>
          </div>
          <h3 style="margin:0;font-size:1.05rem;">${escapeHtml(topic.title)}</h3>
          <p class="text-sm text-muted" style="margin:0;">${escapeHtml(topic.description)}</p>
          <div>
            <div class="row-between text-xs mb-1">
              <span>Progres materi</span>
              <span class="font-bold">${Math.round(st.material_completion_pct)}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill ${st.material_completion_pct >= 100 ? 'success' : ''}" style="width:${Math.round(st.material_completion_pct)}%;"></div></div>
          </div>
          <div class="row mt-1">
            <a href="./materi.html?topic=${encodeURIComponent(topic.slug)}" class="btn btn-primary btn-sm" style="flex:1;">Buka Materi</a>
            <a href="./simulasi.html?topic=${encodeURIComponent(topic.slug)}" class="btn btn-secondary btn-sm">Latihan</a>
          </div>
        </article>
      `;
    })
    .join('');
}

let diagQuestions = [];
let diagIdx = 0;
let diagAnswers = {};

async function openDiagnosticModal() {
  const allQ = await store.loadQuestions();
  diagQuestions = allQ.diagnostic || [];
  diagIdx = 0;
  diagAnswers = {};
  document.getElementById('diagnostic-modal').hidden = false;
  renderDiagStep();
}

function renderDiagStep() {
  const q = diagQuestions[diagIdx];
  if (!q) return;
  const total = diagQuestions.length;
  document.getElementById('diag-step-label').textContent = `${diagIdx + 1} / ${total}`;
  document.getElementById('diag-progress-bar').style.width = `${Math.round(((diagIdx + 1) / total) * 100)}%`;

  const body = document.getElementById('diag-body');
  const current = diagAnswers[q.id];
  body.innerHTML = `
    <p class="font-bold mb-2">${escapeHtml(q.prompt_text)}</p>
    <div class="choice-list" role="radiogroup" aria-label="Pilihan jawaban">
      ${q.options.map((opt, i) => `
        <button type="button" class="choice-card ${current === opt.id ? 'selected' : ''}" data-opt="${escapeHtml(opt.id)}">
          <span class="choice-key">${q.is_preference_question ? i + 1 : opt.id.toUpperCase()}</span>
          <span>${escapeHtml(opt.text)}</span>
        </button>
      `).join('')}
    </div>
  `;

  body.querySelectorAll('[data-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      diagAnswers[q.id] = btn.dataset.opt;
      renderDiagStep();
    });
  });

  document.getElementById('diag-prev-btn').classList.toggle('hidden', diagIdx === 0);
  const nextBtn = document.getElementById('diag-next-btn');
  nextBtn.textContent = diagIdx === total - 1 ? 'Simpan & Mulai Belajar' : 'Lanjut';
  nextBtn.disabled = !diagAnswers[q.id];
}

document.getElementById('diag-close-btn').addEventListener('click', () => {
  document.getElementById('diagnostic-modal').hidden = true;
});

document.getElementById('diag-prev-btn').addEventListener('click', () => {
  if (diagIdx > 0) {
    diagIdx -= 1;
    renderDiagStep();
  }
});

document.getElementById('diag-next-btn').addEventListener('click', () => {
  const q = diagQuestions[diagIdx];
  if (!diagAnswers[q.id]) return;

  if (diagIdx < diagQuestions.length - 1) {
    diagIdx += 1;
    renderDiagStep();
    return;
  }

  // Hitung skor diagnostik & preferensi format
  const scoredQs = diagQuestions.filter((item) => !item.is_preference_question);
  const correctCount = scoredQs.filter((item) => diagAnswers[item.id] === item.correct_answer).length;
  const diagScore = scoredQs.length > 0 ? Math.round((correctCount / scoredQs.length) * 100) : 0;

  const prefQ = diagQuestions.find((item) => item.is_preference_question);
  const chosenFormat = prefQ && diagAnswers[prefQ.id] ? diagAnswers[prefQ.id] : 'text';

  store.completeDiagnostic(chosenFormat, diagScore);
  store.setLastTopicSlug('topologi-jaringan');
  document.getElementById('diagnostic-modal').hidden = true;
  showToast(`Diagnostik tersimpan! Membuka materi dengan format ${FORMAT_LABELS[chosenFormat] || 'Teks'}.`);
  renderHome();
});

renderHome();
