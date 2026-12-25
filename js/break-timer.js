/**
 * Smart Learning SMK — Break Timer (Page Visibility API + Idle Detection > 2 menit)
 * Pengingat jeda ergonomis setiap 20–30 menit (default 25 menit).
 */
import { store } from './store.js';

const IDLE_THRESHOLD_MS = 2 * 60 * 1000; // 2 menit tanpa interaksi dianggap idle
const SESSION_KEY = 'sl_smk_active_secs_v1';

export function formatMmSs(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function initBreakTimer({ pillSelector = '#break-timer-pill', onBreakModalOpen = null } = {}) {
  const settings = store.getSettings();
  const limitSeconds = Math.max(1200, Math.min(1800, Number(settings.break_interval_minutes || 25) * 60));

  let activeSeconds = 0;
  try {
    activeSeconds = Number(window.sessionStorage.getItem(SESSION_KEY) || 0);
  } catch (_) {
    activeSeconds = 0;
  }

  let lastInteraction = Date.now();
  let snoozedUntil = 0;
  let modalOpen = false;
  let breakCountdownTimer = null;

  const markActive = () => {
    lastInteraction = Date.now();
  };
  ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'].forEach((evt) => {
    window.addEventListener(evt, markActive, { passive: true });
  });

  function updatePill() {
    const pill = document.querySelector(pillSelector);
    if (!pill) return;
    const isIdle = Date.now() - lastInteraction > IDLE_THRESHOLD_MS;
    const hidden = document.visibilityState !== 'visible';
    const label = hidden || isIdle ? 'Jeda' : formatMmSs(activeSeconds);
    pill.textContent = `Fokus ${label}`;
    pill.title = isIdle
      ? 'Pengatur waktu jeda dijeda sementara karena tidak ada interaksi > 2 menit.'
      : `Waktu belajar aktif sesi ini. Pengingat jeda otomatis pada ${Math.round(limitSeconds / 60)} menit.`;
  }

  function ensureModal() {
    let backdrop = document.getElementById('break-reminder-modal');
    if (backdrop) return backdrop;

    backdrop = document.createElement('div');
    backdrop.id = 'break-reminder-modal';
    backdrop.className = 'modal-backdrop';
    backdrop.hidden = true;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'break-modal-title');
    backdrop.innerHTML = `
      <div class="modal-panel">
        <span class="badge badge-calm mb-1">Pengingat Jeda Ergonomis</span>
        <h2 id="break-modal-title" class="card-title mt-1">Waktunya Mengistirahatkan Mata Sejenak</h2>
        <p id="break-modal-msg" class="mt-1"></p>
        <div id="break-countdown-box" class="callout callout-calm mt-2 hidden" aria-live="polite" style="text-align:center;">
          <div class="breathe-orb" aria-hidden="true"></div>
          <div id="breathe-cue" class="text-sm font-bold mb-1">Tarik napas perlahan…</div>
          <div class="row-between">
            <strong>Mode Istirahat 2 Menit (20-20-20)</strong>
            <span id="break-countdown-text" class="mono font-bold">02:00</span>
          </div>
          <p class="text-sm mt-1">Tatap objek jauh ±6 meter, lemaskan bahu, dan biarkan matamu rileks.</p>
          <div class="progress-track mt-2"><div id="break-countdown-bar" class="progress-fill calm" style="width:100%"></div></div>
        </div>
        <div class="row mt-3" id="break-modal-actions">
          <button type="button" class="btn btn-calm" id="btn-break-take">Ambil Jeda 2 Menit</button>
          <button type="button" class="btn btn-secondary" id="btn-break-snooze">Tunda 5 Menit</button>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-break-dismiss">Tutup</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.querySelector('#btn-break-snooze').addEventListener('click', () => {
      stopCountdown();
      snoozedUntil = Date.now() + 5 * 60 * 1000;
      store.logBreakAction('snoozed');
      closeModal();
    });

    backdrop.querySelector('#btn-break-dismiss').addEventListener('click', () => {
      stopCountdown();
      activeSeconds = 0;
      try { window.sessionStorage.setItem(SESSION_KEY, '0'); } catch (_) {}
      store.logBreakAction('dismissed');
      closeModal();
    });

    backdrop.querySelector('#btn-break-take').addEventListener('click', () => {
      startTwoMinuteBreak();
    });

    return backdrop;
  }

  function stopCountdown() {
    if (breakCountdownTimer) {
      clearInterval(breakCountdownTimer);
      breakCountdownTimer = null;
    }
  }

  function startTwoMinuteBreak() {
    const backdrop = ensureModal();
    const box = backdrop.querySelector('#break-countdown-box');
    const txt = backdrop.querySelector('#break-countdown-text');
    const bar = backdrop.querySelector('#break-countdown-bar');
    const takeBtn = backdrop.querySelector('#btn-break-take');
    box.classList.remove('hidden');
    takeBtn.disabled = true;
    store.logBreakAction('taken_break');

    let left = 120;
    const cueEl = backdrop.querySelector('#breathe-cue');
    txt.textContent = formatMmSs(left);
    bar.style.width = '100%';
    stopCountdown();
    breakCountdownTimer = setInterval(() => {
      left -= 1;
      txt.textContent = formatMmSs(left);
      bar.style.width = `${Math.max(0, (left / 120) * 100)}%`;
      if (cueEl) {
        const phase = (120 - left) % 8;
        cueEl.textContent = phase < 4 ? 'Tarik napas perlahan…' : 'Hembuskan perlahan…';
      }
      if (left <= 0) {
        stopCountdown();
        activeSeconds = 0;
        try { window.sessionStorage.setItem(SESSION_KEY, '0'); } catch (_) {}
        txt.textContent = 'Selesai';
        takeBtn.disabled = false;
        takeBtn.textContent = 'Selesai & Lanjut Belajar';
        takeBtn.onclick = () => {
          takeBtn.textContent = 'Ambil Jeda 2 Menit';
          takeBtn.onclick = null;
          closeModal();
        };
      }
    }, 1000);
  }

  function closeModal() {
    const backdrop = document.getElementById('break-reminder-modal');
    if (backdrop) {
      backdrop.hidden = true;
      backdrop.querySelector('#break-countdown-box')?.classList.add('hidden');
      const takeBtn = backdrop.querySelector('#btn-break-take');
      if (takeBtn) {
        takeBtn.disabled = false;
        takeBtn.textContent = 'Ambil Jeda 2 Menit';
        takeBtn.onclick = null;
      }
    }
    modalOpen = false;
  }

  async function openBreakModal(startDirectly = false) {
    const backdrop = ensureModal();
    const msg = await store.pickEmpathyMessage('break_reminder');
    backdrop.querySelector('#break-modal-msg').textContent = msg;
    backdrop.hidden = false;
    modalOpen = true;
    if (startDirectly) startTwoMinuteBreak();
    if (typeof onBreakModalOpen === 'function') onBreakModalOpen();
  }

  const tickId = setInterval(() => {
    const isVisible = document.visibilityState === 'visible';
    const isIdle = Date.now() - lastInteraction > IDLE_THRESHOLD_MS;

    if (isVisible && !isIdle && !modalOpen) {
      activeSeconds += 1;
      try { window.sessionStorage.setItem(SESSION_KEY, String(activeSeconds)); } catch (_) {}
      if (activeSeconds >= limitSeconds && Date.now() >= snoozedUntil) {
        openBreakModal(false);
      }
    }
    updatePill();
  }, 1000);

  document.addEventListener('visibilitychange', updatePill);
  updatePill();

  return {
    openBreakModal,
    startTwoMinuteBreak: () => openBreakModal(true),
    getActiveSeconds: () => activeSeconds,
    destroy: () => clearInterval(tickId),
  };
}
