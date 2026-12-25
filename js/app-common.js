/**
 * Smart Learning SMK — Shared App Shell & UI Helpers
 */
import { store } from './store.js';
import { initAccessibility, bindAccessibilityControls } from './ui-accessibility.js';
import { initBreakTimer } from './break-timer.js';

export function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function formatTimeAgo(iso) {
  if (!iso) return '-';
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'baru saja';
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function showToast(message, durationMs = 3400) {
  let region = document.getElementById('toast-region');
  if (!region) {
    region = document.createElement('div');
    region.id = 'toast-region';
    region.className = 'toast-region';
    region.setAttribute('aria-live', 'polite');
    document.body.appendChild(region);
  }
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 240);
  }, durationMs);
}

export function getAvatarHtml(label = '?', { isAnonymous = false, isGuru = false } = {}) {
  if (isAnonymous) {
    return `<span class="avatar" style="background:linear-gradient(135deg,#0d9488,#0f766e);" aria-hidden="true">?</span>`;
  }
  if (isGuru) {
    return `<span class="avatar" style="background:linear-gradient(135deg,#d97706,#b45309);" aria-hidden="true">G</span>`;
  }
  const palette = ['#2563eb', '#059669', '#7c3aed', '#0284c7', '#0d9488'];
  const code = [...String(label)].reduce((s, c) => s + c.charCodeAt(0), 0);
  const bg = palette[code % palette.length];
  const initials = String(label)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || 'S';
  return `<span class="avatar" style="background:${bg};" aria-hidden="true">${escapeHtml(initials)}</span>`;
}

export function animateCountUp(el, target, { durationMs = 650, decimals = 0, suffix = '' } = {}) {
  if (!el) return;
  const end = Number(target) || 0;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = `${end.toFixed(decimals)}${suffix}`;
    return;
  }
  const start = performance.now();
  function tick(now) {
    const p = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = `${(end * eased).toFixed(decimals)}${suffix}`;
    if (p < 1) requestAnimationFrame(tick);
    else el.textContent = `${Number.isInteger(end) && decimals === 0 ? end : end.toFixed(decimals)}${suffix}`;
  }
  requestAnimationFrame(tick);
}

export function getFriendlyGreeting() {
  const hr = new Date().getHours();
  if (hr < 11) return 'Selamat pagi';
  if (hr < 15) return 'Selamat siang';
  if (hr < 18) return 'Selamat sore';
  return 'Selamat malam';
}

