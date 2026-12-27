/* ==========================================================================
   MakanPintar: Auth Store (client-only demo)
   Accounts, password hashing, session validation, post-login redirect.
   Accounts live in localStorage (shared); the session lives in sessionStorage (per tab).
   NOTE: This is a client-only prototype, so it is NOT real security.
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

  const DEMO_ADMIN = {
    name: 'Campus Admin',
    email: 'admin@makanpintar.my',
    role: 'Admin',
    password: 'admin1234'
  };

  const DEMO_VENDOR = {
    name: 'Siti Aminah',
    email: 'vendor@makanpintar.my',
    role: 'Vendor',
    password: 'vendor1234'
  };

  const DEMO_ACCOUNTS = [DEMO_ACCOUNT, DEMO_VENDOR, DEMO_ADMIN];

  // More people for the demo data (js/core/demo-data.js). They are created once per browser,
  // share one password and do not appear as one-tap buttons on the sign-in page.
  const DEMO_EXTRA_PASSWORD = 'demo1234';
  const KEY_DEMO_USERS = 'mp_demo_users_v1';
  const DEMO_EXTRA_ACCOUNTS = [
    { name: 'Kak Ani', email: 'ani.vendor@makanpintar.my', role: 'Vendor', daysAgo: 28 },
    { name: 'Abang Rahman', email: 'rahman.vendor@makanpintar.my', role: 'Vendor', daysAgo: 24 },
    { name: 'Pak Chong', email: 'chong.vendor@makanpintar.my', role: 'Vendor', daysAgo: 3 },
    { name: 'Mak Limah', email: 'limah.vendor@makanpintar.my', role: 'Vendor', daysAgo: 9 },
    { name: 'Nurul Izzah', email: 'nurul.izzah@student.upnm.edu.my', role: 'Student', daysAgo: 29 },
    { name: 'Daniel Tan', email: 'daniel.tan@student.upnm.edu.my', role: 'Student', daysAgo: 25 },
    { name: 'Farah Nabila', email: 'farah.nabila@student.upnm.edu.my', role: 'Student', daysAgo: 21 },
    { name: 'Haziq Iskandar', email: 'haziq.iskandar@student.upnm.edu.my', role: 'Student', daysAgo: 17 },
    { name: 'Priya Nair', email: 'priya.nair@student.upnm.edu.my', role: 'Student', daysAgo: 12 },
    { name: 'Zulkifli Hamid', email: 'zul.hamid@student.upnm.edu.my', role: 'Student', daysAgo: 15, status: 'suspended' }
  ];

  // Where each role lands after signing in.
  const ROLE_HOME = {
    Student: 'index.html',
    Vendor: 'vendor.html',
    Admin: 'admin.html'
  };

  function homeFor(role) {
    return ROLE_HOME[role] || ROLE_HOME.Student;
  }

  function statusOf(user) {
    return user && user.status === 'suspended' ? 'suspended' : 'active';
  }

  // The session used to live in localStorage (shared by every tab). It is per tab now.
  try { localStorage.removeItem(STORAGE_SESSION); } catch { /* ignore */ }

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

  // One login per browser tab, so a student tab and a vendor tab can run side by side.
  function saveSession(user) {
    try {
      if (user === null) sessionStorage.removeItem(STORAGE_SESSION);
      else sessionStorage.setItem(STORAGE_SESSION, JSON.stringify(user));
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

  // Returns false for unknown emails.
  function setUserStatus(email, status) {
    const users = loadUsers();
    const key = String(email || '').trim().toLowerCase();
    const idx = users.findIndex((u) => String(u.email).toLowerCase() === key);
    if (idx === -1) return false;
    users[idx] = { ...users[idx], status: status === 'suspended' ? 'suspended' : 'active' };
    saveUsers(users);
    return true;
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

  // Update the display name only. Credentials, role and status are never touched.
  function updateProfile(email, changes) {
    const users = loadUsers();
    const key = String(email || '').trim().toLowerCase();
    const idx = users.findIndex((u) => String(u.email).toLowerCase() === key);
    if (idx === -1) return { ok: false, error: 'Account not found.' };
    const name = String((changes && changes.name) || '').trim().replace(/\s+/g, ' ');
    if (name.length < 2) return { ok: false, error: 'Please enter your name (at least 2 characters).' };
    if (name.length > 60) return { ok: false, error: 'Name must be 60 characters or fewer.' };
    users[idx] = { ...users[idx], name };
    saveUsers(users);
    return { ok: true, user: { name, email: users[idx].email, role: users[idx].role } };
  }

  /* ---------- Session validation ---------- */

  // A session is valid only if its email belongs to an active (not suspended) account.
  // Name and role always come from the stored account, not from the session copy.
  function getValidSessionUser() {
    let session = null;
    try {
      session = JSON.parse(sessionStorage.getItem(STORAGE_SESSION) || 'null');
    } catch {
      session = null;
    }
    const account = session && typeof session.email === 'string' ? findUser(session.email) : null;
    if (!account || statusOf(account) === 'suspended') {
      if (session !== null) clearSession();
      return null;
    }
    return { name: account.name, email: account.email, role: account.role };
  }

  function isValidSession() {
    return getValidSessionUser() !== null;
  }

  /* ---------- Demo account ---------- */

  // Seeds the demo student, vendor and admin. Admins can only exist this way.
  async function ensureDemoAccount() {
    for (const demo of DEMO_ACCOUNTS) {
      if (findUser(demo.email)) continue;
      try {
        const creds = await createCredentials(demo.password);
        const users = loadUsers();
        if (users.some((u) => String(u.email).toLowerCase() === demo.email)) continue;
        users.push({
          name: demo.name,
          email: demo.email,
          role: demo.role,
          status: 'active',
          createdAt: Date.now(),
          salt: creds.salt,
          hash: creds.hash
        });
        saveUsers(users);
      } catch {
        // Hashing unavailable; sign-in will report the error.
        return;
      }
    }
  }

  // The extra demo people, created once per browser (a flag stops them coming back after a delete).
  async function ensureDemoExtras() {
    try {
      if (localStorage.getItem(KEY_DEMO_USERS) === '1') return;
      const creds = await createCredentials(DEMO_EXTRA_PASSWORD);
      const users = loadUsers();
      const have = new Set(users.map((u) => String(u.email).toLowerCase()));
      const now = Date.now();
      DEMO_EXTRA_ACCOUNTS.forEach((a) => {
        if (have.has(a.email)) return;
        users.push({
          name: a.name,
          email: a.email,
          role: a.role,
          status: a.status || 'active',
          createdAt: now - a.daysAgo * 86400000,
          salt: creds.salt,
          hash: creds.hash
        });
      });
      saveUsers(users);
      localStorage.setItem(KEY_DEMO_USERS, '1');
    } catch {
      // Hashing unavailable; the demo people are skipped.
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
    DEMO_ADMIN,
    DEMO_VENDOR,
    DEMO_ACCOUNTS,
    DEMO_EXTRA_ACCOUNTS,
    DEMO_EXTRA_PASSWORD,
    homeFor,
    statusOf,
    setUserStatus,
    loadUsers,
    saveUsers,
    saveSession,
    clearSession,
    findUser,
    hashPassword,
    createCredentials,
    verifyPassword,
    setPassword,
    updateProfile,
    getValidSessionUser,
    isValidSession,
    ensureDemoAccount,
    setPostLoginTarget,
    clearPostLoginTarget,
    consumePostLoginTarget
  };

  // Seed the demo account on every page that loads this store.
  window.MakanAuthReady = ensureDemoAccount().then(ensureDemoExtras);
})();
