/* ==========================================================================
   MakanPintar: Console Shell for vendor.html and admin.html
   Role guard, small hash router, toast, bottom sheet, reason/confirm prompts,
   and live refresh when another tab changes shared data.
   Exposes window.MakanShell. Load after auth-store.js and store.js.
   ========================================================================== */
(function () {
  'use strict';

  const Auth = window.MakanAuth;
  if (!Auth) return;

  const NOTICE_KEY = 'mp_signin_notice';
  const LIVE_KEYS = ['mp_users', 'mp_stalls', 'mp_menu_items', 'mp_orders', 'mp_feedback', 'mp_events'];

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRM(amount) {
    return 'RM' + Number(amount || 0).toFixed(2);
  }

  function formatTime(ts) {
    const d = new Date(ts);
    const now = new Date();
    const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return time;
    return d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ', ' + time;
  }

  function timeAgo(ts) {
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + ' min ago';
    return formatTime(ts);
  }

  function getInitials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return String(name || '?').slice(0, 2).toUpperCase();
  }

  /* ---------- Sign-in notice (shown by auth.js on the sign-in page) ---------- */

  function setSigninNotice(message) {
    try { sessionStorage.setItem(NOTICE_KEY, message); } catch { /* ignore */ }
  }

  /* ---------- Role guard ---------- */

  // Returns the signed-in user, or null after starting a redirect.
  function guard(role) {
    const user = Auth.getValidSessionUser();
    if (!user) {
      window.location.replace('index.html#welcome');
      return null;
    }
    if (user.role !== role) {
      window.location.replace(Auth.homeFor(user.role));
      return null;
    }
    return user;
  }

  /* ---------- Toast ---------- */

  let toastTimer = null;
  function showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* ---------- Bottom sheet ---------- */

  let sheetOnClose = null;

  function sheetEls() {
    return {
      modal: document.getElementById('sheet-modal'),
      title: document.getElementById('sheet-title'),
      subtitle: document.getElementById('sheet-subtitle'),
      body: document.getElementById('sheet-list')
    };
  }

  function openSheet({ title, subtitle = '', html = '', onClose = null }) {
    const els = sheetEls();
    if (!els.modal) return null;
    if (sheetOnClose) {
      const prev = sheetOnClose;
      sheetOnClose = null;
      prev();
    }
    els.title.textContent = title;
    els.subtitle.textContent = subtitle;
    els.subtitle.hidden = !subtitle;
    els.body.innerHTML = html;
    sheetOnClose = onClose;
    els.modal.classList.add('open');
    return els.body;
  }

  function closeSheet() {
    const els = sheetEls();
    els.modal?.classList.remove('open');
    if (sheetOnClose) {
      const fn = sheetOnClose;
      sheetOnClose = null;
      fn();
    }
  }

  // Resolves with the typed reason, or null when the sheet is closed.
  function askReason({ title, subtitle, placeholder = 'Reason', confirmLabel = 'Confirm', quickReasons = [] }) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const chips = quickReasons
        .map((r) => `<button type="button" class="console-chip" data-quick-reason="${escapeHtml(r)}">${escapeHtml(r)}</button>`)
        .join('');
      const body = openSheet({
        title,
        subtitle,
        onClose: () => done(null),
        html: `
          <form class="console-form" id="reason-form" novalidate>
            <div class="auth-error" id="reason-error" role="alert" aria-live="polite"></div>
            ${chips ? `<div class="console-chip-row">${chips}</div>` : ''}
            <textarea class="console-textarea" id="reason-input" maxlength="160" rows="3"
              placeholder="${escapeHtml(placeholder)}"></textarea>
            <button type="submit" class="console-btn console-btn--danger">${escapeHtml(confirmLabel)}</button>
          </form>`
      });
      if (!body) return done(null);
      const form = body.querySelector('#reason-form');
      const input = body.querySelector('#reason-input');
      const err = body.querySelector('#reason-error');
      body.querySelectorAll('[data-quick-reason]').forEach((chip) => {
        chip.addEventListener('click', () => {
          input.value = chip.dataset.quickReason;
          err.classList.remove('visible');
          input.focus();
        });
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const value = input.value.trim();
        if (!value) {
          err.textContent = 'Please enter a reason.';
          err.classList.add('visible');
          input.focus();
          return;
        }
        done(value);
        sheetOnClose = null;
        closeSheet();
      });
      setTimeout(() => input.focus(), 50);
    });
  }

  // Resolves true when confirmed, false otherwise.
  function confirmSheet({ title, text, confirmLabel = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const body = openSheet({
        title,
        subtitle: text,
        onClose: () => done(false),
        html: `<button type="button" class="console-btn${danger ? ' console-btn--danger' : ''}" id="btn-confirm-yes">${escapeHtml(confirmLabel)}</button>`
      });
      if (!body) return done(false);
      body.querySelector('#btn-confirm-yes').addEventListener('click', () => {
        done(true);
        sheetOnClose = null;
        closeSheet();
      });
    });
  }

  /* ---------- Router ---------- */

  const hooks = {};
  let currentView = null;
  let defaultView = null;

  function register(name, render) {
    hooks[name] = render;
  }

  function refresh(name) {
    if (typeof hooks[name] === 'function') hooks[name]();
  }

  function refreshCurrent() {
    if (currentView) refresh(currentView);
  }

  function navigate(name) {
    const target = document.getElementById('view-' + name);
    if (!target) return;
    currentView = name;
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v === target));
    document.querySelectorAll('.nav-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.nav === name);
    });
    if (window.location.hash !== '#' + name) {
      history.replaceState(null, '', '#' + name);
    }
    refresh(name);
    const main = target.querySelector('.view-main');
    if (main) main.scrollTop = 0;
  }

  function setBadge(id, count) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = String(count);
    el.classList.toggle('visible', count > 0);
  }

  function setTabLocked(name, locked) {
    const tab = document.querySelector('.nav-tab[data-nav="' + name + '"]');
    if (!tab) return;
    if (!tab.querySelector('.nav-lock')) {
      const lock = document.createElement('span');
      lock.className = 'nav-lock material-symbols-outlined';
      lock.setAttribute('aria-hidden', 'true');
      lock.textContent = 'lock';
      tab.insertBefore(lock, tab.firstChild);
    }
    tab.classList.toggle('nav-tab--locked', locked);
  }

  // Sheet to change the signed-in user's display name. onSaved(user) runs after a save.
  function openEditName(onSaved) {
    const user = Auth.getValidSessionUser();
    if (!user) return;
    const body = openSheet({
      title: 'Edit name',
      subtitle: 'This name shows on your profile.',
      html: `
        <form class="console-form" id="edit-name-form" novalidate>
          <div class="auth-error" id="edit-name-error" role="alert" aria-live="polite"></div>
          <div class="field">
            <label for="edit-name-input">Display name</label>
            <div class="input-pill">
              <span class="material-symbols-outlined lead-icon">person</span>
              <input type="text" id="edit-name-input" maxlength="60" value="${escapeHtml(user.name)}" required>
            </div>
          </div>
          <button type="submit" class="console-btn">Save name</button>
        </form>`
    });
    if (!body) return;
    const input = body.querySelector('#edit-name-input');
    const err = body.querySelector('#edit-name-error');
    input.addEventListener('input', () => err.classList.remove('visible'));
    body.querySelector('#edit-name-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const res = Auth.updateProfile(user.email, { name: input.value });
      if (!res.ok) {
        err.textContent = res.error;
        err.classList.add('visible');
        return;
      }
      closeSheet();
      showToast('Name updated');
      if (typeof onSaved === 'function') onSaved(res.user);
    });
    setTimeout(() => input.focus(), 50);
  }

  function logout() {
    Auth.clearSession();
    window.location.href = 'index.html#welcome';
  }

  /* ---------- Start ---------- */

  const storageListeners = [];
  function onDataChange(fn) {
    storageListeners.push(fn);
  }

  // options: { role, defaultView, onReady(user) }
  function start(options) {
    const user = guard(options.role);
    if (!user) return null;
    defaultView = options.defaultView;

    document.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        e.preventDefault();
        navigate(navBtn.dataset.nav);
        return;
      }
      if (e.target.closest('[data-logout]')) {
        confirmSheet({
          title: 'Log out?',
          text: 'You will need to sign in again to use the console.',
          confirmLabel: 'Log out',
          danger: true
        }).then((yes) => { if (yes) logout(); });
      }
    });

    document.getElementById('btn-sheet-close')?.addEventListener('click', closeSheet);
    document.getElementById('sheet-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'sheet-modal') closeSheet();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeSheet();
    });

    // Another tab changed shared data: re-check the session, then re-render.
    window.addEventListener('storage', (e) => {
      if (e.key !== null && !LIVE_KEYS.includes(e.key)) return;
      const fresh = Auth.getValidSessionUser();
      if (!fresh || fresh.role !== options.role) {
        setSigninNotice('Your account has been suspended. Contact the campus admin.');
        window.location.replace('signin.html');
        return;
      }
      storageListeners.forEach((fn) => fn(e));
      refreshCurrent();
    });

    window.addEventListener('hashchange', () => {
      const name = window.location.hash.replace('#', '');
      if (name && name !== currentView && document.getElementById('view-' + name)) navigate(name);
    });

    if (typeof options.onReady === 'function') options.onReady(user);

    const hashView = window.location.hash.replace('#', '').trim();
    const first = typeof defaultView === 'function' ? defaultView() : defaultView;
    navigate(hashView && document.getElementById('view-' + hashView) ? hashView : first);
    return user;
  }

  function currentUser() {
    return Auth.getValidSessionUser();
  }

  window.MakanShell = {
    escapeHtml,
    formatRM,
    formatTime,
    timeAgo,
    getInitials,
    showToast,
    openSheet,
    closeSheet,
    askReason,
    confirmSheet,
    openEditName,
    register,
    refresh,
    refreshCurrent,
    navigate,
    setBadge,
    setTabLocked,
    onDataChange,
    logout,
    start,
    currentUser,
    get view() { return currentView; }
  };
})();
