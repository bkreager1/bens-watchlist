/* =========================================================
   Ben's Watchlist — script.js
   Modules:
     1. Footer year
     2. Mobile nav toggle
     3. Sticky header scroll state
     4. Scroll-reveal (IntersectionObserver)
     5. Smooth scroll for in-page hash links
     6. Pick-card mouse glow
     7. Genre chip → jump to watchlist filter
     8. Watchlist filter bar
   ========================================================= */

(function () {
  'use strict';

  /* ---------- 1. FOOTER YEAR ---------- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- 2. MOBILE NAV TOGGLE ---------- */
  const navToggle = document.getElementById('navToggle');
  const siteNav = document.getElementById('siteNav');
  if (navToggle && siteNav) {
    navToggle.addEventListener('click', () => {
      const open = siteNav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    // Close menu when any nav link is tapped
    siteNav.querySelectorAll('.nav-link').forEach((a) => {
      a.addEventListener('click', () => {
        siteNav.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------- 3. STICKY HEADER STATE ---------- */
  const header = document.getElementById('siteHeader');
  if (header) {
    const onScroll = () => {
      header.classList.toggle('scrolled', window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- 4. SCROLL REVEAL ---------- */
  const revealEls = document.querySelectorAll('.reveal');

  if ('IntersectionObserver' in window && revealEls.length) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry, i) => {
          if (entry.isIntersecting) {
            // Stagger slightly within a batch for a polished feel
            const delay = Math.min(i * 60, 240);
            entry.target.style.transitionDelay = `${delay}ms`;
            entry.target.classList.add('in-view');
            io.unobserve(entry.target);
            // Clear the stagger delay after the reveal animation finishes
            // so later state changes (e.g. filter toggles) don't inherit it.
            setTimeout(() => {
              entry.target.style.transitionDelay = '';
            }, 900);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    // Fallback: no IO support — just show everything
    revealEls.forEach((el) => el.classList.add('in-view'));
  }

  /* ---------- 5. SMOOTH SCROLL FOR HASH LINKS ---------- */
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (!href || href === '#') return;
      const target = href === '#top' ? document.body : document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      const top =
        href === '#top'
          ? 0
          : target.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });

  /* ---------- 6. PICK-CARD MOUSE GLOW ---------- */
  document.querySelectorAll('.pick-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * 100;
      const my = ((e.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty('--mx', `${mx}%`);
      card.style.setProperty('--my', `${my}%`);
    });
  });

  /* ---------- 7. GENRE CHIP → WATCHLIST FILTER ---------- */
  // Map chip label to a filter tag (only those wired to the filter bar).
  // Pick Your Vibe → mood-based filter tags (separate from genre filters in the bar).
  const chipMap = {
    'Comedy Night': 'mood-comedy',
    'Something Intense': 'mood-intense',
    'Comfort Rewatch': 'mood-comfort',
    'Big Movie Night': 'mood-big',
    'Nostalgic Pick': 'mood-nostalgic',
    'Superhero Mood': 'mood-superhero',
    'Easy Background Watch': 'mood-easy',
    'Worth the Hype': 'mood-hype',
  };
  document.querySelectorAll('.genre-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const label = chip.textContent.trim();
      const tag = chipMap[label] || 'all';
      const onWatchlist = /watchlist\.html$/i.test(window.location.pathname);
      if (onWatchlist) {
        applyFilter({ tag, animate: true });
        const filterSection = document.getElementById('filter-section');
        if (filterSection) {
          window.scrollTo({
            top: filterSection.getBoundingClientRect().top + window.scrollY - 80,
            behavior: 'smooth',
          });
        }
      } else {
        window.location.href = `watchlist.html#filter=${tag}`;
      }
    });
  });

  /* ---------- 8. WATCHLIST FILTER + SEARCH ---------- */
  const filterBtns = document.querySelectorAll('.filter-btn');
  const cards = document.querySelectorAll('#watchlistGrid .pick-card');
  const countEl = document.getElementById('resultCount');
  const emptyState = document.getElementById('emptyState');
  const searchInput = document.getElementById('watchlistSearch');
  const watchlistGrid = document.getElementById('watchlistGrid');

  let activeTag = 'all';
  let activeQuery = '';

  // Re-fires the slide-up entrance animation on each currently visible card,
  // staggered by visible-position so middle-of-grid gaps don't break the cascade.
  function triggerFilterAnimation() {
    if (!watchlistGrid) return;
    cards.forEach((card) => card.classList.remove('is-entering'));
    // Force reflow so re-adding the class restarts the animation
    void watchlistGrid.offsetWidth;
    let i = 0;
    cards.forEach((card) => {
      if (card.classList.contains('is-hidden')) return;
      card.style.animationDelay = `${Math.min(i * 35, 200)}ms`;
      card.classList.add('is-entering');
      i++;
    });
  }

  // Combined filter: applies the active tag AND search query together.
  function applyFilter(opts = {}) {
    if (typeof opts === 'string') opts = { tag: opts };
    if (opts.tag !== undefined) activeTag = opts.tag;
    if (opts.query !== undefined) activeQuery = opts.query;
    const q = activeQuery.toLowerCase().trim();

    let visible = 0;
    cards.forEach((card) => {
      const tags = (card.dataset.tags || '').split(/\s+/);
      const titleEl = card.querySelector('.pick-title');
      const title = (titleEl ? titleEl.textContent : '').toLowerCase();
      const matchesTag = activeTag === 'all' || tags.includes(activeTag);
      const matchesQuery = !q || title.includes(q);
      const show = matchesTag && matchesQuery;
      card.classList.toggle('is-hidden', !show);
      if (show) visible++;
    });

    filterBtns.forEach((btn) =>
      btn.classList.toggle('active', btn.dataset.filter === activeTag)
    );

    if (countEl) {
      if (visible === 0) {
        countEl.textContent = '';
      } else if (activeTag === 'all' && !q) {
        countEl.textContent = `Showing all ${visible} picks`;
      } else {
        countEl.textContent = `Showing ${visible} ${visible === 1 ? 'pick' : 'picks'}`;
      }
    }

    if (emptyState) emptyState.hidden = visible > 0;

    if (opts.animate) triggerFilterAnimation();
  }

  if (filterBtns.length && cards.length) {
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () =>
        applyFilter({ tag: btn.dataset.filter, animate: true })
      );
    });

    if (searchInput) {
      // No animation on each keystroke — would feel laggy. Just snap-filter.
      searchInput.addEventListener('input', (e) => {
        applyFilter({ query: e.target.value });
      });
    }

    // Honor a deep-link from the home page (e.g. #filter=comedy) — no animation
    // on initial load; the scroll-reveal handles entrance.
    const hashMatch = window.location.hash.match(/^#filter=([a-z]+)/i);
    const initial = hashMatch ? hashMatch[1].toLowerCase() : 'all';
    applyFilter({ tag: initial });
  }

  /* ---------- 9. STAT COUNTERS (hero) ---------- */
  function animateCounter(el) {
    const target = parseFloat(el.dataset.count);
    if (Number.isNaN(target)) return;
    const suffix = el.dataset.suffix || '';
    const duration = 1400;
    const start = performance.now();
    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      const value = Math.floor(eased * target);
      el.textContent = value + suffix;
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = target + suffix;
    }
    requestAnimationFrame(tick);
  }

  const counterEls = document.querySelectorAll('.stat-num[data-count]');
  if ('IntersectionObserver' in window && counterEls.length) {
    const counterIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            counterIO.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.4 }
    );
    counterEls.forEach((el) => {
      // Show 0 immediately so the animation starts from 0 instead of the final value
      el.textContent = '0' + (el.dataset.suffix || '');
      counterIO.observe(el);
    });
  }

  /* ---------- 10. SCROLL PROGRESS BAR ---------- */
  const progressBar = document.createElement('div');
  progressBar.className = 'scroll-progress';
  progressBar.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(progressBar, document.body.firstChild);

  function updateScrollProgress() {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
    progressBar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
  }
  updateScrollProgress();
  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  window.addEventListener('resize', updateScrollProgress, { passive: true });
})();
