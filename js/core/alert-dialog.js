/* ==========================================================================
   MakanPintar: Alert Dialog
   A modal, focus-trapped alert dialog built from the app's own design tokens.
   Structure mirrors shadcn/ui AlertDialog: overlay > content > header
   (icon, title, description) > footer (cancel, action).
   No dependencies. Exposes window.MakanDialog.
   Pure Vanilla JS
   ========================================================================== */

(function () {
  'use strict';

  const TONE_ICONS = {
    danger: 'error',
    warning: 'warning',
    success: 'check_circle',
    info: 'info'
  };

  let els = null;
  let session = null; // { resolve, restoreFocus, cancelLabel }

  function build() {
    if (els) return els;

    const overlay = document.createElement('div');
    overlay.className = 'alert-dialog-overlay';
    overlay.id = 'alert-dialog';

    const content = document.createElement('div');
    content.className = 'alert-dialog-content';
    content.setAttribute('role', 'alertdialog');
    content.setAttribute('aria-modal', 'true');
    content.setAttribute('aria-labelledby', 'alert-dialog-title');
    content.setAttribute('aria-describedby', 'alert-dialog-description');

    const header = document.createElement('div');
    header.className = 'alert-dialog-header';

    const iconWrap = document.createElement('span');
    iconWrap.className = 'alert-dialog-icon';
    const icon = document.createElement('span');
    icon.className = 'material-symbols-outlined';
    icon.setAttribute('aria-hidden', 'true');
    iconWrap.appendChild(icon);

    const title = document.createElement('h2');
    title.className = 'alert-dialog-title';
    title.id = 'alert-dialog-title';

    const description = document.createElement('p');
    description.className = 'alert-dialog-description';
    description.id = 'alert-dialog-description';

    header.append(iconWrap, title, description);

    const footer = document.createElement('div');
    footer.className = 'alert-dialog-footer';

    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'alert-dialog-action';

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'alert-dialog-cancel';

    footer.append(action, cancel);
    content.append(header, footer);
    overlay.appendChild(content);

    // Keep the dialog inside the phone-sized shell when there is one.
    (document.querySelector('.app-shell') || document.body).appendChild(overlay);

    action.addEventListener('click', () => settle('action'));
    cancel.addEventListener('click', () => settle('cancel'));
    overlay.addEventListener('click', (e) => {
      // An alert dialog is deliberate: only dismiss on the backdrop when asked to.
      if (e.target === overlay && overlay.dataset.dismissOnOverlay === 'true') settle('cancel');
    });
    content.addEventListener('keydown', onKeydown);

    els = { overlay, content, iconWrap, icon, title, description, footer, action, cancel };
    return els;
  }

  function focusables() {
    return Array.from(els.content.querySelectorAll('button:not([hidden]), a[href]'));
  }

  function onKeydown(e) {
    if (!session) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      settle('cancel');
      return;
    }

    if (e.key !== 'Tab') return;
    const items = focusables();
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function settle(result) {
    if (!session) return;
    const { resolve, restoreFocus } = session;
    session = null;
    els.overlay.classList.remove('open');
    if (restoreFocus && document.contains(restoreFocus)) {
      restoreFocus.focus();
    }
    resolve(result);
  }

  /**
   * Open the alert dialog.
   * @param {Object} options
   * @param {string} options.title           Required heading.
   * @param {string} [options.description]   Supporting line.
   * @param {Node}   [options.descriptionNode] Rich description (replaces text).
   * @param {'danger'|'warning'|'success'|'info'} [options.tone='danger']
   * @param {string} [options.icon]          Material Symbols name; defaults per tone.
   * @param {string} [options.actionLabel='OK']
   * @param {?string} [options.cancelLabel=null] Omit for a single-button alert.
   * @param {boolean} [options.dismissOnOverlay=false]
   * @param {HTMLElement} [options.restoreFocus] Focused again after closing.
   * @returns {Promise<'action'|'cancel'>}
   */
  function open(options) {
    const opts = options || {};
    build();

    // A second call replaces the first; the first resolves as dismissed.
    if (session) settle('cancel');

    const tone = TONE_ICONS[opts.tone] ? opts.tone : 'danger';
    els.overlay.dataset.tone = tone;
    els.overlay.dataset.dismissOnOverlay = opts.dismissOnOverlay ? 'true' : 'false';
    els.icon.textContent = opts.icon || TONE_ICONS[tone];

    els.title.textContent = opts.title || 'Something went wrong';

    els.description.textContent = '';
    if (opts.descriptionNode) {
      els.description.appendChild(opts.descriptionNode);
      els.description.hidden = false;
    } else if (opts.description) {
      els.description.textContent = opts.description;
      els.description.hidden = false;
    } else {
      els.description.hidden = true;
    }

    els.action.textContent = opts.actionLabel || 'OK';
    const hasCancel = typeof opts.cancelLabel === 'string' && opts.cancelLabel.length > 0;
    els.cancel.hidden = !hasCancel;
    if (hasCancel) els.cancel.textContent = opts.cancelLabel;

    const restoreFocus = opts.restoreFocus
      || (document.activeElement instanceof HTMLElement ? document.activeElement : null);

    els.overlay.classList.add('open');
    els.action.focus();

    return new Promise((resolve) => {
      session = { resolve, restoreFocus };
    });
  }

  window.MakanDialog = {
    open,
    // One button, for "here is what went wrong" messages.
    alert(options) {
      return open(Object.assign({ cancelLabel: null }, options)).then(() => undefined);
    },
    // Two buttons; resolves true when the action button is pressed.
    confirm(options) {
      return open(
        Object.assign({ tone: 'warning', actionLabel: 'Continue', cancelLabel: 'Cancel' }, options)
      ).then((result) => result === 'action');
    },
    close() {
      settle('cancel');
    }
  };
})();
