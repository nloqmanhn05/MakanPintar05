/* ==========================================================================
   MakanPintar: Auth Form Controller
   Sign in, sign up, change password (signed in), forgot password (simulated).
   Client-only demo: see docs/auth.md for limits.
   Requires js/core/auth-store.js and js/core/alert-dialog.js.
   Pure Vanilla JS
   ========================================================================== */

(function () {
  'use strict';

  const App = window.MakanApp || null;
  const Auth = window.MakanAuth;
  const Dialog = window.MakanDialog || null;
  if (!Auth) return;

  const RESET_CODE_KEY = 'mp_reset_code';
  const RESET_CODE_MAX_ATTEMPTS = 5;
  const MIN_PASS = Auth.MIN_PASSWORD_LENGTH;

  let toastTimer = null;

  function showToast(message) {
    if (App && typeof App.showToast === 'function') {
      App.showToast(message);
      return;
    }
    const toastEl = document.getElementById('toast');
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  // Go to an in-app view (single page) or a standalone page.
  function go(viewName, standaloneUrl) {
    if (App) App.navigate(viewName);
    else window.location.href = standaloneUrl;
  }

  function bindPasswordToggles() {
    document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.togglePass);
        const icon = btn.querySelector('.material-symbols-outlined');
        if (!input || !icon) return;
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        icon.textContent = showing ? 'visibility_off' : 'visibility';
      });
    });
  }

  function initRoleSelectors() {
    const ROLE_ICONS = {
      Student: 'school',
      Vendor: 'storefront',
      Admin: 'admin_panel_settings'
    };

    const dropdowns = [];

    function closeAll(except = null) {
      dropdowns.forEach((d) => {
        if (d.root !== except) d.setOpen(false);
      });
    }

    ['signin-role', 'signup-role'].forEach((id) => {
      const selectEl = document.getElementById(id);
      if (!selectEl) return;
      const pillWrap = selectEl.closest('.input-pill');
      if (!pillWrap || pillWrap.dataset.roleEnhanced) return;
      pillWrap.dataset.roleEnhanced = 'true';
      pillWrap.classList.add('is-enhanced');

      const root = document.createElement('div');
      root.className = 'role-dropdown';

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'role-trigger';
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');

      const triggerLeft = document.createElement('span');
      triggerLeft.className = 'role-trigger-left';

      const triggerIcon = document.createElement('span');
      triggerIcon.className = 'material-symbols-outlined role-trigger-icon';
      triggerIcon.setAttribute('aria-hidden', 'true');

      const triggerLabel = document.createElement('span');
      triggerLeft.append(triggerIcon, triggerLabel);

      const chevron = document.createElement('span');
      chevron.className = 'material-symbols-outlined role-trigger-chevron';
      chevron.setAttribute('aria-hidden', 'true');
      chevron.textContent = 'expand_more';

      trigger.append(triggerLeft, chevron);

      const menu = document.createElement('div');
      menu.className = 'role-menu';
      menu.setAttribute('role', 'listbox');
      menu.hidden = true;

      const items = Array.from(selectEl.options).map((opt) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'role-item';
        item.setAttribute('role', 'option');
        item.dataset.roleValue = opt.value;

        const left = document.createElement('span');
        left.className = 'role-item-left';

        const icon = document.createElement('span');
        icon.className = 'material-symbols-outlined role-item-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = ROLE_ICONS[opt.value] || 'badge';

        const text = document.createElement('span');
        text.textContent = opt.textContent;
        left.append(icon, text);

        const check = document.createElement('span');
        check.className = 'material-symbols-outlined role-item-check';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = 'check_circle';

        item.append(left, check);
        item.addEventListener('click', () => {
          selectEl.value = opt.value;
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
          setOpen(false);
        });
        menu.appendChild(item);
        return item;
      });

      function setOpen(open) {
        root.classList.toggle('is-open', open);
        menu.hidden = !open;
        trigger.setAttribute('aria-expanded', String(open));
      }

      function sync() {
        const selectedOpt = selectEl.options[selectEl.selectedIndex] || selectEl.options[0];
        const val = selectedOpt ? selectedOpt.value : 'Student';
        triggerIcon.textContent = ROLE_ICONS[val] || 'badge';
        triggerLabel.textContent = selectedOpt ? selectedOpt.textContent : val;
        items.forEach((item) => {
          const active = item.dataset.roleValue === selectEl.value;
          item.classList.toggle('is-active', active);
          item.setAttribute('aria-selected', String(active));
        });
      }

      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const opening = menu.hidden;
        closeAll(root);
        setOpen(opening);
      });

      selectEl.addEventListener('change', sync);
      selectEl.form?.addEventListener('reset', () => setTimeout(sync, 0));

      root.append(trigger, menu);
      pillWrap.after(root);
      dropdowns.push({ root, setOpen });
      sync();
    });

    if (dropdowns.length > 0) {
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.role-dropdown')) closeAll();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAll();
      });
    }
  }

  /**
   * Build the error reporter for one form. Errors surface in an alert dialog;
   * the offending field is marked invalid and refocused once the dialog closes.
   * @param {string} defaultTitle Heading used when a call does not give one.
   * @returns {function(string, ?HTMLElement=, Object=): Promise<'action'|'cancel'>}
   */
  function makeErrorReporter(defaultTitle) {
    return function report(message, field, options) {
      const opts = options || {};
      if (field) field.setAttribute('aria-invalid', 'true');

      if (!Dialog) {
        // Fallback for a page that forgot the alert-dialog script.
        showToast(message);
        if (field) field.focus();
        return Promise.resolve('action');
      }

      return Dialog.open({
        title: opts.title || defaultTitle,
        description: message,
        tone: opts.tone || 'danger',
        icon: opts.icon,
        actionLabel: opts.actionLabel || 'Try again',
        cancelLabel: opts.cancelLabel || null,
        restoreFocus: field || undefined
      });
    };
  }

  function clearFieldErrors(fields) {
    fields.forEach((f) => f && f.removeAttribute('aria-invalid'));
  }

  function toFriendlyError(err) {
    return err && err.message ? err.message : 'Something went wrong. Please try again.';
  }

  /* ------------------------------------------------------------------ */
  /* Sign in                                                            */
  /* ------------------------------------------------------------------ */
  function initSignIn() {
    const form = document.getElementById('signin-form');
    if (!form) return;

    const emailInput = document.getElementById('signin-email');
    const passInput = document.getElementById('signin-password');
    const roleSelect = document.getElementById('signin-role');
    const fail = makeErrorReporter('Sign in failed');
    const submitBtn = document.getElementById('btn-signin-submit');
    const btnText = document.getElementById('signin-btn-text');
    const btnIcon = submitBtn.querySelector('.material-symbols-outlined');

    function resetButton() {
      submitBtn.disabled = false;
      btnText.textContent = 'Sign In';
      if (btnIcon) btnIcon.textContent = 'arrow_forward';
    }

    function showNoAccountError(email) {
      fail('We could not find an account for ' + email + '.', emailInput, {
        title: 'No account found',
        icon: 'person_search',
        actionLabel: 'Try again',
        cancelLabel: 'Create an account'
      }).then((result) => {
        if (result === 'cancel') go('signup', 'signup.html');
      });
    }

    [emailInput, passInput].forEach((el) => {
      el.addEventListener('input', () => clearFieldErrors([emailInput, passInput]));
    });

    function fillDemo(demo, message) {
      clearFieldErrors([emailInput, passInput]);
      emailInput.value = demo.email;
      passInput.value = demo.password;
      roleSelect.value = demo.role;
      roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
      showToast(message);
      emailInput.focus();
    }

    const campusBtn = document.getElementById('btn-campus-id');
    campusBtn.addEventListener('click', () => {
      fillDemo(Auth.DEMO_ACCOUNT, 'Campus ID filled. Tap Sign In to continue');
    });

    // Prototype only: one-tap demo logins for each role.
    if (!document.getElementById('auth-demo-accounts')) {
      const box = document.createElement('div');
      box.className = 'auth-demo-accounts';
      box.id = 'auth-demo-accounts';
      const label = document.createElement('span');
      label.className = 'auth-demo-label';
      label.textContent = 'Demo accounts';
      box.appendChild(label);
      const row = document.createElement('div');
      row.className = 'auth-demo-row';
      Auth.DEMO_ACCOUNTS.forEach((demo) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'auth-demo-btn';
        btn.textContent = demo.role;
        btn.title = demo.email + ' / ' + demo.password;
        btn.addEventListener('click', () => fillDemo(demo, demo.role + ' demo filled. Tap Sign In'));
        row.appendChild(btn);
      });
      box.appendChild(row);
      campusBtn.after(box);
    }

    // A message left by a page that signed this tab out (e.g. account suspended).
    function showPendingNotice() {
      let notice = null;
      try {
        notice = sessionStorage.getItem('mp_signin_notice');
        sessionStorage.removeItem('mp_signin_notice');
      } catch {
        notice = null;
      }
      if (notice) fail(notice, null, { title: 'Signed out', icon: 'logout', actionLabel: 'Got it' });
    }
    showPendingNotice();
    if (App) App.register('signin', showPendingNotice);

    document.getElementById('btn-signin-back')?.addEventListener('click', () => {
      Auth.clearPostLoginTarget();
      if (App) {
        App.navigate(App.state.previousView || 'explore');
      } else {
        window.location.href = 'index.html';
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFieldErrors([emailInput, passInput]);

      const email = emailInput.value.trim().toLowerCase();
      const password = passInput.value;

      submitBtn.disabled = true;
      btnText.textContent = 'Signing in...';
      if (btnIcon) btnIcon.textContent = 'hourglass_top';

      let sessionUser = null;
      try {
        await window.MakanAuthReady;
        const existing = Auth.findUser(email);

        if (!existing) {
          resetButton();
          showNoAccountError(email);
          return;
        }

        const ok = await Auth.verifyPassword(existing, password);
        if (!ok) {
          resetButton();
          fail('The password for ' + email + ' does not match our records.', passInput, {
            title: 'Incorrect password',
            icon: 'lock',
            cancelLabel: 'Reset password'
          }).then((result) => {
            if (result === 'cancel') go('forgot-password', 'forgot-password.html');
          });
          return;
        }

        if (Auth.statusOf(existing) === 'suspended') {
          resetButton();
          fail('Contact the campus admin for help getting it back.', null, {
            title: 'Account suspended',
            icon: 'block',
            actionLabel: 'Got it'
          });
          return;
        }

        // The chosen role must match the account.
        if (roleSelect.value !== existing.role) {
          resetButton();
          const article = existing.role === 'Admin' ? 'an' : 'a';
          fail(
            'This is ' + article + ' ' + existing.role + ' account. Choose "' + existing.role + '" as your role.',
            null,
            { title: 'Wrong role selected', icon: 'badge', actionLabel: 'Change role' }
          ).then(() => {
            roleSelect.value = existing.role;
            roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
          });
          return;
        }

        // Upgrade a legacy plain-text account to a salted hash.
        if (!existing.hash) await Auth.setPassword(existing.email, password);

        sessionUser = { name: existing.name, email: existing.email, role: existing.role };
        Auth.saveSession(sessionUser);
        if (sessionUser.role === 'Student') window.MakanStore?.migrateLegacyOrders(sessionUser.email);
        if (App) App.state.user = sessionUser;
      } catch (err) {
        resetButton();
        fail(toFriendlyError(err));
        return;
      }

      btnText.textContent = 'Welcome back!';
      if (btnIcon) btnIcon.textContent = 'check_circle';

      setTimeout(() => {
        // Vendors and admins have their own pages.
        if (sessionUser.role !== 'Student') {
          Auth.clearPostLoginTarget();
          window.location.href = Auth.homeFor(sessionUser.role);
          return;
        }
        if (App) {
          form.reset();
          resetButton();
          App.reloadOrders();
          App.refreshView('explore');
          App.refreshView('profile');
          App.navigate(Auth.consumePostLoginTarget(App.state.previousView || 'explore'));
        } else {
          Auth.clearPostLoginTarget();
          window.location.href = 'index.html';
        }
      }, 350);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Sign up                                                            */
  /* ------------------------------------------------------------------ */
  function initSignUp() {
    const form = document.getElementById('signup-form');
    if (!form) return;

    const nameInput = document.getElementById('signup-name');
    const emailInput = document.getElementById('signup-email');
    const roleSelect = document.getElementById('signup-role');
    const passInput = document.getElementById('signup-password');
    const confirmInput = document.getElementById('signup-confirm');
    const fail = makeErrorReporter('Could not create account');
    const submitBtn = document.getElementById('btn-signup-submit');
    const btnText = document.getElementById('signup-btn-text');
    const fields = [nameInput, emailInput, passInput, confirmInput];

    [nameInput, emailInput, passInput, confirmInput].forEach((el) => {
      el.addEventListener('input', () => clearFieldErrors(fields));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFieldErrors(fields);

      const name = nameInput.value.trim();
      const email = emailInput.value.trim().toLowerCase();
      const role = roleSelect.value;
      const password = passInput.value;

      // Admin accounts are seeded only; nobody can sign up as one.
      if (role !== 'Student' && role !== 'Vendor') {
        fail('Admin accounts are created by the campus team. Please choose Student or Vendor.', null, {
          title: 'Role not available',
          icon: 'badge'
        });
        return;
      }

      if (!name || !email) {
        fail('Please fill in your full name and university email.', nameInput, {
          title: 'Missing details',
          icon: 'edit_note'
        });
        return;
      }

      if (password.length < MIN_PASS) {
        fail('Password must be at least ' + MIN_PASS + ' characters.', passInput, {
          title: 'Password too short',
          icon: 'lock'
        });
        return;
      }

      if (password !== confirmInput.value) {
        fail('The two passwords do not match. Please re-enter them.', confirmInput, {
          title: 'Passwords do not match',
          icon: 'lock'
        });
        return;
      }

      if (Auth.findUser(email)) {
        fail('An account with this university email already exists.', emailInput, {
          title: 'Email already registered',
          icon: 'mark_email_read',
          cancelLabel: 'Sign in instead'
        }).then((result) => {
          if (result === 'cancel') go('signin', 'signin.html');
        });
        return;
      }

      submitBtn.disabled = true;
      btnText.textContent = 'Creating account...';

      let sessionUser;
      try {
        const creds = await Auth.createCredentials(password);
        const users = Auth.loadUsers();
        users.push({ name, email, role, status: 'active', createdAt: Date.now(), salt: creds.salt, hash: creds.hash });
        Auth.saveUsers(users);
        sessionUser = { name, email, role };
        Auth.saveSession(sessionUser);
        if (App) App.state.user = sessionUser;
      } catch (err) {
        submitBtn.disabled = false;
        btnText.textContent = 'Create Account';
        fail(toFriendlyError(err));
        return;
      }

      btnText.textContent = 'Welcome to MakanPintar!';

      setTimeout(() => {
        // New vendors go straight to stall registration.
        if (role !== 'Student') {
          Auth.clearPostLoginTarget();
          window.location.href = Auth.homeFor(role);
          return;
        }
        if (App) {
          form.reset();
          submitBtn.disabled = false;
          btnText.textContent = 'Create Account';
          App.reloadOrders();
          App.refreshView('explore');
          App.refreshView('profile');
          App.navigate(Auth.consumePostLoginTarget('explore'));
        } else {
          Auth.clearPostLoginTarget();
          window.location.href = 'index.html';
        }
      }, 400);
    });

    // Preselect a role chosen on the Welcome page ("I'm a student" / "I'm a vendor").
    function applyPendingRole() {
      let role = null;
      try {
        role = sessionStorage.getItem('mp_signup_role');
        sessionStorage.removeItem('mp_signup_role');
      } catch {
        role = null;
      }
      if (!role || !Array.from(roleSelect.options).some((o) => o.value === role)) return;
      roleSelect.value = role;
      // The custom role dropdown listens for 'change' to update its label.
      roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }

    if (App) App.register('signup', applyPendingRole);
    else applyPendingRole();
  }

  /* ------------------------------------------------------------------ */
  /* Change password (signed-in users; view id: reset-password)         */
  /* ------------------------------------------------------------------ */
  function initChangePassword() {
    const form = document.getElementById('reset-form');
    if (!form) return;

    // Standalone page: nobody signed in means nothing to change.
    if (!App && !Auth.isValidSession()) {
      window.location.href = 'signin.html';
      return;
    }

    // Standalone page: "Back to Profile" goes to the signed-in role's own profile tab.
    const startSession = Auth.getValidSessionUser();
    const profileUrl = (startSession ? Auth.homeFor(startSession.role) : 'index.html') + '#profile';
    if (!App) {
      document.querySelectorAll('[data-profile-back]').forEach((a) => { a.href = profileUrl; });
    }

    const currentInput = document.getElementById('reset-current');
    const newInput = document.getElementById('reset-new');
    const confirmInput = document.getElementById('reset-confirm');
    const fail = makeErrorReporter('Could not change password');
    const submitBtn = document.getElementById('btn-reset-submit');
    const btnText = document.getElementById('reset-btn-text');
    const btnIcon = submitBtn.querySelector('.material-symbols-outlined');
    const fields = [currentInput, newInput, confirmInput];

    function resetButton() {
      submitBtn.disabled = false;
      btnText.textContent = 'Change Password';
      if (btnIcon) btnIcon.textContent = 'arrow_forward';
    }

    fields.forEach((el) => {
      el.addEventListener('input', () => clearFieldErrors(fields));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFieldErrors(fields);

      const currentPass = currentInput.value;
      const newPass = newInput.value;
      const confirmPass = confirmInput.value;

      const session = Auth.getValidSessionUser();
      if (!session) {
        fail('Please sign in to change your password.', null, {
          title: 'Not signed in',
          icon: 'login',
          actionLabel: 'Sign in'
        }).then(() => go('signin', 'signin.html'));
        return;
      }

      if (!currentPass) {
        fail('Please enter your current password.', currentInput, {
          title: 'Current password required',
          icon: 'lock'
        });
        return;
      }

      if (newPass.length < MIN_PASS) {
        fail('Password must be at least ' + MIN_PASS + ' characters.', newInput, {
          title: 'Password too short',
          icon: 'lock'
        });
        return;
      }

      if (newPass !== confirmPass) {
        fail('The two passwords do not match. Please re-enter them.', confirmInput, {
          title: 'Passwords do not match',
          icon: 'lock'
        });
        return;
      }

      if (newPass === currentPass) {
        fail('Your new password must be different from the current one.', newInput, {
          title: 'Choose a new password',
          icon: 'lock_reset'
        });
        return;
      }

      submitBtn.disabled = true;
      btnText.textContent = 'Updating...';
      if (btnIcon) btnIcon.textContent = 'hourglass_top';

      try {
        const account = Auth.findUser(session.email);
        if (!account || !(await Auth.verifyPassword(account, currentPass))) {
          resetButton();
          fail('Your current password is incorrect.', currentInput, {
            title: 'Incorrect password',
            icon: 'lock'
          });
          return;
        }
        const updated = await Auth.setPassword(account.email, newPass);
        if (!updated) {
          resetButton();
          fail('We could not update your password. Please sign in again.', null, {
            title: 'Update failed',
            actionLabel: 'Sign in'
          }).then(() => go('signin', 'signin.html'));
          return;
        }
      } catch (err) {
        resetButton();
        fail(toFriendlyError(err));
        return;
      }

      btnText.textContent = 'Password updated!';
      if (btnIcon) btnIcon.textContent = 'check_circle';
      showToast('Password updated!');

      setTimeout(() => {
        form.reset();
        resetButton();
        go('profile', profileUrl);
      }, 650);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Forgot password (simulated: NO real email is sent)                 */
  /* ------------------------------------------------------------------ */
  function loadResetCode() {
    try {
      return JSON.parse(sessionStorage.getItem(RESET_CODE_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function saveResetCode(data) {
    try {
      if (data === null) sessionStorage.removeItem(RESET_CODE_KEY);
      else sessionStorage.setItem(RESET_CODE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage errors
    }
  }

  function generateCode() {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return String(100000 + (buf[0] % 900000));
  }

  function initForgotPassword() {
    const emailForm = document.getElementById('forgot-email-form');
    const resetForm = document.getElementById('forgot-reset-form');
    if (!emailForm || !resetForm) return;

    const emailInput = document.getElementById('forgot-email');
    const codeInput = document.getElementById('forgot-code');
    const newInput = document.getElementById('forgot-new');
    const confirmInput = document.getElementById('forgot-confirm');
    const fail = makeErrorReporter('Could not reset password');
    const demoBanner = document.getElementById('forgot-demo-code');
    const stepEmail = document.getElementById('forgot-step-email');
    const stepReset = document.getElementById('forgot-step-reset');
    const resetFields = [codeInput, newInput, confirmInput];
    const resetSubmit = document.getElementById('btn-forgot-submit');
    const resetBtnText = document.getElementById('forgot-btn-text');

    function showStep(step) {
      stepEmail.hidden = step !== 'email';
      stepReset.hidden = step !== 'reset';
    }

    function backToEmailStep() {
      saveResetCode(null);
      emailForm.reset();
      resetForm.reset();
      clearFieldErrors([emailInput]);
      clearFieldErrors(resetFields);
      showStep('email');
    }

    emailInput.addEventListener('input', () => clearFieldErrors([emailInput]));
    resetFields.forEach((el) => {
      el.addEventListener('input', () => clearFieldErrors(resetFields));
    });

    document.getElementById('btn-forgot-change-email')?.addEventListener('click', backToEmailStep);
    if (App) App.register('forgot-password', backToEmailStep);

    emailForm.addEventListener('submit', (e) => {
      e.preventDefault();
      clearFieldErrors([emailInput]);

      const email = emailInput.value.trim().toLowerCase();
      if (!email) {
        fail('Please enter your university email so we can send a reset code.', emailInput, {
          title: 'Email required',
          icon: 'school'
        });
        return;
      }

      // Same response for known and unknown emails, so it does not reveal accounts.
      const code = generateCode();
      saveResetCode({
        email,
        code,
        attempts: 0
      });
      demoBanner.textContent = 'Demo: email not sent. Your code is ' + code + '.';
      showToast('Demo: email not sent. Code: ' + code);
      showStep('reset');
      codeInput.focus();
    });

    resetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFieldErrors(resetFields);

      const saved = loadResetCode();
      const code = codeInput.value.trim();
      const newPass = newInput.value;
      const confirmPass = confirmInput.value;

      if (!saved) {
        fail('We could not find a reset code for this session.', null, {
          title: 'No reset code',
          icon: 'mail',
          actionLabel: 'Request a new code'
        }).then(backToEmailStep);
        return;
      }

      if (saved.attempts >= RESET_CODE_MAX_ATTEMPTS) {
        saveResetCode(null);
        fail('Too many incorrect attempts. Please request a new code.', null, {
          title: 'Code locked',
          icon: 'timer_off',
          actionLabel: 'Request a new code'
        }).then(backToEmailStep);
        return;
      }

      if (code !== saved.code) {
        saved.attempts += 1;
        saveResetCode(saved);
        const left = RESET_CODE_MAX_ATTEMPTS - saved.attempts;
        fail(
          'That code is not correct. ' + left + ' ' + (left === 1 ? 'attempt' : 'attempts') + ' left.',
          codeInput,
          { title: 'Incorrect code', icon: 'pin' }
        );
        return;
      }

      if (newPass.length < MIN_PASS) {
        fail('Password must be at least ' + MIN_PASS + ' characters.', newInput, {
          title: 'Password too short',
          icon: 'lock'
        });
        return;
      }

      if (newPass !== confirmPass) {
        fail('The two passwords do not match. Please re-enter them.', confirmInput, {
          title: 'Passwords do not match',
          icon: 'lock'
        });
        return;
      }

      resetSubmit.disabled = true;
      resetBtnText.textContent = 'Updating...';

      try {
        // Unknown emails end here with a generic message.
        const updated = await Auth.setPassword(saved.email, newPass);
        if (!updated) {
          saveResetCode(null);
          resetSubmit.disabled = false;
          resetBtnText.textContent = 'Reset Password';
          fail('We could not find an account for ' + saved.email + '. Check the email or sign up.', null, {
            title: 'No account found',
            icon: 'person_search',
            actionLabel: 'Try another email',
            cancelLabel: 'Create an account'
          }).then((result) => {
            if (result === 'cancel') go('signup', 'signup.html');
            else backToEmailStep();
          });
          return;
        }
      } catch (err) {
        resetSubmit.disabled = false;
        resetBtnText.textContent = 'Reset Password';
        fail(toFriendlyError(err));
        return;
      }

      saveResetCode(null);
      showToast('Password updated! Please sign in.');
      setTimeout(() => {
        resetSubmit.disabled = false;
        resetBtnText.textContent = 'Reset Password';
        backToEmailStep();
        go('signin', 'signin.html');
      }, 650);
    });
  }

  if (!App) bindPasswordToggles();
  initRoleSelectors();
  initSignIn();
  initSignUp();
  initChangePassword();
  initForgotPassword();
})();
