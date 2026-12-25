// The Assist — site behaviour. Every section renders and reads without this file.
(() => {
  document.documentElement.classList.add('js');
  const reducedQ = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = reducedQ.matches;

  // ---- Menu: a modal dialog (focus moves in, is trapped, and returns to the button) ----
  const menu = document.getElementById('menu');
  const opener = document.querySelector('[data-nav-toggle]');
  const closer = document.querySelector('[data-menu-close]');
  const main = document.getElementById('main');
  const focusables = () => [...menu.querySelectorAll('a[href], button:not([disabled])')];
  const setMenu = (open) => {
    opener.setAttribute('aria-expanded', String(open));
    if (open) {
      menu.hidden = false;
      requestAnimationFrame(() => { menu.dataset.open = 'true'; });
      document.documentElement.style.overflow = 'hidden';
      main.inert = true; document.querySelector('footer').inert = true;
      setTimeout(() => menu.querySelector('nav a').focus(), reduced ? 0 : 120);
    } else {
      menu.dataset.open = 'false';
      document.documentElement.style.overflow = '';
      main.inert = false; document.querySelector('footer').inert = false;
      setTimeout(() => { if (menu.dataset.open !== 'true') menu.hidden = true; }, reduced ? 0 : 700);
      opener.focus({ preventScroll: true });
    }
  };
  opener.addEventListener('click', () => setMenu(opener.getAttribute('aria-expanded') !== 'true'));
  closer.addEventListener('click', () => setMenu(false));
  menu.addEventListener('click', (e) => { if (e.target.closest('nav a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (menu.dataset.open !== 'true') return;
    if (e.key === 'Escape') { e.preventDefault(); setMenu(false); return; }
    if (e.key === 'Tab') {
      const f = focusables(); const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // ---- Booking form: sends to Marcus's inbox through the Cloudflare form Worker (form.themarcuservin.com) ----
  const form = document.querySelector('[data-booking-form]');
  if (form) {
    const out = form.querySelector('[data-form-status]');
    const btn = form.querySelector('button[type="submit"]');
    const sitekey = form.dataset.sitekey || '';
    const connected = sitekey && !sitekey.startsWith('TURNSTILE_');
    // Turnstile loads only once the form is connected, and only when the visitor nears the form
    const check = form.querySelector('[data-turnstile]');
    let widget = null;
    const loadCheck = () => {
      if (!connected || !check || window.__tsLoading) return;
      window.__tsLoading = true;
      window.__tsReady = () => { widget = window.turnstile.render(check, { sitekey, theme: 'dark', appearance: 'interaction-only' }); };
      const sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__tsReady';
      sc.async = true; document.head.appendChild(sc);
    };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { loadCheck(); io.disconnect(); } }, { rootMargin: '600px' });
      io.observe(form);
    } else loadCheck();
    form.addEventListener('focusin', loadCheck, { once: true });
    const fallback = 'You can also reach Marcus on <a href="https://www.instagram.com/themarcuservin" rel="noopener" target="_blank">Instagram</a> or <a href="https://www.linkedin.com/in/marcuservin/" rel="noopener" target="_blank">LinkedIn</a>.';
    const show = (state, html, kind = '') => { out.dataset.state = state; out.dataset.kind = kind; out.innerHTML = html; };
    // Each required field carries its own message, shown in words right under it and linked for screen readers
    const fixMsg = (n) => (n === 1 ? 'One field needs a fix before this can go to Marcus.' : `${n} fields need a fix before this can go to Marcus.`);
    const errMsg = (el) => (el.validity.valueMissing ? el.dataset.err : el.dataset.errFormat || el.dataset.err);
    const setErr = (el, msg) => {
      const p = document.getElementById(el.id + '-err');
      if (msg) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', p.id); p.textContent = msg; p.hidden = false; }
      else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); p.textContent = ''; p.hidden = true; }
    };
    form.addEventListener('input', (e) => {
      const el = e.target;
      if (el.hasAttribute('aria-invalid')) setErr(el, el.checkValidity() ? null : errMsg(el));
      // the summary counts what is still wrong, and goes once nothing is
      if (out.dataset.kind === 'invalid') {
        const left = form.querySelectorAll('[aria-invalid]').length;
        if (!left) show('', ''); else show('error', fixMsg(left), 'invalid');
      }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fields = [...form.querySelectorAll('[data-err]')];
      const invalid = fields.filter((el) => !el.checkValidity());
      fields.forEach((el) => setErr(el, invalid.includes(el) ? errMsg(el) : null));
      if (invalid.length) {
        invalid[0].focus();
        show('error', fixMsg(invalid.length), 'invalid');
        return;
      }
      if (!connected) { show('error', 'The booking form isn\u2019t connected yet, so nothing was sent. ' + fallback); return; }
      btn.disabled = true; show('sending', 'Sending\u2026');
      try {
        // several "Interested in" picks go to Marcus as one line, e.g. "Color Analysis, The Outlet Pass"
        const body = new FormData(form);
        const picks = body.getAll('interested_in');
        body.delete('interested_in');
        if (picks.length) body.set('interested_in', picks.join(', '));
        if (!body.get('cf-turnstile-response')) throw new Error('check');
        const res = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) throw new Error(data.message || res.status);
        const first = form.elements.namedItem('first_name').value.trim();
        form.reset();
        show('ok', `Thanks${first ? ', ' + first.replace(/[<>&]/g, '') : ''}. Your request is on its way to Marcus, and he'll be in touch soon.`);
      } catch {
        show('error', 'Something went wrong and your message wasn\u2019t sent. Please try again in a moment. ' + fallback);
      } finally {
        btn.disabled = false;
        if (widget !== null && window.turnstile) window.turnstile.reset(widget);
      }
    });
  }

  // "Interested in": a button opens the list of checkboxes and shows what is picked
  const multi = document.querySelector('[data-multi]');
  const multiBtn = multi && multi.querySelector('.multi__btn');
  const multiList = multi && multi.querySelector('[data-multi-list]');
  const multiBoxes = multi ? [...multiList.querySelectorAll('input[type="checkbox"]')] : [];
  const multiSum = () => {
    const val = multi.querySelector('[data-multi-value]');
    const on = multiBoxes.filter((x) => x.checked).map((x) => x.value);
    val.textContent = on.length ? on.join(', ') : 'Choose any that apply';
    val.classList.toggle('is-empty', !on.length);
  };
  const multiOpen = (open) => { multiList.hidden = !open; multiBtn.setAttribute('aria-expanded', String(open)); };
  if (multi) {
    multiBtn.hidden = false;
    multiOpen(false);
    multiSum();
    multiBtn.addEventListener('click', () => multiOpen(multiList.hidden));
    multiList.addEventListener('change', multiSum);
    multi.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !multiList.hidden) { multiOpen(false); multiBtn.focus(); } });
    multi.addEventListener('focusout', (e) => { if (e.relatedTarget && !multi.contains(e.relatedTarget)) multiOpen(false); });
    document.addEventListener('click', (e) => { if (!multi.contains(e.target)) multiOpen(false); });
    if (form) form.addEventListener('reset', () => setTimeout(multiSum));
  }

  // "Book this play" ticks that package in the form
  document.querySelectorAll('[data-play]').forEach((a) => a.addEventListener('click', () => {
    const box = multiBoxes.find((x) => x.value === a.dataset.play);
    if (!box) return;
    box.checked = true;
    multiSum();
    // once the page has scrolled to the form, focus the choice so it is seen (and announced) as picked
    setTimeout(() => multiBtn.focus({ preventScroll: true }), reduced ? 0 : 650);
  }));

  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  // Pixel widths of the 800px-long-edge copies, so swapped photos keep a phone-sized source
  const small = { 'hl-jamari-ba1': 600, 'hl-jamari-ba2': 600, 'hl-sarah-1': 600, 'hl-sarah-2': 600, 'hl-shawn': 600, 'hl-michael': 600, 'hl-cristina': 600, 'hl-richard': 600, 'hl-zach': 600, 'cream-bw': 800, 'black-suit': 800, 'city': 600 };
  const srcsetFor = (src, w) => {
    const m = src.match(/img\/([a-z0-9-]+)-(1600|1200)\.webp$/);
    if (!m || !small[m[1]]) return '';
    return `${src.replace(`-${m[2]}.`, m[2] === '1600' ? '-800.' : '-600.')} ${small[m[1]]}w, ${src} ${w}w`;
  };


  // Plays: each list shows three items, and "See more" drops down the rest.
  // One play open at a time: opening one closes any other.
  const moreBtns = [...document.querySelectorAll('[data-more]')];
  const setMore = (btn, open) => {
    btn.setAttribute('aria-expanded', String(open));
    btn.querySelector('[data-more-label]').textContent = open ? 'See less' : 'See more';
    btn.closest('.panel__included').classList.toggle('is-collapsed', !open);
  };
  moreBtns.forEach((btn) => {
    if (btn.closest('.panel__included').querySelectorAll('li').length <= 3) return;
    btn.hidden = false;
    setMore(btn, false);
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      // Closing a play above this one would pull the page up; keep the clicked button where it was
      const before = btn.getBoundingClientRect().top;
      moreBtns.forEach((b) => { if (!b.hidden && b !== btn) setMore(b, false); });
      setMore(btn, open);
      const shift = btn.getBoundingClientRect().top - before;
      if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: 'instant' });
    });
  });

  // Touch screens have no hover: bloom duotone photos while they sit mid-screen
  if (!matchMedia('(hover:hover)').matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('in-view', e.isIntersecting)), { rootMargin: '-35% 0px -35% 0px' });
    document.querySelectorAll('.tone').forEach((el) => io.observe(el));
  } else if ('IntersectionObserver' in window) {
    // With a mouse, the Meet Marcus thumbnails also bloom while mid-screen, so they never sit sepia beside the colour photo
    const cio = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('in-view', e.isIntersecting)), { rootMargin: '-35% 0px -35% 0px' });
    document.querySelectorAll('.collage .tone').forEach((el) => cio.observe(el));
  }

  // The badge spins only while the hero is in view
  const hero = document.querySelector('.hero');
  // The old site's animated logo by the form plays once when it comes into view; with reduced motion it stays on its last frame (the poster).
  const legacy = document.querySelector('[data-legacy]');
  if (legacy && !reduced && 'IntersectionObserver' in window) {
    const lio = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      lio.disconnect();
      legacy.preload = 'auto';
      legacy.play().catch(() => {});
    }), { threshold: 0.4 });
    lio.observe(legacy);
  }

  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => hero.classList.toggle('is-away', !e.isIntersecting)).observe(hero);
  }

  // Lookbook: the strip brings a look forward
  const looks = [
    ["assets/img/hl-jamari-ba1-1200.webp", 1122, 1402, "Jamari before and after: a red patterned shirt and khakis in a mirror selfie, then a mint windowpane suit, white shirt and brown wingtips", "Jamari R.", "“The compliments came all night, but I’d already felt it the moment I put it on.”", "The Pick & Roll"],
    ["assets/img/hl-jamari-ba2-1200.webp", 1122, 1402, "Jamari before and after: a patterned short-sleeve shirt in a mirror selfie, then a rust overshirt over a graphic tee with olive trousers and two-tone sneakers", "Jamari R.", "“Marcus doesn’t dress you. He teaches you how to dress yourself, so one round of coaching keeps paying off for years.”", "The Pick & Roll"],
    ["assets/img/hl-sarah-1-1200.webp", 1000, 1500, "Sarah in a belted blue, red and white print shirt dress with clear heels", "Sarah E.", "“Now that I know I’m a Bright Spring, I know which colors look best on my skin tone. I try to choose the colors that complement me even when it comes to my makeup.”", "Personal Color Analysis"],
    ["assets/img/hl-sarah-2-1200.webp", 1000, 1500, "Sarah in a turquoise floral halter maxi dress beside a wooden door", "Sarah E.", "“I try to buy clothes that match my color palette more often because I know the colors bring out my natural beauty and that makes me feel more confident when I face the day.”", "Personal Color Analysis"],
    ["assets/img/hl-shawn-1200.webp", 1000, 1500, "Shawn in a barber cape while Marcus checks the line of his beard", "Shawn P.", "“Seeing all the different ways to make an outfit better has helped me dress with more confidence and see ways to make what I already own work even better.”", "The Pick & Roll"],
    ["assets/img/hl-michael-1200.webp", 1000, 1500, "Michael in a green and navy tartan blazer, green dotted tie, navy trousers and brown shoes", "Michael L.", "“Marcus doesn’t just put together an outfit; he helps you present the best version of yourself.”", "The Give & Go"],
    ["assets/img/hl-cristina-1200.webp", 1000, 1500, "Cristina in an orange tie-neck blouse", "Cristina B.", "“Once I discovered my colors, getting dressed became so much easier, especially when shopping for clothes. It helped me coordinate the clothes I already owned more harmoniously.”", "Personal Color Analysis"],
    ["assets/img/hl-richard-1200.webp", 1000, 1500, "Richard in a heather gray long-sleeve polo, tan belt, stone chinos and white sneakers in a train station", "Richard W.", "“Knowing what colors complement me best definitely makes shopping easier because I automatically know which to gravitate towards now and avoid wasting money on [ones] that wouldn’t do me any favors.”", "Personal Color Analysis"],
    ["assets/img/hl-zach-1200.webp", 1000, 1500, "Zach in a light gray suit and dark tie by a lake at sunset, mountains behind him", "Zach E.", "“Marcus’s passion, knowledge, and enthusiasm made what could have been an intimidating experience genuinely enjoyable.”", "The Outlet Pass"]
  ];
  const lbBtns = [...document.querySelectorAll('[data-look]')];
  const lbFig = document.querySelector('.lb__feature');
  const lbSizes = document.querySelector('[data-look-img]')?.getAttribute('sizes') || '';
  const makeLook = (l) => {
    const im = new Image();
    im.decoding = 'async';
    const ss = srcsetFor(l[0], l[1]);
    if (ss) { im.srcset = ss; im.sizes = lbSizes; }
    im.src = l[0]; im.width = l[1]; im.height = l[2]; im.alt = l[3];
    im.setAttribute('data-look-img', '');
    return im;
  };
  // Load every highlight shortly before the section scrolls in, so a swap never waits on the network
  if (lbFig && 'IntersectionObserver' in window) {
    const pio = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; pio.disconnect(); looks.forEach(makeLook); }, { rootMargin: '800px 0px' });
    pio.observe(lbFig);
  }
  // The new photo is decoded first, then fades in over the old one (no blank frame between them)
  let lbTurn = 0;
  const showLook = (l) => {
    const turn = ++lbTurn;
    const next = makeLook(l);
    (next.decode ? next.decode() : Promise.resolve()).catch(() => {}).then(() => {
      if (turn !== lbTurn) return;
      const keepOnly = () => lbFig.querySelectorAll('img').forEach((im) => { if (im !== next) im.remove(); });
      if (reduced) { lbFig.append(next); keepOnly(); return; }
      next.classList.add('is-in');
      lbFig.append(next);
      requestAnimationFrame(() => requestAnimationFrame(() => next.classList.remove('is-in')));
      next.addEventListener('transitionend', keepOnly, { once: true });
      setTimeout(keepOnly, 500);
    });
  };
  lbBtns.forEach((b) => b.addEventListener('click', () => {
    const l = looks[+b.dataset.look];
    lbBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    showLook(l);
    document.querySelector('[data-look-title]').textContent = l[4];
    document.querySelector('[data-look-text]').textContent = l[5];
    document.querySelector('[data-look-play]').textContent = l[6];
  }));
})();
