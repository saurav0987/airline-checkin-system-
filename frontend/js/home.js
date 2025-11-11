// frontend/js/home.js
const API_URL = 'http://localhost:3000/api';

document.addEventListener('DOMContentLoaded', () => {
  setupThemeToggle();
  setupSlider();
  setupRevealOnScroll();
  setupTiltCards();
  setupFAQ();
  setupLiveSnapshot();
});

/* ========== Theme Toggle ========== */
function setupThemeToggle() {
  const btn = document.getElementById('themeToggle');
  if (!btn) return;

  const saved = localStorage.getItem('theme') || 'light';
  if (saved === 'dark') document.body.classList.add('dark');
  btn.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';

  btn.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    const dark = document.body.classList.contains('dark');
    localStorage.setItem('theme', dark ? 'dark' : 'light');
    btn.textContent = dark ? '☀️' : '🌙';
  });
}

/* ========== Slider ========== */
function setupSlider() {
  const slider = document.getElementById('heroSlider');
  if (!slider) return;

  const slides = Array.from(slider.querySelectorAll('.slide'));
  if (slides.length === 0) return;

  let prevBtn = slider.querySelector('.prev');
  let nextBtn = slider.querySelector('.next');
  let dotsContainer = slider.querySelector('.dots');

  // Create if missing
  if (!prevBtn) {
    prevBtn = document.createElement('button');
    prevBtn.className = 'nav prev';
    prevBtn.setAttribute('aria-label', 'Previous slide');
    prevBtn.textContent = '‹';
    slider.appendChild(prevBtn);
  }
  if (!nextBtn) {
    nextBtn = document.createElement('button');
    nextBtn.className = 'nav next';
    nextBtn.setAttribute('aria-label', 'Next slide');
    nextBtn.textContent = '›';
    slider.appendChild(nextBtn);
  }
  if (!dotsContainer) {
    dotsContainer = document.createElement('div');
    dotsContainer.className = 'dots';
    dotsContainer.setAttribute('aria-label', 'Slider pagination');
    slider.appendChild(dotsContainer);
  }

  // Build dots
  dotsContainer.innerHTML = '';
  slides.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'dot' + (i === 0 ? ' active' : '');
    dot.setAttribute('aria-label', `Go to slide ${i + 1}`);
    dot.addEventListener('click', () => goTo(i, true));
    dotsContainer.appendChild(dot);
  });

  const dots = Array.from(dotsContainer.querySelectorAll('.dot'));
  let current = 0;
  const intervalMs = 5000;
  let timer = null;

  function updateUI() {
    slides.forEach((s, i) => s.classList.toggle('active', i === current));
    dots.forEach((d, i) => d.classList.toggle('active', i === current));
  }

  function goTo(index, userAction = false) {
    current = (index + slides.length) % slides.length;
    updateUI();
    if (userAction) startAuto();
  }

  function next() { goTo(current + 1); }
  function prev() { goTo(current - 1); }

  function startAuto() {
    stopAuto();
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) timer = setInterval(next, intervalMs);
  }
  function stopAuto() { if (timer) clearInterval(timer); timer = null; }

  nextBtn.addEventListener('click', next);
  prevBtn.addEventListener('click', prev);
  slider.addEventListener('mouseenter', stopAuto);
  slider.addEventListener('mouseleave', startAuto);

  // Touch swipe
  let startX = 0;
  slider.addEventListener('touchstart', e => { startX = e.touches[0].clientX; stopAuto(); }, { passive: true });
  slider.addEventListener('touchend', e => {
    const endX = e.changedTouches[0].clientX;
    const diff = endX - startX;
    if (Math.abs(diff) > 40) diff < 0 ? next() : prev();
    startAuto();
  });

  // Init
  goTo(0);
  startAuto();
}

/* ========== Reveal on Scroll ========== */
function setupRevealOnScroll() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;

  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('is-visible');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.15 });

  els.forEach(el => io.observe(el));
}

/* ========== Tilt Cards (micro interaction) ========== */
function setupTiltCards() {
  const cards = document.querySelectorAll('.tilt');
  cards.forEach(card => {
    card.dataset.tiltActive = 'true';
    card.addEventListener('mousemove', e => {
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const rx = -((y / r.height) - 0.5) * 8;
      const ry = ((x / r.width) - 0.5) * 8;
      card.style.transform = `perspective(600px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-2px)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = 'perspective(600px) rotateX(0deg) rotateY(0deg) translateY(0)';
    });
  });
}

/* ========== FAQ Accordion ========== */
function setupFAQ() {
  document.querySelectorAll('.faq-item .faq-question').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      item.classList.toggle('open');
    });
  });
}

/* ========== Live Snapshot (API) ========== */
function setupLiveSnapshot() {
  const queueEl = document.getElementById('liveQueueCount');
  const passEl = document.getElementById('livePassCount');
  const bar = document.getElementById('queueProgressBar');
  const capLabel = document.getElementById('queueCapLabel');
  const updatedAt = document.getElementById('liveUpdatedAt');
  const refreshBtn = document.getElementById('refreshLive');
  const autoBtn = document.getElementById('toggleAutoRefresh');

  if (!queueEl || !passEl) return;

  const CAP = 20;
  let autoTimer = null;
  const INTERVAL = 10000;

  function countTo(el, end, duration = 800) {
    const start = parseInt(el.textContent.replace(/[^\d]/g, ''), 10) || 0;
    const startTime = performance.now();
    function tick(now) {
      const p = Math.min((now - startTime) / duration, 1);
      const val = Math.round(start + (end - start) * p);
      el.textContent = val.toString();
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  async function update() {
    try {
      const [qRes, pRes] = await Promise.all([
        fetch(`${API_URL}/queue/status`),
        fetch(`${API_URL}/boarding-pass/all`)
      ]);
      const qData = await qRes.json();
      const pData = await pRes.json();

      const q = qData.queueSize ?? 0;
      const passes = pData.totalPasses ?? 0;

      countTo(queueEl, q);
      countTo(passEl, passes);

      const pct = Math.max(0, Math.min(1, q / CAP));
      bar.style.width = `${pct * 100}%`;
      capLabel.textContent = `${q} / ${CAP}`;
      updatedAt.textContent = new Date().toLocaleTimeString();
    } catch (err) {
      console.warn('Live update failed:', err.message);
    }
  }

  function startAuto() {
    stopAuto();
    autoTimer = setInterval(update, INTERVAL);
    autoBtn.dataset.enabled = 'true';
    autoBtn.textContent = '▶️ Auto: On';
    autoBtn.classList.add('active');
  }
  function stopAuto() {
    if (autoTimer) clearInterval(autoTimer);
    autoTimer = null;
    autoBtn.dataset.enabled = 'false';
    autoBtn.textContent = '⏸️ Auto: Off';
    autoBtn.classList.remove('active');
  }

  refreshBtn?.addEventListener('click', update);
  autoBtn?.addEventListener('click', () => {
    const enabled = autoBtn.dataset.enabled === 'true';
    if (enabled) stopAuto(); else startAuto();
  });

  // Initial
  update();
  startAuto();
}