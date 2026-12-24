/**
 * Smart Learning SMK — UI Accessibility (UDL)
 * Mengatur skala font (A- / A+: sm=14px, md=16px, lg=19px), 3 mode tema kontras,
 * dan registrasi Service Worker ringan untuk mode luring.
 */
import { store } from './store.js';

const FONT_ORDER = ['sm', 'md', 'lg'];
const THEME_LABELS = {
  light: 'Terang',
  dark: 'Gelap Lembut',
  high_contrast: 'Kontras Tinggi',
};

export function applyPreferences({ font_scale, theme_mode }) {
  const root = document.documentElement;
  if (FONT_ORDER.includes(font_scale)) {
    root.setAttribute('data-font', font_scale);
  }
  if (THEME_LABELS[theme_mode]) {
    root.setAttribute('data-theme', theme_mode);
  }
  syncControlStates();
}

export function syncControlStates() {
  const currentFont = document.documentElement.getAttribute('data-font') || 'md';
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';

  document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    const active = btn.getAttribute('data-theme-btn') === currentTheme;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  const decBtn = document.querySelector('[data-font-action="dec"]');
  const incBtn = document.querySelector('[data-font-action="inc"]');
  if (decBtn) decBtn.disabled = currentFont === 'sm';
  if (incBtn) incBtn.disabled = currentFont === 'lg';
}

export function stepFontSize(delta) {
  const current = document.documentElement.getAttribute('data-font') || 'md';
  const idx = FONT_ORDER.indexOf(current);
  const next = FONT_ORDER[Math.max(0, Math.min(FONT_ORDER.length - 1, idx + delta))];
  applyPreferences({ font_scale: next, theme_mode: document.documentElement.getAttribute('data-theme') || 'light' });
  store.updateUserPreferences({ font_scale: next });
  return next;
}

export function setThemeMode(mode) {
  if (!THEME_LABELS[mode]) return;
  applyPreferences({ font_scale: document.documentElement.getAttribute('data-font') || 'md', theme_mode: mode });
  store.updateUserPreferences({ theme_mode: mode });
}

export function initAccessibility() {
  const prefs = store.getUserPreferences();
  applyPreferences(prefs);

  // Registrasi Service Worker (relative path agar aman di subpath GitHub Pages)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

export function bindAccessibilityControls(root = document) {
  root.querySelectorAll('[data-font-action="dec"]').forEach((btn) => {
    btn.addEventListener('click', () => stepFontSize(-1));
  });
  root.querySelectorAll('[data-font-action="inc"]').forEach((btn) => {
    btn.addEventListener('click', () => stepFontSize(1));
  });
  root.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    btn.addEventListener('click', () => setThemeMode(btn.getAttribute('data-theme-btn')));
  });
  syncControlStates();
}
