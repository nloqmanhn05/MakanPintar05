/* ==========================================================================
   MakanPintar: Sign-in gate for the student app (index.html)
   Signed-out visitors can only open onboarding and the sign-in screens.
   Pure rules, no DOM, so they can be tested in Node. Load before app.js.
   Exposes window.MakanGate.
   ========================================================================== */
(function () {
  'use strict';

  const PUBLIC_VIEWS = ['welcome', 'signin', 'signup', 'forgot-password'];

  // Returns { view, saveTarget }: the view to open, and the view to return to after sign-in
  // (null when there is nothing to return to).
  function resolveView(viewName, user) {
    if (user || PUBLIC_VIEWS.includes(viewName)) return { view: viewName, saveTarget: null };
    // 'reset-password' is the signed-in "Change password" screen, so there is nothing to return to.
    const saveTarget = viewName && viewName !== 'reset-password' ? viewName : null;
    return { view: 'welcome', saveTarget };
  }

  window.MakanGate = { PUBLIC_VIEWS, resolveView };
})();
