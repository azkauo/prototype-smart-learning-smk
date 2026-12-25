import { store } from '../store.js';
import { mountAppShell, escapeHtml, formatTimeAgo, showToast, getAvatarHtml } from '../app-common.js';

mountAppShell({ activePage: 'diskusi', onRoleChange: () => renderAll() });

let topics = [];
let reportTarget = null;

function getEthicsCheckbox() {
  return document.getElementById('ethics-checkbox');
}

function syncEthicsBadge() {
  const checked = getEthicsCheckbox().checked;
  const badge = document.getElementById('ethics-status-badge');
  badge.className = `badge ${checked ? 'badge-success' : 'badge-neutral'}`;
  badge.textContent = checked ? '✓ Etika Dikonfirmasi' : 'Belum Dikonfirmasi';
}

function renderMentors(topicSlug) {
  const list = store.getPeerMentors(topicSlug === 'all' ? null : topicSlug);
  const host = document.getElementById('peer-mentors-list');
  if (list.length === 0) {
    host.innerHTML = `<p class="text-sm text-muted">Belum ada mitra sebaya opt-in pada topik ini.</p>`;
    return;
  }
  host.innerHTML = list
    .map((m) => `
      <div style="padding:10px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border-soft);">
        <div class="row-between">
          <strong class="text-sm">${escapeHtml(m.display_name)}</strong>
          <span class="badge badge-success">Mitra Sebaya</span>
        </div>
        <div class="text-xs text-muted mt-1">${escapeHtml(m.class_name)} · ${escapeHtml(m.mentor_note)}</div>
      </div>
    `)
    .join('');
}

function renderThreads() {
  const topicSlug = document.getElementById('filter-topic').value;
  const query = document.getElementById('search-forum').value;
  renderMentors(topicSlug);

  const threads = store.getForumThreads({ topicSlug, query, includeHidden: store.getActiveRole() === 'guru' });
  const host = document.getElementById('threads-list');

  if (threads.length === 0) {
    host.innerHTML = `<div class="card text-muted text-sm">Belum ada diskusi yang cocok dengan filter ini. Jadilah yang pertama bertanya!</div>`;
    return;
  }

  host.innerHTML = threads
    .map((t) => {
      const topicTitle = topics.find((x) => x.slug === t.topic_slug)?.short_title || t.topic_slug;
      return `
        <article class="card stack" style="gap:10px;">
          <div class="row-between">
            <div class="row">
              <span class="badge badge-primary">${escapeHtml(topicTitle)}</span>
              ${t.is_anonymous ? `<span class="badge badge-calm">Anonim</span>` : ''}
              ${t.is_guru ? `<span class="badge badge-warn">Guru</span>` : ''}
              ${t.status === 'hidden' ? `<span class="badge badge-danger">Disembunyikan</span>` : ''}
            </div>
            <div class="row">
              <span class="text-xs text-muted">${formatTimeAgo(t.created_at)}</span>
              <button type="button" class="btn btn-secondary btn-sm" data-report-type="thread" data-report-id="${t.id}" aria-label="Lapor pertanyaan ini">⚑ Lapor</button>
            </div>
          </div>

          <div>
            <h3 style="margin:0 0 4px;font-size:1.08rem;">${escapeHtml(t.title)}</h3>
            <p class="text-sm" style="margin:0;">${escapeHtml(t.body)}</p>
            <div class="row mt-2" style="gap:8px;">
              ${getAvatarHtml(t.author_label, { isAnonymous: t.is_anonymous, isGuru: t.is_guru })}
              <div class="text-xs text-muted">Ditanyakan oleh<br><strong style="color:var(--text-primary);">${escapeHtml(t.author_label)}</strong></div>
            </div>
          </div>

          <hr class="divider" style="margin:4px 0;">

          <div class="stack" style="gap:8px;">
            <strong class="text-xs text-muted">${t.replies.length} Balasan</strong>
            ${t.replies.map((r) => `
              <div style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border-soft);">
                <div class="row-between">
                  <div class="row">
                    <strong class="text-sm">${escapeHtml(r.author_label)}</strong>
                    ${r.is_anonymous ? `<span class="badge badge-calm">Anonim</span>` : ''}
                    ${r.is_guru ? `<span class="badge badge-warn">Guru</span>` : ''}
                    ${r.is_peer_helper_badge ? `<span class="badge badge-success">Mitra Sebaya</span>` : ''}
                  </div>
                  <div class="row">
                    <span class="text-xs text-muted">${formatTimeAgo(r.created_at)}</span>
                    <button type="button" class="btn btn-secondary btn-sm" style="min-height:32px;padding:2px 8px;font-size:0.75rem;" data-report-type="reply" data-report-id="${r.id}">⚑ Lapor</button>
                  </div>
                </div>
                <p class="text-sm mt-1" style="margin-bottom:0;">${escapeHtml(r.body)}</p>
              </div>
            `).join('')}
          </div>

          <form class="stack" style="gap:8px;margin-top:4px;" data-reply-form="${t.id}">
            <label for="reply-input-${t.id}" class="sr-only">Tulis balasan</label>
            <textarea id="reply-input-${t.id}" class="textarea" rows="2" style="min-height:68px;" placeholder="Tulis bantuan atau tanggapan yang ramah…" required></textarea>
            <div class="row-between">
              <label class="checkbox-row" style="min-height:34px;font-size:0.84rem;">
                <input type="checkbox" class="reply-anon-chk">
                <span>Balas sebagai Anonim</span>
              </label>
              <button type="submit" class="btn btn-primary btn-sm">Kirim Balasan</button>
            </div>
          </form>
        </article>
      `;
    })
    .join('');

  host.querySelectorAll('[data-report-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      reportTarget = { type: btn.dataset.reportType, id: Number(btn.dataset.reportId) };
      document.getElementById('report-modal').hidden = false;
    });
  });

  host.querySelectorAll('[data-reply-form]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!getEthicsCheckbox().checked) {
        showToast('Silakan centang Panduan Etika Diskusi terlebih dahulu.');
        getEthicsCheckbox().focus();
        return;
      }
      const tid = Number(form.dataset.replyForm);
      const body = form.querySelector('textarea').value.trim();
      const isAnon = form.querySelector('.reply-anon-chk').checked;
      if (body.length < 4) return;
      store.confirmEthics();
      store.createForumReply({ threadId: tid, body, isAnonymous: isAnon, ethicsConfirmed: true });
      showToast(isAnon ? 'Balasan anonim berhasil dikirim.' : 'Balasan berhasil dikirim.');
      renderThreads();
    });
  });
}

