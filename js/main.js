document.addEventListener('DOMContentLoaded', () => {
  initFaq();
  initThemeToggle();
  initPhoneMask();
  initForm();
  initRegisterForm();
  initSmoothScroll();
  initScrollReveal();
  initTrainerPage();
});

async function initTrainerPage() {
  const { initTrainerSession, switchView } = await import('./trainer-app.js');
  await initTrainerSession();

  document.getElementById('buyDeckNavBtn')?.addEventListener('click', () => {
    if (!localStorage.getItem('fitcoach_token')) {
      document.getElementById('register')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    switchView('deck');
  });
}

function initFaq() {
  document.querySelectorAll('.faq__question').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq__item');
      const wasOpen = item.classList.contains('faq__item--open');

      document.querySelectorAll('.faq__item').forEach(i => i.classList.remove('faq__item--open'));

      if (!wasOpen) item.classList.add('faq__item--open');
    });
  });
}

function initThemeToggle() {
  const saved = localStorage.getItem('ecoklin-mode');

  const apply = (mode) => {
    document.documentElement.setAttribute('data-mode', mode);
    const icon = mode === 'dark' ? '☀️' : '🌙';
    document.querySelectorAll('.theme-toggle').forEach((btn) => { btn.textContent = icon; });
  };

  if (saved) apply(saved);

  document.querySelectorAll('.theme-toggle').forEach((toggle) => {
    toggle.addEventListener('click', () => {
      const html = document.documentElement;
      const isDark = html.getAttribute('data-mode') === 'dark';
      const next = isDark ? 'light' : 'dark';
      apply(next);
      localStorage.setItem('ecoklin-mode', next);
    });
  });
}

function initPhoneMask() {
  const phone = document.getElementById('phone');
  if (!phone) return;

  phone.addEventListener('input', (e) => {
    let digits = e.target.value.replace(/\D/g, '');
    if (digits.startsWith('8')) digits = '7' + digits.slice(1);
    if (!digits.startsWith('7') && digits.length) digits = '7' + digits;

    let formatted = '';
    if (digits.length > 0) formatted = '+7';
    if (digits.length > 1) formatted += ' (' + digits.slice(1, 4);
    if (digits.length >= 4) formatted += ') ' + digits.slice(4, 7);
    if (digits.length >= 7) formatted += '-' + digits.slice(7, 9);
    if (digits.length >= 9) formatted += '-' + digits.slice(9, 11);

    e.target.value = formatted;
  });
}

function initForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    alert('Заявка отправлена! Менеджер свяжется с вами в ближайшее время.');
    form.reset();
  });
}

function initRegisterForm() {
  const form = document.getElementById('registerForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    try {
      const { authApi, setToken } = await import('./api.js');
      const { initTrainerSession, switchView } = await import('./trainer-app.js');
      const fd = new FormData(form);
      const { token } = await authApi.register({
        firstName: fd.get('firstName'),
        lastName: fd.get('lastName') || undefined,
        email: fd.get('email'),
        password: fd.get('password'),
        specialization: fd.get('spec') || undefined,
      });
      setToken(token);
      await initTrainerSession();
      switchView('landing');
      form.reset();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const fields = err.data?.fields;
      const details = fields
        ? Object.entries(fields).map(([k, v]) => `${k}: ${v?.join(', ')}`).join('\n')
        : '';
      alert([err.data?.error || err.message || 'Ошибка регистрации', details].filter(Boolean).join('\n\n'));
    }
  });
}

function initSmoothScroll() {
  const header = document.querySelector('.header');
  const offset = () => (header?.offsetHeight ?? 72) + 16;

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const hash = link.getAttribute('href');
      if (!hash || hash === '#') return;

      const target = document.querySelector(hash);
      if (!target) return;

      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - offset();

      window.scrollTo({ top, behavior: 'smooth' });
      history.pushState(null, '', hash);
    });
  });
}

function initScrollReveal() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const staggerGroups = [
    { selector: '.hero__grid', variant: 'left-right' },
    { selector: '.hero__visual', items: '.float-card', step: 0.12, scale: true },
    { selector: '.stats', step: 0.1 },
    { selector: '.services-grid', step: 0.08, scale: true },
    { selector: '.objects-grid', step: 0.06, scale: true },
    { selector: '.steps', step: 0.1 },
    { selector: '.advantages-grid', step: 0.08 },
    { selector: '.faq', items: '.faq__item', step: 0.07 },
    { selector: '.footer__grid', step: 0.08 },
  ];

  const singles = [
    { selector: '.tabs', variant: 'scale' },
    { selector: '.section__label' },
    { selector: '.section__title' },
    { selector: '.section__desc' },
    { selector: '.app-preview', variant: 'scale' },
    { selector: '.coming-soon', variant: 'scale' },
    { selector: '.pricing-card' },
    { selector: '.form-box', variant: 'right' },
    { selector: '.footer__bottom' },
    { selector: '.hero__photo', variant: 'right' },
  ];

  staggerGroups.forEach(({ selector, variant, step = 0.08, scale, items }) => {
    document.querySelectorAll(selector).forEach((container) => {
      const nodes = items
        ? container.querySelectorAll(items)
        : container.querySelectorAll(':scope > *');

      nodes.forEach((node, index) => {
        markReveal(node, {
          delay: index * step,
          variant: variant === 'left-right'
            ? (index % 2 === 0 ? 'left' : 'right')
            : scale ? 'scale' : undefined,
        });
      });
    });
  });

  singles.forEach(({ selector, variant }) => {
    document.querySelectorAll(selector).forEach((node) => {
      markReveal(node, { variant });
    });
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -48px 0px' }
  );

  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
}

function markReveal(el, { delay = 0, variant } = {}) {
  el.classList.add('reveal');
  if (variant === 'scale') el.classList.add('reveal--scale');
  if (variant === 'left') el.classList.add('reveal--left');
  if (variant === 'right') el.classList.add('reveal--right');
  if (delay) el.style.setProperty('--reveal-delay', `${delay}s`);
}
