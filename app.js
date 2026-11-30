// Accessible mobile navigation.
function initMobileMenu() {
  const burger = document.querySelector('.burger');
  const nav = document.querySelector('.nav');
  const main = document.querySelector('main');
  const headerLinks = document.querySelectorAll('.header > a');
  const desktop = window.matchMedia('(min-width: 1001px)');
  if (!burger || !nav || !main) return;

  const isOpen = () => burger.getAttribute('aria-expanded') === 'true';
  const focusable = () => [...nav.querySelectorAll('a[href]'), burger];

  function setMenu(requestedOpen, restoreFocus = false) {
    const open = requestedOpen && !desktop.matches;
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
    nav.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    main.inert = open;
    document.querySelector("footer")?.toggleAttribute("inert", open);
    headerLinks.forEach(link => {
      link.inert = open;
    });
    if (open) focusable()[0].focus();
    else if (restoreFocus && !desktop.matches) burger.focus();
  }

  burger.addEventListener('click', () => setMenu(!isOpen(), true));
  nav.addEventListener('click', event => {
    if (isOpen() && event.target.closest('a[href]')) setMenu(false, true);
  });
  desktop.addEventListener('change', () => setMenu(false));
  document.addEventListener('keydown', event => {
    if (!isOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      setMenu(false, true);
    } else if (event.key === 'Tab') {
      const items = focusable();
      const index = items.indexOf(document.activeElement);
      const next = index < 0 ? (event.shiftKey ? items.length - 1 : 0)
        : (index + (event.shiftKey ? -1 : 1) + items.length) % items.length;
      event.preventDefault();
      items[next].focus();
    }
  });
}

initMobileMenu();

// Reusable native dialogs: data-modal-open points to a dialog ID.
function initModals() {
  let opener = null;
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-modal-open]');
    if (trigger) {
      const modal = document.getElementById(trigger.dataset.modalOpen);
      if (!(modal instanceof HTMLDialogElement) || modal.open) return;
      event.preventDefault();
      trigger.closest("dialog")?.close();
      opener = trigger;
      modal.showModal();
      document.body.classList.add('modal-open');
      return;
    }
    const close = event.target.closest('[data-modal-close]');
    if (close) close.closest('dialog')?.close();
    else if (event.target instanceof HTMLDialogElement) event.target.close();
  });
  document.querySelectorAll('dialog.modal').forEach(modal => {
    modal.addEventListener('close', () => {
      if (document.querySelector('dialog[open]')) return;
      document.body.classList.remove('modal-open');
      if (opener?.isConnected && !opener.closest('dialog:not([open])')) opener.focus();
      opener = null;
    });
  });
}
initModals();

// Reusable scroll-snap carousel; independent instances, no dependencies.
function initCarousels() {
  document.querySelectorAll('[data-carousel]').forEach(root => {
    const track = root.querySelector('.carousel__track');
    const slides = [...root.querySelectorAll('.carousel__slide')];
    const prev = root.querySelector('[data-carousel-prev]');
    const next = root.querySelector('[data-carousel-next]');
    if (!track || !slides.length) return;
    const mobile = matchMedia('(max-width: 680px)');
    const initial = mobile.matches && root.dataset.startMobile !== undefined ? root.dataset.startMobile : root.dataset.start;
    let active = Math.max(0, Math.min(Number(initial) || 0, slides.length - 1)), frame = 0;
    function render(index) {
      active = index;
      slides.forEach((slide, i) => slide.classList.toggle('is-active', i === index));
      if (prev) prev.disabled = index === 0;
      if (next) next.disabled = index === slides.length - 1;
    }
    function go(index, smooth = true) {
      index = Math.max(0, Math.min(slides.length - 1, index));
      const slide = slides[index];
      const delta = slide.getBoundingClientRect().left + slide.getBoundingClientRect().width / 2 - track.getBoundingClientRect().left - track.clientWidth / 2;
      track.scrollTo({left: track.scrollLeft + delta, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant'});
      render(index);
    }
    track.addEventListener('scroll', () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const middle = track.getBoundingClientRect().left + track.clientWidth / 2;
        let best = 0, distance = Infinity;
        slides.forEach((slide, i) => {
          const d = Math.abs(slide.getBoundingClientRect().left + slide.getBoundingClientRect().width / 2 - middle);
          if (d < distance) { best = i; distance = d; }
        });
        render(best);
      });
    }, {passive: true});
    prev?.addEventListener('click', () => go(active - 1));
    next?.addEventListener('click', () => go(active + 1));
    track.addEventListener('keydown', event => {
      if (event.target !== track || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
      event.preventDefault();
      go(event.key === 'Home' ? 0 : event.key === 'End' ? slides.length - 1 : active + (event.key === 'ArrowRight' ? 1 : -1));
    });
    go(active, false);
    new ResizeObserver(() => go(active, false)).observe(track);
  });
}
initCarousels();

// Reusable scroll reveal and timeline progress.
function initScrollReveal() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      if (!isIntersecting) return;
      target.setAttribute('data-visible', '');
      observer.unobserve(target);
    });
  }, {threshold: 0.12});
  document.querySelectorAll('[data-reveal]').forEach(item => {
    item.setAttribute('data-reveal-ready', '');
    observer.observe(item);
  });
  const timelines = [...document.querySelectorAll('[data-timeline]')];
  let frame = 0;
  function update() {
    frame = 0;
    timelines.forEach(timeline => {
      const rect = timeline.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (innerHeight * .72 - rect.top - 15) / Math.max(1, rect.height - 30)));
      timeline.style.setProperty('--progress', `${progress * 100}%`);
    });
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', schedule);
  update();
}
initScrollReveal();

// Shared booking forms — one endpoint, no credentials in browser.
function initBooking() {
  const forms = [...document.querySelectorAll('[data-booking-form]')];
  const modal = document.getElementById('thanks-modal');
  let busy = false;
  forms.forEach(form => form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    const status = form.querySelector('[data-form-status]');
    const endpoint = document.getElementById('booking').dataset.endpoint.trim();
    if (!endpoint) { status.textContent = 'Онлайн-запис ще налаштовується. Напишіть мені в Instagram або на email.'; return; }
    busy = true;
    forms.forEach(f => f.querySelector('[type=submit]').disabled = true);
    status.textContent = 'Надсилаємо заявку…';
    try {
      const response = await fetch(endpoint, {method:'POST',body:new URLSearchParams(new FormData(form)),redirect:'follow',credentials:'omit'});
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error('Delivery not confirmed');
      forms.forEach(f => { f.reset(); f.querySelector('[data-form-status]').textContent = ''; });
      form.closest('dialog')?.close();
      modal.showModal();
      document.body.classList.add('modal-open');
    } catch { status.textContent = 'Не вдалося підтвердити надсилання. Щоб уникнути повторної заявки, напишіть мені в Instagram або на email.'; }
    finally { busy = false; forms.forEach(f => f.querySelector('[type=submit]').disabled = false); }
  }));
}
initBooking();
