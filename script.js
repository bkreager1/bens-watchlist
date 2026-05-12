/* =========================================================
   Ben's Watchlist — script.js
   Modules:
     1. Footer year
     2. Mobile nav toggle
     3. Sticky header scroll state
     4. Scroll-reveal (reusable IntersectionObserver)
     5. Smooth scroll for in-page hash links
     6. Card interactions (mouse glow + optional modal trigger)
     7. Genre chip → watchlist filter
     8. Watchlist data load + render + filter + search
     9. Card detail modal
    10. Stat counters (hero)
    11. Scroll progress bar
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
  // Observer is created once; observeReveals() can be called any time new
  // .reveal elements appear (e.g. after the watchlist cards are rendered).
  let revealObserver = null;
  if ('IntersectionObserver' in window) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry, i) => {
          if (entry.isIntersecting) {
            const delay = Math.min(i * 60, 240);
            entry.target.style.transitionDelay = `${delay}ms`;
            entry.target.classList.add('in-view');
            revealObserver.unobserve(entry.target);
            // Clear the stagger delay after the reveal completes so later
            // state changes (e.g. filter toggles) don't inherit it.
            setTimeout(() => {
              entry.target.style.transitionDelay = '';
            }, 900);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
  }

  function observeReveals(elements) {
    if (!elements || !elements.length) return;
    if (revealObserver) {
      elements.forEach((el) => revealObserver.observe(el));
    } else {
      // Fallback: no IO support — just show them
      elements.forEach((el) => el.classList.add('in-view'));
    }
  }

  // Observe initial reveals (heroes, section heads, etc.)
  observeReveals(document.querySelectorAll('.reveal'));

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

  /* ---------- 6. CARD INTERACTIONS ---------- */
  // Attaches mouse-glow on all cards, plus an optional click/keyboard
  // handler that opens the modal (used on the watchlist).
  function attachCardInteractions(cardElements, options) {
    const opts = options || {};
    cardElements.forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * 100;
        const my = ((e.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty('--mx', `${mx}%`);
        card.style.setProperty('--my', `${my}%`);
      });

      if (opts.clickable) {
        card.addEventListener('click', () => openModalForCard(card));
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openModalForCard(card);
          }
        });
      }
    });
  }

  // Pre-existing cards (home page featured set) get mouse glow only.
  attachCardInteractions(document.querySelectorAll('.pick-card'));

  /* ---------- 7. GENRE CHIP → WATCHLIST FILTER ---------- */
  // Pick Your Vibe → mood-based filter tags.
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

  /* ---------- 8. WATCHLIST LOAD + RENDER + FILTER + SEARCH ---------- */
  const watchlistGrid = document.getElementById('watchlistGrid');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const countEl = document.getElementById('resultCount');
  const emptyState = document.getElementById('emptyState');
  const searchInput = document.getElementById('watchlistSearch');

  let watchlistData = [];
  let cards = []; // populated after render
  let activeTag = 'all';
  let activeQuery = '';

  // Render a numeric rating as HTML: a track of five outline stars with a
  // gold-filled overlay clipped to the correct width. 4.5 → 4½ filled stars.
  function renderStars(rating) {
    const pct = Math.max(0, Math.min(5, Number(rating) || 0)) * 20;
    return `<span class="stars" aria-hidden="true"><span class="stars-fill" style="width: ${pct}%"></span></span>`;
  }

  // Defensive HTML escape for any field interpolated into a template string.
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderCards(grid, data) {
    const html = data
      .map((card) => {
        const tagsAttr = escapeHtml(card.tags.join(' '));
        const badges = card.genres
          .map((g) => `<span class="badge">${escapeHtml(g)}</span>`)
          .join('');
        const stars = renderStars(card.rating);
        const ariaLabel = escapeHtml(
          `${card.title}, ${card.type}. Press Enter for details.`
        );
        return `
          <article class="pick-card reveal"
                   data-tags="${tagsAttr}"
                   data-id="${escapeHtml(card.id)}"
                   role="button"
                   tabindex="0"
                   aria-label="${ariaLabel}">
            <div class="pick-card-glow" aria-hidden="true"></div>
            <div class="pick-card-head">
              <span class="type-tag">${escapeHtml(card.type)}</span>
              <span class="rating" aria-label="Rated ${card.rating} out of 5">${stars}</span>
            </div>
            <h3 class="pick-title">${escapeHtml(card.title)}</h3>
            <div class="badges">${badges}</div>
            <p class="pick-desc">${escapeHtml(card.description)}</p>
            <div class="best-for">
              <span class="best-for-label">Best for</span>
              <span class="best-for-text">${escapeHtml(card.bestFor)}</span>
            </div>
          </article>
        `;
      })
      .join('');
    grid.innerHTML = html;
  }

  // Card click → modal. Looks up the card data by id and opens the modal.
  function openModalForCard(cardEl) {
    const id = cardEl.dataset.id;
    const cardData = watchlistData.find((c) => c.id === id);
    if (cardData) openModal(cardData, cardEl);
  }

  // Re-fires the slide-up entrance animation on each currently visible card,
  // staggered by visible-position so middle-of-grid gaps don't break the cascade.
  function triggerFilterAnimation() {
    if (!watchlistGrid || !cards.length) return;
    cards.forEach((card) => card.classList.remove('is-entering'));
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
  function applyFilter(opts) {
    opts = opts || {};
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

  async function loadAndInitWatchlist() {
    if (!watchlistGrid) return; // Not on the watchlist page

    try {
      const response = await fetch('watchlist.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      watchlistData = await response.json();
    } catch (err) {
      console.error('Failed to load watchlist:', err);
      watchlistGrid.innerHTML =
        '<p style="grid-column: 1 / -1; text-align: center; color: var(--text-muted); padding: 40px;">' +
        'Could not load the watchlist. Refresh to try again.</p>';
      return;
    }

    renderCards(watchlistGrid, watchlistData);
    cards = watchlistGrid.querySelectorAll('.pick-card');

    attachCardInteractions(cards, { clickable: true });
    observeReveals(cards);

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () =>
        applyFilter({ tag: btn.dataset.filter, animate: true })
      );
    });

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        applyFilter({ query: e.target.value });
      });
    }

    // Honor a deep-link from the home page (e.g. #filter=mood-comedy)
    const hashMatch = window.location.hash.match(/^#filter=([a-z-]+)/i);
    const initial = hashMatch ? hashMatch[1].toLowerCase() : 'all';
    applyFilter({ tag: initial });
  }

  loadAndInitWatchlist();

  /* ---------- 9. CARD DETAIL MODAL ---------- */
  const modal = document.getElementById('cardModal');
  let lastFocusedCard = null;

  function setModalText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function openModal(cardData, triggeringEl) {
    if (!modal) return;
    lastFocusedCard = triggeringEl || null;

    setModalText('modalType', cardData.type);
    const ratingEl = document.getElementById('modalRating');
    if (ratingEl) {
      ratingEl.innerHTML = renderStars(cardData.rating);
      ratingEl.setAttribute('aria-label', `Rated ${cardData.rating} out of 5`);
    }
    setModalText('modalTitle', cardData.title);
    setModalText(
      'modalMeta',
      cardData.creator
        ? `${cardData.year} · ${cardData.creator}`
        : `${cardData.year}`
    );
    const badgesEl = document.getElementById('modalBadges');
    if (badgesEl) {
      badgesEl.innerHTML = cardData.genres
        .map((g) => `<span class="badge">${escapeHtml(g)}</span>`)
        .join('');
    }
    setModalText('modalReview', cardData.longReview || cardData.description);
    setModalText('modalBestFor', cardData.bestFor);

    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    // Reset panel scroll position so each open starts at the top
    const panel = modal.querySelector('.modal-panel');
    if (panel) panel.scrollTop = 0;

    const closeBtn = modal.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    if (lastFocusedCard) {
      lastFocusedCard.focus();
      lastFocusedCard = null;
    }
  }

  if (modal) {
    modal.querySelectorAll('[data-modal-close]').forEach((el) => {
      el.addEventListener('click', closeModal);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });
    // Simple focus trap: with only the close button focusable inside the
    // modal, Tab/Shift+Tab keeps focus on it.
    modal.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusable = modal.querySelectorAll(
        'button:not([tabindex="-1"]):not([disabled])'
      );
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  /* ---------- 10. STAT COUNTERS (hero) ---------- */
  function animateCounter(el) {
    const target = parseFloat(el.dataset.count);
    if (Number.isNaN(target)) return;
    const suffix = el.dataset.suffix || '';
    const duration = 1400;
    const start = performance.now();
    function tick(now) {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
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
      el.textContent = '0' + (el.dataset.suffix || '');
      counterIO.observe(el);
    });
  }

  /* ---------- 11. SCROLL PROGRESS BAR ---------- */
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
