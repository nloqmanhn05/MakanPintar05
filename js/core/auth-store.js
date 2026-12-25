/* ==========================================================================
   MakanPintar — Auth Store (client-only demo)
   Accounts, password hashing, session validation, post-login redirect.
   NOTE: Everything lives in localStorage, so this is NOT real security.
   Exposes window.MakanAuth. Load before app.js and auth.js.
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE_USERS = 'mp_users';
  const STORAGE_SESSION = 'mp_user';
  const POST_LOGIN_KEY = 'mp_post_login_view';
  const PBKDF2_ITERATIONS = 150000;
  const MIN_PASSWORD_LENGTH = 8;

  const DEMO_ACCOUNT = {
    name: 'Amir Hakim',
    email: 'amir.hakim@student.upnm.edu.my',
    role: 'Student',
    password: 'campus123'
  };

  /* ---------- Storage ---------- */

  function loadUsers() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_USERS) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveUsers(users) {
    try {
      localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
    } catch {
      // Ignore storage quota errors
    }
  }

  function saveSession(user) {
    try {
      if (user === null) localStorage.removeItem(STORAGE_SESSION);
      else localStorage.setItem(STORAGE_SESSION, JSON.stringify(user));
    } catch {
      // Ignore storage quota errors
    }
  }

  function clearSession() {
    saveSession(null);
  }

  function findUser(email) {
    const key = String(email || '').trim().toLowerCase();
    return loadUsers().find((u) => String(u.email).toLowerCase() === key) || null;
  }

  /* ---------- Hashing (PBKDF2 via Web Crypto) ---------- */

  function bytesToB64(bytes) {
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function newSalt() {
    return bytesToB64(crypto.getRandomValues(new Uint8Array(16)));
  }

  async function hashPassword(password, saltB64) {
    if (!window.crypto || !crypto.subtle) {
      throw new Error('Secure browser context required (use localhost or https).');
    }
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(String(password)),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: b64ToBytes(saltB64), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
      keyMaterial,
      256
    );
    return bytesToB64(new Uint8Array(bits));
  }

  async function createCredentials(password) {
    const salt = newSalt();
    return { salt, hash: await hashPassword(password, salt) };
  }

  function safeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  // Returns true/false. Supports legacy accounts that still hold a plain `password`.
  async function verifyPassword(user, password) {
    if (!user) return false;
    if (user.salt && user.hash) {
      return safeEqual(await hashPassword(password, user.salt), user.hash);
    }
    if (typeof user.password === 'string') {
      return safeEqual(user.password, String(password));
    }
    return false;
  }

  // Replace credentials for an account (drops any legacy plain password).
  async function setPassword(email, password) {
    const users = loadUsers();
    const key = String(email || '').trim().toLowerCase();
    const idx = users.findIndex((u) => String(u.email).toLowerCase() === key);
    if (idx === -1) return false;
    const creds = await createCredentials(password);
    const next = { ...users[idx], salt: creds.salt, hash: creds.hash };
    delete next.password;
    users[idx] = next;
    saveUsers(users);
    return true;
  }

  /* ---------- Session validation ---------- */

  // A session is valid only if its email belongs to a stored account.
  function getValidSessionUser() {
    let session = null;
    try {
      session = JSON.parse(localStorage.getItem(STORAGE_SESSION) || 'null');
    } catch {
      session = null;
    }
    if (!session || typeof session.email !== 'string' || !findUser(session.email)) {
      if (localStorage.getItem(STORAGE_SESSION) !== null) clearSession();
      return null;
    }
    return session;
  }

  function isValidSession() {
    return getValidSessionUser() !== null;
  }

  /* ---------- Demo account ---------- */

  async function ensureDemoAccount() {
    if (findUser(DEMO_ACCOUNT.email)) return;
    try {
      const creds = await createCredentials(DEMO_ACCOUNT.password);
      const users = loadUsers();
      if (users.some((u) => String(u.email).toLowerCase() === DEMO_ACCOUNT.email)) return;
      users.push({
        name: DEMO_ACCOUNT.name,
        email: DEMO_ACCOUNT.email,
        role: DEMO_ACCOUNT.role,
        salt: creds.salt,
        hash: creds.hash
      });
      saveUsers(users);
    } catch {
      // Hashing unavailable; sign-in will report the error.
    }
  }

  /* ---------- Post-login redirect ---------- */

  function setPostLoginTarget(viewName) {
    try { sessionStorage.setItem(POST_LOGIN_KEY, viewName); } catch { /* ignore */ }
  }

  function clearPostLoginTarget() {
    try { sessionStorage.removeItem(POST_LOGIN_KEY); } catch { /* ignore */ }
  }

  // Returns the saved target (and clears it), or the fallback.
  function consumePostLoginTarget(fallback) {
    let target = null;
    try {
      target = sessionStorage.getItem(POST_LOGIN_KEY);
      sessionStorage.removeItem(POST_LOGIN_KEY);
    } catch {
      target = null;
    }
    return target || fallback;
  }

  window.MakanAuth = {
    MIN_PASSWORD_LENGTH,
    DEMO_ACCOUNT,
    loadUsers,
    saveUsers,
    saveSession,
    clearSession,
    findUser,
    hashPassword,
    createCredentials,
    verifyPassword,
    setPassword,
    getValidSessionUser,
    isValidSession,
    ensureDemoAccount,
    setPostLoginTarget,
    clearPostLoginTarget,
    consumePostLoginTarget
  };

  // Seed the demo account on every page that loads this store.
  window.MakanAuthReady = ensureDemoAccount();
})();
