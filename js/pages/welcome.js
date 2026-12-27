/* ==========================================================================
   MakanPintar: Onboarding (index.html#welcome)
   Every signed-out visitor lands here (app.js gate). Swipeable slides that
   advance on their own, then Create account or Sign in.

   Endless loop: a copy of slide 1 sits after the last slide. The slideshow
   always moves forward (1, 2, 3, 4, 5, 1, ...). When it lands on the copy it
   jumps, without animation, to the real slide 1, so it never scrolls backwards.
   ========================================================================== */
(function () {
  'use strict';

  const AUTO_MS = 3000;

  // Position of the slide nearest the scroll position (0 .. positions - 1). Pure, for Node tests.
  function slideIndex(scrollLeft, slideWidth, positions) {
    if (!slideWidth || !positions) return 0;
    return Math.max(0, Math.min(positions - 1, Math.round(scrollLeft / slideWidth)));
  }

  // Next position going forward. With `count` real slides there are count + 1 positions
  // (the last one is the copy of slide 1), so the step from the last slide is to the copy.
  function nextPosition(position, count) {
    if (!count) return 0;
    return position >= count ? 1 : position + 1;
  }

  // Which dot a position lights up: the copy of slide 1 lights dot 1.
  function dotFor(position, count) {
    return count ? position % count : 0;
  }

  window.MakanOnboarding = { AUTO_MS, slideIndex, nextPosition, dotFor };

  const App = window.MakanApp;
  if (!App || !document.getElementById('view-welcome')) return;

  const track = document.getElementById('onboard-track');
  const dots = Array.from(document.querySelectorAll('#onboard-dots [data-slide]'));
  const count = dots.length;

  // Copy of slide 1 at the end, hidden from screen readers (they already hear slide 1).
  const first = track ? track.querySelector('.onboard-slide') : null;
  if (first && count > 1) {
    const copy = first.cloneNode(true);
    copy.classList.add('onboard-slide--copy');
    copy.setAttribute('aria-hidden', 'true');
    copy.removeAttribute('aria-label');
    copy.removeAttribute('role');
    copy.removeAttribute('aria-roledescription');
    const heading = copy.querySelector('h1');
    if (heading) {
      const div = document.createElement('div');
      div.className = heading.className;
      div.textContent = heading.textContent;
      heading.replaceWith(div);
    }
    track.appendChild(copy);
  }
  const positions = count > 1 ? count + 1 : count;

  function width() {
    return track ? track.clientWidth : 0;
  }

  function position() {
    return slideIndex(track.scrollLeft, width(), positions);
  }

  function setActive(index) {
    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === index);
      if (i === index) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }

  function scrollToPosition(p, smooth) {
    if (!track) return;
    if (smooth) {
      track.scrollTo({ left: p * width(), behavior: 'smooth' });
    } else {
      // The track has scroll-behavior: smooth in CSS, so switch it off for the jump.
      track.style.scrollBehavior = 'auto';
      track.scrollLeft = p * width();
      track.style.scrollBehavior = '';
    }
    setActive(dotFor(p, count));
  }

  // Landed on the copy of slide 1: jump to the real slide 1 without animation.
  function wrapIfOnCopy() {
    if (positions <= count || !width()) return;
    if (Math.abs(track.scrollLeft - count * width()) < 2) scrollToPosition(0, false);
  }

  let ticking = false;
  track?.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      setActive(dotFor(position(), count));
      wrapIfOnCopy();
    });
  });

  /* ---------- auto-advance ---------- */
  // Moves forward every few seconds while onboarding is on screen. A swipe or a dot tap
  // restarts the wait; keyboard focus pauses it. Off for people who ask for reduced motion.
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const view = document.getElementById('view-welcome');
  let timer = null;

  function isShown() {
    return view.classList.contains('active') && !document.hidden;
  }

  function stopAuto() {
    clearInterval(timer);
    timer = null;
  }

  function startAuto() {
    stopAuto();
    if (reduceMotion || !track || count < 2) return;
    timer = setInterval(() => {
      if (!isShown()) return;
      let p = position();
      // A copy that was not wrapped yet counts as slide 1.
      if (p >= count) {
        scrollToPosition(0, false);
        p = 0;
      }
      scrollToPosition(nextPosition(p, count), true);
    }, AUTO_MS);
  }

  ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach((type) => {
    track?.addEventListener(type, startAuto, { passive: true });
  });
  track?.addEventListener('focusin', stopAuto);
  track?.addEventListener('focusout', startAuto);

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      scrollToPosition(Number(dot.dataset.slide) || 0, true);
      startAuto();
    });
  });

  // Keep the current slide in place when the window is resized.
  window.addEventListener('resize', () => {
    if (track) scrollToPosition(dotFor(position(), count), false);
  });

  // Coming back from Sign in or Create account starts the slideshow again from slide 1.
  App.register('welcome', () => {
    scrollToPosition(0, false);
    startAuto();
  });

  startAuto();

  document.getElementById('btn-welcome-signup')?.addEventListener('click', () => App.navigate('signup'));
  document.getElementById('btn-welcome-signin')?.addEventListener('click', () => App.navigate('signin'));
})();