const ICONS = {
  home: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z"/></svg>`,
  book: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/></svg>`,
  sim: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.7 10.7 15.3 7.3M8.7 13.3l6.6 3.4"/></svg>`,
  chat: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  chart: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/></svg>`,
  shield: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 2 4 5v6c0 5.5 3.4 10.4 8 12 4.6-1.6 8-6.5 8-12V5l-8-3Z"/></svg>`,
  brand: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="6" cy="15" r="2.5"/><circle cx="12" cy="7" r="2.5"/><circle cx="18" cy="15" r="2.5"/><path d="M7.6 13.1 10.4 9M16.4 13.1 13.6 9"/></svg>`,
};

export function mountHelpModal({ topicSlug = 'topologi-jaringan' } = {}) {
  let backdrop = document.getElementById('proactive-help-modal');
  if (backdrop) return backdrop;

  const mentors = store.getPeerMentors(topicSlug);
  backdrop = document.createElement('div');
  backdrop.id = 'proactive-help-modal';
  backdrop.className = 'modal-backdrop';
  backdrop.hidden = true;
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'help-modal-title');
  backdrop.innerHTML = `
    <div class="modal-panel">
      <span class="badge badge-calm">Bantuan Sosial Proaktif</span>
      <h2 id="help-modal-title" class="card-title mt-1">Ada bagian yang terasa membingungkan?</h2>
      <p class="text-muted text-sm mt-1">Kamu tidak harus memahaminya sendirian. Pilih cara bantuan yang paling nyaman:</p>

      <div class="stack mt-2">
        <a href="./diskusi.html?topic=${encodeURIComponent(topicSlug)}&anon=1" class="card card-compact" style="color:inherit;text-decoration:none;">
          <strong>1. Tanya Secara Anonim di Forum Diskusi</strong>
          <p class="text-sm text-muted mt-1" style="margin-bottom:0;">Identitasmu disembunyikan dari sesama siswa sehingga bebas bertanya tanpa rasa malu.</p>
        </a>
        <div class="card card-compact">
          <strong>2. Mitra Diskusi Sebaya (Jalur Lanjutan — Opt-in)</strong>
          ${mentors.length === 0
            ? `<p class="text-sm text-muted mt-1" style="margin-bottom:0;">Belum ada mitra sebaya opt-in di topik ini. Gunakan forum anonim di atas.</p>`
            : `<ul class="stack mt-1" style="list-style:none;padding:0;margin-bottom:0;">
                ${mentors.map((m) => `
                  <li class="text-sm" style="padding:8px;background:var(--bg-subtle);border-radius:8px;">
                    <strong>${escapeHtml(m.display_name)}</strong> <span class="badge badge-success">Mitra Sebaya</span>
                    <div class="text-muted text-xs mt-1">${escapeHtml(m.mentor_note)}</div>
                  </li>`).join('')}
              </ul>`}
        </div>
      </div>

      <div class="row mt-3" style="justify-content:flex-end;">
        <button type="button" class="btn btn-secondary btn-sm" id="help-modal-close">Kembali Belajar</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);
  backdrop.querySelector('#help-modal-close').addEventListener('click', () => {
    backdrop.hidden = true;
  });
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.hidden = true;
  });
  return backdrop;
}

export function openHelpModal(topicSlug = 'topologi-jaringan') {
  const existing = document.getElementById('proactive-help-modal');
  if (existing) existing.remove();
  const modal = mountHelpModal({ topicSlug });
  modal.hidden = false;
}

/**
 * Merender header, navigasi desktop, kontrol A-/A+ & 3 mode tema,
 * bottom navigation mobile 5 menu, serta mengaktifkan break timer.
 */