function renderAll() {
  renderThreads();
}

async function init() {
  topics = await store.loadTopics();
  const threadTopicSel = document.getElementById('thread-topic');
  const filterSel = document.getElementById('filter-topic');
  topics.forEach((t) => {
    threadTopicSel.add(new Option(t.title, t.slug));
    filterSel.add(new Option(t.title, t.slug));
  });

  const params = new URLSearchParams(window.location.search);
  const urlTopic = params.get('topic');
  if (urlTopic && topics.some((t) => t.slug === urlTopic)) {
    filterSel.value = urlTopic;
    threadTopicSel.value = urlTopic;
  }
  if (params.get('anon') === '1') {
    document.getElementById('new-thread-form').classList.remove('hidden');
    document.getElementById('thread-anon').checked = true;
  }

  getEthicsCheckbox().checked = store.hasConfirmedEthics();
  syncEthicsBadge();
  getEthicsCheckbox().addEventListener('change', () => {
    if (getEthicsCheckbox().checked) store.confirmEthics();
    syncEthicsBadge();
  });

  const form = document.getElementById('new-thread-form');
  document.getElementById('btn-toggle-new-thread').addEventListener('click', () => {
    form.classList.toggle('hidden');
  });
  document.getElementById('btn-cancel-thread').addEventListener('click', () => {
    form.classList.add('hidden');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!getEthicsCheckbox().checked) {
      showToast('Wajib mencentang Panduan Etika Diskusi sebelum mengirim.');
      getEthicsCheckbox().focus();
      return;
    }
    const slug = threadTopicSel.value;
    const topicObj = topics.find((t) => t.slug === slug);
    const title = document.getElementById('thread-title').value.trim();
    const body = document.getElementById('thread-body').value.trim();
    const isAnon = document.getElementById('thread-anon').checked;
    if (!title || !body) return;

    store.createForumThread({
      topicId: topicObj?.id || 1,
      topicSlug: slug,
      title,
      body,
      isAnonymous: isAnon,
      ethicsConfirmed: true,
    });
    form.reset();
    form.classList.add('hidden');
    showToast(isAnon ? 'Pertanyaan terkirim secara anonim (identitas disembunyikan dari siswa lain).' : 'Pertanyaan berhasil dikirim ke forum.');
    renderThreads();
  });

  filterSel.addEventListener('change', renderThreads);
  document.getElementById('search-forum').addEventListener('input', renderThreads);

  // Modal laporan
  document.getElementById('report-cancel').addEventListener('click', () => {
    document.getElementById('report-modal').hidden = true;
    reportTarget = null;
  });
  document.getElementById('report-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    const reason = document.getElementById('report-reason').value;
    const note = document.getElementById('report-note').value.trim();
    store.reportForumItem({
      targetType: reportTarget.type,
      targetId: reportTarget.id,
      reason: note ? `${reason} — ${note}` : reason,
    });
    document.getElementById('report-note').value = '';
    document.getElementById('report-modal').hidden = true;
    reportTarget = null;
    showToast('Laporan terkirim ke antrean moderasi Dasbor Guru.');
  });

  renderAll();
}

init();
