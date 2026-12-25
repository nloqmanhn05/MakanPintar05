/* ==========================================================================
   MakanPintar — Auth Form Controller
   Sign in, sign up, change password (signed in), forgot password (simulated).
   Client-only demo: see docs/auth.md for limits. Requires js/core/auth-store.js.
   Pure Vanilla JS
   ========================================================================== */

(function () {
  'use strict';

  const App = window.MakanApp || null;
  const Auth = window.MakanAuth;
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

  function showError(errBox, message, field) {
    errBox.textContent = message;
    errBox.classList.add('visible');
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.focus();
    }
  }

  function clearErrors(errBox, fields) {
    errBox.classList.remove('visible');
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
    const errBox = document.getElementById('signin-error');
    const submitBtn = document.getElementById('btn-signin-submit');
    const btnText = document.getElementById('signin-btn-text');
    const btnIcon = submitBtn.querySelector('.material-symbols-outlined');

    function resetButton() {
      submitBtn.disabled = false;
      btnText.textContent = 'Sign In';
      if (btnIcon) btnIcon.textContent = 'arrow_forward';
    }

    function showNoAccountError(email) {
      showError(errBox, 'No account found for ' + email + '. ', emailInput);
      const link = document.createElement('a');
      link.className = 'text-link-green';
      link.textContent = 'Sign up?';
      if (App) {
        link.href = '#signup';
        link.dataset.nav = 'signup';
      } else {
        link.href = 'signup.html';
      }
      errBox.appendChild(link);
    }

    [emailInput, passInput].forEach((el) => {
      el.addEventListener('input', () => clearErrors(errBox, [emailInput, passInput]));
    });

    document.getElementById('btn-campus-id').addEventListener('click', () => {
      clearErrors(errBox, [emailInput, passInput]);
      emailInput.value = Auth.DEMO_ACCOUNT.email;
      passInput.value = Auth.DEMO_ACCOUNT.password;
      roleSelect.value = Auth.DEMO_ACCOUNT.role;
      roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
      showToast('Campus ID filled — tap Sign In to continue');
      emailInput.focus();
    });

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
      clearErrors(errBox, [emailInput, passInput]);

      const email = emailInput.value.trim().toLowerCase();
      const password = passInput.value;

      submitBtn.disabled = true;
      btnText.textContent = 'Signing in...';
      if (btnIcon) btnIcon.textContent = 'hourglass_top';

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
          showError(errBox, 'Incorrect password for ' + email + '.', passInput);
          return;
        }

        // Upgrade a legacy plain-text account to a salted hash.
        if (!existing.hash) await Auth.setPassword(existing.email, password);

        const sessionUser = { name: existing.name, email: existing.email, role: existing.role };
        Auth.saveSession(sessionUser);
        if (App) App.state.user = sessionUser;
      } catch (err) {
        resetButton();
        showError(errBox, toFriendlyError(err));
        return;
      }

      btnText.textContent = 'Welcome back!';
      if (btnIcon) btnIcon.textContent = 'check_circle';

      setTimeout(() => {
        if (App) {
          form.reset();
          resetButton();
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
    const errBox = document.getElementById('signup-error');
    const submitBtn = document.getElementById('btn-signup-submit');
    const btnText = document.getElementById('signup-btn-text');
    const fields = [nameInput, emailInput, passInput, confirmInput];

    [nameInput, emailInput, passInput, confirmInput].forEach((el) => {
      el.addEventListener('input', () => clearErrors(errBox, fields));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors(errBox, fields);

      const name = nameInput.value.trim();
      const email = emailInput.value.trim().toLowerCase();
      const role = roleSelect.value;
      const password = passInput.value;

      if (!name || !email) {
        showError(errBox, 'Please fill in your full name and university email.', nameInput);
        return;
      }

      if (password.length < MIN_PASS) {
        showError(errBox, 'Password must be at least ' + MIN_PASS + ' characters.', passInput);
        return;
      }

      if (password !== confirmInput.value) {
        showError(errBox, 'Passwords do not match. Please try again.', confirmInput);
        return;
      }

      if (Auth.findUser(email)) {
        showError(
          errBox,
          'An account with this university email already exists. Please sign in.',
          emailInput
        );
        return;
      }

      submitBtn.disabled = true;
      btnText.textContent = 'Creating account...';

      let sessionUser;
      try {
        const creds = await Auth.createCredentials(password);
        const users = Auth.loadUsers();
        users.push({ name, email, role, salt: creds.salt, hash: creds.hash });
        Auth.saveUsers(users);
        sessionUser = { name, email, role };
        Auth.saveSession(sessionUser);
        if (App) App.state.user = sessionUser;
      } catch (err) {
        submitBtn.disabled = false;
        btnText.textContent = 'Create Account';
        showError(errBox, toFriendlyError(err));
        return;
      }

      btnText.textContent = 'Welcome to MakanPintar!';

      setTimeout(() => {
        if (App) {
          form.reset();
          submitBtn.disabled = false;
          btnText.textContent = 'Create Account';
          App.refreshView('explore');
          App.refreshView('profile');
          App.navigate(Auth.consumePostLoginTarget('explore'));
        } else {
          Auth.clearPostLoginTarget();
          window.location.href = 'index.html';
        }
      }, 400);
    });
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

    const currentInput = document.getElementById('reset-current');
    const newInput = document.getElementById('reset-new');
    const confirmInput = document.getElementById('reset-confirm');
    const errBox = document.getElementById('reset-error');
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
      el.addEventListener('input', () => clearErrors(errBox, fields));
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearErrors(errBox, fields);

      const currentPass = currentInput.value;
      const newPass = newInput.value;
      const confirmPass = confirmInput.value;

      const session = Auth.getValidSessionUser();
      if (!session) {
        showError(errBox, 'Please sign in to change your password.');
        return;
      }

      if (!currentPass) {
        showError(errBox, 'Please enter your current password.', currentInput);
        return;
      }

      if (newPass.length < MIN_PASS) {
        showError(errBox, 'Password must be at least ' + MIN_PASS + ' characters.', newInput);
        return;
      }

      if (newPass !== confirmPass) {
        showError(errBox, 'Passwords do not match. Please try again.', confirmInput);
        return;
      }

      if (newPass === currentPass) {
        showError(errBox, 'New password must be different from the current one.', newInput);
        return;
      }

      submitBtn.disabled = true;
      btnText.textContent = 'Updating...';
      if (btnIcon) btnIcon.textContent = 'hourglass_top';

      try {
        const account = Auth.findUser(session.email);
        if (!account || !(await Auth.verifyPassword(account, currentPass))) {
          resetButton();
          showError(errBox, 'Current password is incorrect.', currentInput);
          return;
        }
        const updated = await Auth.setPassword(account.email, newPass);
        if (!updated) {
          resetButton();
          showError(errBox, 'Could not update your password. Please sign in again.');
          return;
        }
      } catch (err) {
        resetButton();
        showError(errBox, toFriendlyError(err));
        return;
      }

      btnText.textContent = 'Password updated!';
      if (btnIcon) btnIcon.textContent = 'check_circle';
      showToast('Password updated!');

      setTimeout(() => {
        form.reset();
        resetButton();
        go('profile', 'index.html#profile');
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
    const emailErr = document.getElementById('forgot-email-error');
    const codeInput = document.getElementById('forgot-code');
    const newInput = document.getElementById('forgot-new');
    const confirmInput = document.getElementById('forgot-confirm');
    const resetErr = document.getElementById('forgot-reset-error');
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
      clearErrors(emailErr, [emailInput]);
      clearErrors(resetErr, resetFields);
      showStep('email');
    }

    emailInput.addEventListener('input', () => clearErrors(emailErr, [emailInput]));
    resetFields.forEach((el) => {
      el.addEventListener('input', () => clearErrors(resetErr, resetFields));
    });

    document.getElementById('btn-forgot-change-email')?.addEventListener('click', backToEmailStep);
    if (App) App.register('forgot-password', backToEmailStep);

    emailForm.addEventListener('submit', (e) => {
      e.preventDefault();
      clearErrors(emailErr, [emailInput]);

      const email = emailInput.value.trim().toLowerCase();
      if (!email) {
        showError(emailErr, 'Please enter your university email.', emailInput);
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
      clearErrors(resetErr, resetFields);

      const saved = loadResetCode();
      const code = codeInput.value.trim();
      const newPass = newInput.value;
      const confirmPass = confirmInput.value;

      if (!saved) {
        showError(resetErr, 'No reset code found. Please request a new one.');
        return;
      }

      if (saved.attempts >= RESET_CODE_MAX_ATTEMPTS) {
        saveResetCode(null);
        showError(resetErr, 'Too many incorrect attempts. Please request a new code.');
        return;
      }

      if (code !== saved.code) {
        saved.attempts += 1;
        saveResetCode(saved);
        showError(resetErr, 'Incorrect code. Please try again.', codeInput);
        return;
      }

      if (newPass.length < MIN_PASS) {
        showError(resetErr, 'Password must be at least ' + MIN_PASS + ' characters.', newInput);
        return;
      }

      if (newPass !== confirmPass) {
        showError(resetErr, 'Passwords do not match. Please try again.', confirmInput);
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
          showError(resetErr, 'No account found for ' + saved.email + '. Please check the email or sign up.');
          return;
        }
      } catch (err) {
        resetSubmit.disabled = false;
        resetBtnText.textContent = 'Reset Password';
        showError(resetErr, toFriendlyError(err));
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