export function mountAppShell({ activePage = 'beranda', onRoleChange = null } = {}) {
  initAccessibility();

  // Pastikan skip link & reading progress bar halus
  if (!document.querySelector('.skip-link')) {
    const skip = document.createElement('a');
    skip.href = '#main-content';
    skip.className = 'skip-link';
    skip.textContent = 'Lewati ke konten utama';
    document.body.prepend(skip);
  }
  if (!document.querySelector('.reading-progress')) {
    const bar = document.createElement('div');
    bar.className = 'reading-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.prepend(bar);
    window.addEventListener('scroll', () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const pct = h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0;
      bar.style.width = `${pct}%`;
    }, { passive: true });
  }

  const role = store.getActiveRole();
  const navItems = [
    { id: 'beranda', label: 'Beranda', href: './index.html', icon: ICONS.home },
    { id: 'materi', label: 'Materi', href: './materi.html', icon: ICONS.book },
    { id: 'latihan', label: 'Latihan', href: './simulasi.html', icon: ICONS.sim },
    { id: 'evaluasi', label: 'Evaluasi', href: './evaluasi.html', icon: ICONS.book },
    { id: 'diskusi', label: 'Diskusi', href: './diskusi.html', icon: ICONS.chat },
    { id: 'progres', label: 'Progres', href: './progres.html', icon: ICONS.chart },
    { id: 'guru', label: 'Guru', href: './guru.html', icon: ICONS.shield },
  ];

  const headerHost = document.getElementById('app-header');
  if (headerHost) {
    headerHost.className = 'site-header';
    headerHost.innerHTML = `
      <div class="container header-inner">
        <a href="./index.html" class="brand" aria-label="Beranda Smart Learning SMK">
          <span class="brand-mark">${ICONS.brand}</span>
          <span>
            Smart Learning SMK
            <span class="brand-sub">Dasar Jaringan Kelas X</span>
          </span>
        </a>

        <nav class="desktop-nav" aria-label="Navigasi utama">
          ${navItems.map((it) => `
            <a href="${it.href}" class="nav-link ${activePage === it.id ? 'active' : ''}" ${activePage === it.id ? 'aria-current="page"' : ''}>
              ${it.icon}<span>${it.label}</span>
            </a>
          `).join('')}
        </nav>

        <div class="header-tools" aria-label="Pengaturan aksesibilitas dan tampilan">
          <button type="button" id="break-timer-pill" class="timer-pill timer-pill-btn" title="Pengingat jeda 20-30 menit (klik untuk istirahat mata)">Fokus 00:00</button>
          <div class="tool-group" role="group" aria-label="Ukuran huruf">
            <button type="button" class="icon-btn" data-font-action="dec" title="Perkecil huruf" aria-label="Perkecil ukuran huruf">A-</button>
            <button type="button" class="icon-btn" data-font-action="inc" title="Perbesar huruf" aria-label="Perbesar ukuran huruf">A+</button>
          </div>
          <div class="tool-group" role="group" aria-label="Mode tema kontras">
            <button type="button" class="icon-btn" data-theme-btn="light" title="Mode Terang" aria-label="Mode Terang">☀</button>
            <button type="button" class="icon-btn" data-theme-btn="dark" title="Mode Gelap Lembut" aria-label="Mode Gelap Lembut">☾</button>
            <button type="button" class="icon-btn" data-theme-btn="high_contrast" title="Kontras Tinggi" aria-label="Mode Kontras Tinggi">◐</button>
          </div>
          <button type="button" id="role-toggle-btn" class="role-chip ${role === 'guru' ? 'is-guru' : ''}" title="Simulasi beralih peran demo (Tahap 1)">
            <span class="role-dot" aria-hidden="true"></span>
            <span>${role === 'guru' ? 'Guru' : 'Siswa'}</span>
          </button>
          <button type="button" id="mobile-menu-toggle" class="btn btn-secondary btn-sm mobile-menu-btn" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="Buka menu navigasi">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
            <span>Menu</span>
          </button>
        </div>
      </div>
      <nav id="mobile-nav-drawer" class="mobile-nav-drawer" aria-label="Menu navigasi atas" hidden>
        <div class="container mobile-nav-grid">
          ${navItems.map((it) => `
            <a href="${it.href}" class="nav-link ${activePage === it.id ? 'active' : ''}" ${activePage === it.id ? 'aria-current="page"' : ''}>
              ${it.icon}<span>${it.label}</span>
            </a>
          `).join('')}
        </div>
      </nav>
    `;
    bindAccessibilityControls(headerHost);

    const menuBtn = headerHost.querySelector('#mobile-menu-toggle');
    const drawer = headerHost.querySelector('#mobile-nav-drawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', () => {
        const isOpen = !drawer.hidden;
        drawer.hidden = isOpen;
        menuBtn.setAttribute('aria-expanded', String(!isOpen));
      });
    }

    headerHost.querySelector('#role-toggle-btn').addEventListener('click', () => {
      const next = store.getActiveRole() === 'guru' ? 'siswa' : 'guru';
      store.setActiveRole(next);
      showToast(`Beralih ke ${next === 'guru' ? 'Mode Guru (simulasi RBAC Tahap 1)' : 'Mode Siswa'}.`);
      if (typeof onRoleChange === 'function') {
        onRoleChange(next);
      } else {
        window.location.reload();
      }
    });
  }

  const footerHost = document.getElementById('app-footer');
  if (footerHost) {
    footerHost.className = 'site-footer';
    footerHost.innerHTML = `
      <div class="container footer-minimal">
        Pengembang Sistem <strong>Muhammad Azka Taslimi</strong>
      </div>
    `;
  }

  // Hapus bottom-nav bila masih ada sisa markup lama
  document.querySelector('nav.bottom-nav')?.remove();

  const timer = initBreakTimer({ pillSelector: '#break-timer-pill' });
  const timerBtn = document.getElementById('break-timer-pill');
  if (timerBtn) timerBtn.addEventListener('click', () => timer.openBreakModal(false));

  return { timer };
}
