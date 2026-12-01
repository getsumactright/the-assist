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

  // ---- Booking form: sends to Marcus's inbox through Web3Forms ----
  const form = document.querySelector('[data-booking-form]');
  if (form) {
    const out = form.querySelector('[data-form-status]');
    const btn = form.querySelector('button[type="submit"]');
    const key = form.elements.namedItem('access_key').value;
    const connected = key && !key.startsWith('YOUR_');
    const fallback = 'You can also reach Marcus on <a href="https://www.instagram.com/themarcuservin" rel="noopener" target="_blank">Instagram</a> or <a href="https://www.linkedin.com/in/marcuservin/" rel="noopener" target="_blank">LinkedIn</a>.';
    const show = (state, html, kind = '') => { out.dataset.state = state; out.dataset.kind = kind; out.innerHTML = html; };
    // Each required field carries its own message, shown in words right under it and linked for screen readers
    const errMsg = (el) => (el.validity.valueMissing ? el.dataset.err : el.dataset.errFormat || el.dataset.err);
    const setErr = (el, msg) => {
      const p = document.getElementById(el.id + '-err');
      if (msg) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', p.id); p.textContent = msg; p.hidden = false; }
      else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); p.textContent = ''; p.hidden = true; }
    };
    form.addEventListener('input', (e) => {
      const el = e.target;
      if (el.hasAttribute('aria-invalid')) setErr(el, el.checkValidity() ? null : errMsg(el));
      if (out.dataset.kind === 'invalid' && !form.querySelector('[aria-invalid]')) show('', '');
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fields = [...form.querySelectorAll('[data-err]')];
      const invalid = fields.filter((el) => !el.checkValidity());
      fields.forEach((el) => setErr(el, invalid.includes(el) ? errMsg(el) : null));
      if (invalid.length) {
        invalid[0].focus();
        show('error', invalid.length === 1 ? 'One field needs a fix before this can go to Marcus.' : `${invalid.length} fields need a fix before this can go to Marcus.`, 'invalid');
        return;
      }
      if (!connected) { show('error', 'The booking form isn\u2019t connected yet, so nothing was sent. ' + fallback); return; }
      btn.disabled = true; show('sending', 'Sending\u2026');
      try {
        const res = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) throw new Error(data.message || res.status);
        const first = form.elements.namedItem('first_name').value.trim();
        form.reset();
        show('ok', `Thanks${first ? ', ' + first.replace(/[<>&]/g, '') : ''}. Your request is on its way to Marcus, and he'll be in touch soon.`);
      } catch {
        show('error', 'Something went wrong and your message wasn\u2019t sent. Please try again in a moment. ' + fallback);
      } finally { btn.disabled = false; }
    });
  }

  // "Book this play" picks the package in the form
  document.querySelectorAll('[data-play]').forEach((a) => a.addEventListener('click', () => {
    const sel = document.getElementById('f-play');
    if (sel) sel.value = a.dataset.play;
  }));

  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  // Pixel widths of the 800px-long-edge copies, so swapped photos keep a phone-sized source
  const small = { 'cream-bw': 800, 'yellow-wall': 576, 'sky-wall': 600, 'black-suit': 800, 'sage': 569, 'blue-check': 800, 'times-square': 600, 'city': 600 };
  const srcsetFor = (src, w) => {
    const name = src.match(/img\/([a-z-]+)-1600\.webp$/)?.[1];
    return name && small[name] ? `${src.replace('-1600.', '-800.')} ${small[name]}w, ${src} ${w}w` : '';
  };
  const swapImg = (img, src, w, h, alt, pos) => {
    if (img.getAttribute('src') === src) return;
    const go = () => { img.srcset = srcsetFor(src, w); img.src = src; img.width = w; img.height = h; img.alt = alt; img.style.objectPosition = pos || ''; img.classList.remove('swap'); };
    if (reduced) return go();
    img.classList.add('swap'); setTimeout(go, 380);
  };

  // Meet Marcus: roles swap the large portrait and the text (source wording).
  // One name per role, used on the thumbnail, the large caption and the text block alike.
  const roles = [
    { name: 'Style coach', img: ['assets/img/cream-bw-1600.webp', 1440, 1440, 'Marcus Ervin in a cream jacket in front of a shop window'], text: 'I have read many books and taken hours upon hours of instructional classes to build up a wealth of knowledge to assist you. My aim is to pass you the ball and facilitate your success.' },
    { name: 'Trainer', img: ['assets/img/yellow-wall-1600.webp', 1002, 1394, 'Marcus in a yellow turtleneck against a graffiti wall'], text: "Let's head to a local gym, where we will do a workout together, tailored to your fitness level and goals. I'll share what has helped me grow muscle, stay in shape and eat properly." },
    { name: 'Barber', img: ['assets/img/sky-wall-1600.webp', 1200, 1600, 'Marcus in an all-black outfit against a sky-blue wall'], text: 'Using my decades-long experience as a skilled barber, together we will figure out the cut and style that works perfectly for your head shape, hair type, goals, and lifestyle.' },
    { name: 'Speaker', img: ['assets/img/black-suit-1600.webp', 1600, 1162, 'Marcus in a black suit and green tie fastening his jacket'], pos: '40% 30%', text: "As an experienced public speaker and business professional, I'll guide you in preparing your speech and delivering it in a way that displays poise & confidence." }
  ];
  const thumbs = [...document.querySelectorAll('[data-role-i]')];
  const big = document.querySelector('[data-role="img"]');
  thumbs.forEach((t) => t.addEventListener('click', () => {
    const r = roles[+t.dataset.roleI];
    thumbs.forEach((x) => x.setAttribute('aria-pressed', String(x === t)));
    document.querySelector('[data-role="name"]').textContent = r.name;
    document.querySelector('[data-role="text"]').textContent = r.text;
    document.querySelector('[data-role="cap"]').textContent = r.name;
    swapImg(big, ...r.img, r.pos);
  }));

  // Touch screens have no hover: bloom duotone photos while they sit mid-screen
  if (!matchMedia('(hover:hover)').matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('in-view', e.isIntersecting)), { rootMargin: '-35% 0px -35% 0px' });
    document.querySelectorAll('.tone').forEach((el) => io.observe(el));
  }

  // The badge spins only while the hero is in view
  const hero = document.querySelector('.hero');
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => hero.classList.toggle('is-away', !e.isIntersecting)).observe(hero);
  }

  // Plays: one panel open at a time
  const panels = [...document.querySelectorAll('[data-panels] .panel')];
  const openPanel = (p) => panels.forEach((x) => { const on = x === p; x.classList.toggle('is-open', on); x.querySelector('.panel-tab').setAttribute('aria-expanded', String(on)); });
  panels.forEach((p) => {
    p.querySelector('.panel-tab').addEventListener('click', () => openPanel(p));
    // Keyboard: tabbing into a closed panel's link opens that panel, so focus never lands on something hidden
    p.addEventListener('focusin', (e) => { if (!e.target.classList.contains('panel-tab')) openPanel(p); });
    // Mouse: open only once the pointer settles, so crossing a panel on the way to a button doesn't switch the content
    if (matchMedia('(hover:hover)').matches) {
      let t;
      p.addEventListener('mouseenter', () => { clearTimeout(t); t = setTimeout(() => openPanel(p), 160); });
      p.addEventListener('mouseleave', () => clearTimeout(t));
    }
  });

  // Lookbook: the strip brings a look forward
  const looks = [
    ['assets/img/sage-1600.webp', 1016, 1429, 'Marcus in a sage double-breasted check suit', 'Look 01 — Sage double-breasted', 'Sage windowpane check, white turtleneck and a gold silk pocket square: tailoring without a tie, still completely finished.'],
    ['assets/img/yellow-wall-1600.webp', 1002, 1394, 'Marcus in a yellow turtleneck and check trousers', 'Look 02 — Yellow turtleneck', 'A bright knit, light check trousers and statement sneakers. Colour worn with confidence, off duty.'],
    ['assets/img/blue-check-1600.webp', 1600, 1325, 'Marcus in a blue windowpane suit with an orange tie', 'Look 03 — Blue windowpane', 'A blue check suit, an orange patterned tie and a white pocket square. Pattern and colour, balanced.'],
    ['assets/img/times-square-1600.webp', 1200, 1600, 'Marcus in a yellow tee and khaki chinos at night', 'Look 04 — After dark', 'A yellow tee and khaki chinos under the lights. Simple pieces, sharp fit.'],
    ['assets/img/sky-wall-1600.webp', 1200, 1600, 'Marcus in an all-black outfit', 'Look 05 — All black', 'Fitted tee, trousers, belt and shoes in one colour: the easiest way to look tall and deliberate.'],
    ['assets/img/city-1600.webp', 1200, 1600, 'Marcus in a navy suit downtown', 'Look 06 — Navy downtown', 'A navy suit over a blue knit with a gold pocket square. Business, without the tie.']
  ];
  const lbBtns = [...document.querySelectorAll('[data-look]')];
  const lbImg = document.querySelector('[data-look-img]');
  lbBtns.forEach((b) => b.addEventListener('click', () => {
    const l = looks[+b.dataset.look];
    lbBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    swapImg(lbImg, l[0], l[1], l[2], l[3]);
    document.querySelector('[data-look-title]').textContent = l[4];
    document.querySelector('[data-look-text]').textContent = l[5];
  }));
})();
