(() => {
  'use strict';
  const one = (selector, scope = document) => scope.querySelector(selector);
  const all = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const base = new URL('./', document.currentScript.src);

  const toggle = one('.menu-toggle');
  const mobileMenu = one('#mobile-menu');
  function setMenu(open, returnFocus = false) {
    mobileMenu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    if (returnFocus) toggle.focus();
  }
  toggle.addEventListener('click', () => setMenu(mobileMenu.hidden));
  mobileMenu.addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !mobileMenu.hidden) setMenu(false, true);
  });
  document.addEventListener('click', event => {
    if (!mobileMenu.hidden && !event.target.closest('.mast')) setMenu(false);
  });
  one('.contact-btn').addEventListener('click', () => setMenu(false));
  window.matchMedia('(min-width:821px)').addEventListener('change', event => {
    if (event.matches) setMenu(false);
  });

  function track(node, variableX, variableY, distance) {
    let frame = 0;
    let px = 0, py = 0;
    function paint() {
      node.style.setProperty(variableX, px.toFixed(2) + 'px');
      node.style.setProperty(variableY, py.toFixed(2) + 'px');
      frame = 0;
    }
    node.addEventListener('pointermove', event => {
      if (!fine.matches || reduced.matches || event.pointerType === 'touch') return;
      const box = node.getBoundingClientRect();
      px = Math.max(-1, Math.min(1, (event.clientX - box.left) / box.width * 2 - 1)) * distance;
      py = Math.max(-1, Math.min(1, (event.clientY - box.top) / box.height * 2 - 1)) * distance;
      if (!frame) frame = requestAnimationFrame(paint);
    });
    const reset = () => {
      cancelAnimationFrame(frame);
      px = py = 0;
      paint();
    };
    node.addEventListener('pointerleave', reset);
    reduced.addEventListener('change', reset);
  }
  track(one('.contact-btn'), '--mag-x', '--mag-y', 3);
  all('.project-card').forEach(card => track(card, '--px', '--py', 3));
  all('.contact-copy, .config-result').forEach(node => track(node, '--px', '--py', 18));

  const heroClock = one('#hero-clock');
  if (heroClock) {
    import(new URL('clock.mjs?v=5a2fb113985', base)).then(({ mountScene }) => {
      const cleanup = mountScene(heroClock, {});
      heroClock.classList.add('is-ready');
      window.addEventListener('pagehide', event => {
        if (!event.persisted && typeof cleanup === 'function') cleanup();
      }, { once: true });
    }).catch(() => { heroClock.classList.remove('is-ready'); });
    const time = one('[data-msk]');
    const format = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    let handle, onScreen = true;
    function displayTime() {
      clearTimeout(handle);
      if (document.hidden || !onScreen) return;
      const now = new Date();
      const value = format.format(now);
      time.textContent = value;
      time.dateTime = value + '+03:00';
      handle = setTimeout(displayTime, 1010 - now.getMilliseconds());
    }
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; displayTime(); }).observe(time);
    document.addEventListener('visibilitychange', displayTime);
    displayTime();
  }

  const story = one('.system');
  if (story) {
    const layers = ['.sys-station', '.sys-shell', '.sys-front', '.sys-hall'].map(sel => one(sel, story));
    const wire = one('.sys-wire', story);
    const steps = all('.system-phases li', story);
    const clamp = value => Math.max(0, Math.min(1, value));
    let visible = false, pending = 0;
    const draw = () => {
      pending = 0;
      const rect = story.getBoundingClientRect();
      const p = reduced.matches ? 1 : clamp((innerHeight - rect.top) / (rect.height * .76 + innerHeight * .34));
      const station = clamp(p / .43), assembly = clamp((p - .1) / .67), link = clamp((p - .20) / .52);
      const front = clamp((p - .38) / .48), hall = clamp((p - .49) / .46);
      layers[0].style.transform = 'translate(' + ((1 - station) * -37) + 'px,' + ((1 - station) * 10) + 'px)';
      layers[1].style.transform = 'translateY(' + ((1 - assembly) * 22) + 'px)';
      layers[2].style.transform = 'translate(' + ((1 - front) * 38) + 'px,' + ((1 - front) * -52) + 'px) scale(' + (1.28 - .28 * front) + ')';
      layers[3].style.transform = 'translate(' + ((1 - hall) * -40) + 'px,' + ((1 - hall) * 28) + 'px)';
      wire.style.strokeDasharray = '1';
      wire.style.strokeDashoffset = String(1 - link);
      steps.forEach((li,i) => li.classList.toggle('active', p >= [0, .39, .73][i]));
    };
    const schedule = () => { if (visible && !pending) pending = requestAnimationFrame(draw); };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; schedule(); }, { rootMargin: '60px' }).observe(story);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    reduced.addEventListener('change', draw);
    draw();
  }

  const request = one('#request-form');
  const success = one('#request-success');
  const text = one('#enquiry');
  let lastSpecification = '';
  function showForm() {
    success.hidden = true;
    request.hidden = false;
  }
  if (request) {
    const suggested = new URLSearchParams(location.search).get('item');
    if (suggested) text.value = 'Интересует ' + suggested.slice(0, 220) + '.';
    const name = request.elements.namedItem('name');
    for (const field of [name, text]) {
      field.addEventListener('input', () => field.setCustomValidity(''));
    }
    request.addEventListener('submit', event => {
      event.preventDefault();
      for (const field of [name, text]) field.setCustomValidity(field.value.trim() ? '' : 'Заполните это поле.');
      if (!request.reportValidity()) return;
      one('#success-summary').textContent = text.value.trim();
      request.hidden = true;
      success.hidden = false;
      one('h3', success).focus();
    });
    one('#request-again').addEventListener('click', () => {
      request.reset();
      lastSpecification = '';
      one('#form-feedback').textContent = '';
      one('#success-summary').textContent = '';
      for (const field of [name, text]) field.setCustomValidity('');
      showForm();
      name.focus();
    });
  }

  const config = one('#config');
  if (config) {
    const range = one('#diameter-range'), field = one('#diameter'), error = one('#diameter-error');
    const transfer = one('#transfer'), out = one('#spec-summary');
    const arts = one('.config-art');
    const special = one('[name=light][value=marks]',config);
    const title = one('#spec-title');
    const lighting = { none:'Без подсветки', outer:'Наружная подсветка', inner:'Внутренняя подсветка циферблата', marks:'Внутренняя подсветка знаков и стрелок' };
    const chimes = { none:'Без боя', sound:'Электронная имитация боя курантов', bells:'Бой реальных колоколов' };
    const formatted = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 10 });
    const val = name => config.elements.namedItem(name).value;
    let summary = '';
    function update() {
      const raw = field.value.trim();
      const diameter = /^\d+(?:[.,]\d+)?$/.test(raw) ? Number(raw.replace(',', '.')) : NaN;
      const valid = Number.isFinite(diameter) && diameter >= .5 && diameter <= 10;
      field.setAttribute('aria-invalid', String(!valid));
      error.hidden = valid;
      transfer.disabled = !valid;
      if (!valid) {
        title.textContent = 'Проверьте диаметр';
        out.textContent = 'Для подбора нужен диаметр от 0,5 до 10 м.';
        one('#spec-material').textContent = '';
        summary = '';
        return;
      }
      range.value = String(diameter);
      range.setAttribute('aria-valuetext', formatted.format(diameter) + ' м');
      const corrected = special.checked && diameter <= 2;
      if (corrected) one('[name=light][value=inner]', config).checked = true;
      special.disabled = diameter <= 2;
      const size = formatted.format(diameter), sides = Number(val('sides')), building = val('building');
      const sideText = sides === 1 ? '1 сторона' : sides + ' стороны';
      const light = val('light'), chime = val('chime');
      title.textContent = building + ' · Ø ' + size + ' м';
      out.textContent = [sideText, lighting[light], chimes[chime]].join('. ') + '.';
      const material = diameter > 1 ? 'При диаметре свыше 1 м часы выполняют без стекла.' : 'Для корпуса предусмотрены сплавы алюминия, латунь и акриловое стекло.';
      one('#spec-material').textContent = (corrected ? 'Для этого диаметра выбрана подсветка циферблата. ' : '') + material;
      arts.style.setProperty('--dial-scale', String(.54 + Math.sqrt(diameter / 10) * .9));
      arts.classList.toggle('lit', light !== 'none');
      arts.classList.toggle('marks-on', light === 'marks');
      summary = 'Фасадные стрелочные часы. Объект — ' + building.toLowerCase() + '. Диаметр циферблата — ' + size + ' м. ' + sideText + '. ' + lighting[light] + '. ' + chimes[chime] + '.';
    }
    range.addEventListener('input', () => { field.value = formatted.format(Number(range.value)); update(); });
    field.addEventListener('input', update);
    field.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); update(); }
    });
    config.addEventListener('change', update);
    config.addEventListener('submit', event => event.preventDefault());
    one('#config-reset').addEventListener('click', () => {
      config.reset(); field.value = '2'; update();
      one('#spec-title').textContent = 'Вокзал · Ø 2 м';
    });
    transfer.addEventListener('click', () => {
      if (!summary) return;
      showForm();
      let notes = text.value.trim();
      if (lastSpecification && notes.includes(lastSpecification)) notes = notes.replace(lastSpecification, '').trim();
      text.value = [summary, notes].filter(Boolean).join('\n\n');
      lastSpecification = summary;
      text.setCustomValidity('');
      one('#form-feedback').textContent = 'Параметры перенесены. Текст заявки можно изменить.';
      location.hash = 'request';
      request.elements.namedItem('name').focus({ preventScroll:true });
      one('#request').scrollIntoView({ block:'start' });
    });
    update();
  }

  const dialog = one('#gallery-dialog');
  const photos = all('[data-photo]');
  if (dialog && photos.length) {
    let active = 0, opener;
    const picture = one('figure img', dialog);
    const caption = one('figcaption', dialog);
    const prev = one('.photo-prev', dialog), next = one('.photo-next', dialog);
    const unique = photos.filter((p, i, allPhotos) => allPhotos.findIndex(o => o.href === p.href) === i);
    const show = i => {
      active = (i + unique.length) % unique.length;
      const link = unique[active];
      picture.src = link.href;
      picture.alt = link.dataset.caption;
      caption.textContent = link.dataset.caption;
      one('#gallery-counter').textContent = (active + 1) + ' из ' + unique.length;
      prev.hidden = next.hidden = unique.length < 2;
    };
    for (const p of photos) p.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || !dialog.showModal) return;
      event.preventDefault(); opener = p;
      show(unique.findIndex(o => o.href === p.href)); dialog.showModal(); one('.dialog-close', dialog).focus();
    });
    one('.dialog-close', dialog).addEventListener('click', () => dialog.close());
    prev.addEventListener('click', () => show(active - 1));
    next.addEventListener('click', () => show(active + 1));
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') { event.preventDefault(); show(active - 1); }
      if (event.key === 'ArrowRight') { event.preventDefault(); show(active + 1); }
    });
    dialog.addEventListener('close', () => { if (opener) opener.focus({preventScroll:true}); });
  }
})();
