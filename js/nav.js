export const profileKey = 'hayyez.demo.profiles.v1';
export const sessionKey = 'hayyez.demo.session';
export const rememberKey = 'hayyez.demo.remember';
export function profiles() { return JSON.parse(localStorage.getItem(profileKey) || '{}'); }
/* Browser-local demo accounts only. A session id that no longer matches a stored profile
   (for example the retired guest session) is cleared and treated as signed out. */
export function currentId() {
  let id = sessionStorage.getItem(sessionKey) || localStorage.getItem(rememberKey);
  if (id && !profiles()[id]) {
    sessionStorage.removeItem(sessionKey);
    if (localStorage.getItem(rememberKey) === id) localStorage.removeItem(rememberKey);
    id = null;
  }
  if (id) sessionStorage.setItem(sessionKey, id);
  return id;
}
export const projectKey = id => 'hayyez.demo.projects.v1.' + id;
/* Arabic-only release (Namakken submission): English copy and the switch stay in the code; flip to false to restore them. */
export const ARABIC_ONLY = true;
if (ARABIC_ONLY) document.documentElement.dataset.arabicOnly = '1';
function language() { return ARABIC_ONLY ? 'ar' : (profiles()[currentId()]?.lang || localStorage.getItem('hayyez.lang') || 'ar'); }
export function phrase(ar, en) { return language() === 'en' ? en : ar; }
export function localize(root = document) {
  if (language() !== 'en') return;
  root.querySelectorAll('[data-aria-en]').forEach(el => el.setAttribute('aria-label', el.dataset.ariaEn));
  root.querySelectorAll('[data-en]').forEach(el => { el.textContent = el.dataset.en; });
}

/* Section navigation for the landing page.
   One controller (where each section starts, which one is current, how to jump) drives one of two views:
   - 'plan'   the page drawn as a small floor plan inside the navbar; every section is a room.
   - 'floors' the earlier stack of floor slabs at the screen edge (kept so it can be restored).
   Jumps move instantly and bring every scroll-linked animation to its true frame, forwards or backwards. */
export const SECTION_NAV = 'plan';
const two = n => String(n).padStart(2, '0');
function sectionNavigator(header) {
  if (!document.querySelector('.hero-track')) return;
  const mode = new URLSearchParams(location.search).get('nav') || SECTION_NAV;
  const sections = [
    ['intro', 'الرئيسية', 'Introduction'], ['understand', 'افهم مساحتك', 'Understand your space'], ['how', 'كيف يعمل', 'How it works'],
    ['start', 'صوّر غرفتك', 'Photograph your room'], ['plan', 'جرّب المخطط', 'Try the planner'], ['usecases', 'حالات الاستخدام', 'Use cases'],
    ['faq', 'الأسئلة', 'Questions'], ['cta', 'ابدأ التخطيط', 'Start planning']
  ].map(([id, ar, en]) => ({ id, name: phrase(ar, en), section: document.getElementById(id) })).filter(s => s.section);
  const view = mode === 'floors' ? floorsView(sections) : planView(sections, header);
  document.documentElement.dataset.sectionNav = mode === 'floors' ? 'floors' : 'plan';

  function start(section) {
    if (section.id === 'intro') return 0;
    const st = window.ScrollTrigger?.getAll().find(t => t.pin && t.trigger === section);
    const top = (section.closest('.pin-spacer') || section).getBoundingClientRect().top + scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    return Math.round(Math.min(max, Math.max(0, st ? st.start : top)));
  }
  let current = -1, held = null, frame = 0;
  function update() {
    frame = 0;
    if (held && Math.abs(scrollY - held.y) > 8) held = null;
    const y = scrollY + innerHeight * .35;
    let active = 0;
    sections.forEach((s, i) => { if (start(s.section) <= y) active = i; });
    if (scrollY >= document.documentElement.scrollHeight - innerHeight - 4) active = sections.length - 1;
    if (held) active = held.i;
    if (active === current) return;
    current = active;
    view.show(active);
  }
  const schedule = () => { frame ||= requestAnimationFrame(update); };
  function jump(i) {
    const target = sections[i].section;
    view.close?.();
    window.scrollTo({ top: start(target), behavior: 'instant' });
    const ST = window.ScrollTrigger;
    if (ST) {
      ST.update();
      ST.getAll().forEach(t => { const tw = t.getTween?.(); if (tw && typeof tw.progress === 'function') tw.progress(1); if (t.animation && t.vars.scrub) t.animation.progress(t.progress); });
    }
    target.tabIndex = -1; target.focus({ preventScroll: true });
    history.replaceState(null, '', '#' + target.id);
    held = { i, y: scrollY }; current = -1; update();
  }
  view.links.forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); jump(i); }));
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', () => { current = -1; schedule(); });
  window.ScrollTrigger?.addEventListener('refresh', () => { current = -1; schedule(); });
  update();
}
/* shared list-and-toggle behaviour for touch screens and keyboard users */
function disclosure(root, toggle, links) {
  const setOpen = open => { root.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); };
  toggle.onclick = () => setOpen(!root.classList.contains('is-open'));
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') { setOpen(false); toggle.offsetParent && toggle.focus(); }
    const k = links.indexOf(document.activeElement);
    if (k > -1 && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' || e.key === (document.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight') ? 1 : -1;
      links[Math.max(0, Math.min(links.length - 1, k + step))].focus();
    }
  });
  document.addEventListener('click', e => { if (!root.contains(e.target)) setOpen(false); });
  return () => setOpen(false);
}
function label(s, i, n) { return phrase('القسم ', 'Section ') + (i + 1) + phrase(' من ', ' of ') + n + ': ' + s.name; }
/* View 1 — the page as a floor plan: two bands of rooms, read in the page's direction.
   Room widths vary like a real plan; the current room is filled and shows a door swing. */
function planView(sections, header) {
  const widths = [22, 34, 30, 42, 40, 36, 26, 26];
  const root = document.createElement('nav');
  root.className = 'hz-index';
  root.setAttribute('aria-label', phrase('أقسام الصفحة', 'Page sections'));
  const rows = [sections.slice(0, 4), sections.slice(4)];
  root.innerHTML = '<button type="button" class="hz-index-toggle" aria-expanded="false" aria-label="' + phrase('أقسام الصفحة', 'Page sections') + '"></button>' +
    '<div class="hz-index-plan">' + rows.map((row, r) => '<div class="hz-index-row">' + row.map((s, k) => {
      const i = r * 4 + k;
      return '<a href="#' + s.id + '" style="--w:' + widths[i] + '" aria-label="' + label(s, i, sections.length) + '"><span class="hz-room-name"><i>' + two(i + 1) + '</i>' + s.name + '</span></a>';
    }).join('') + '</div>').join('') + '</div>' +
    '<p class="hz-index-now" aria-hidden="true"><i></i><span></span></p>';
  header.querySelector('.hz-slot').append(root);
  const links = [...root.querySelectorAll('.hz-index-plan a')], now = root.querySelector('.hz-index-now');
  const close = disclosure(root, root.querySelector('.hz-index-toggle'), links);
  return {
    links, close,
    show(active) {
      links.forEach((a, i) => {
        a.classList.toggle('is-past', i < active);
        if (i === active) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
      now.querySelector('i').textContent = two(active + 1);
      now.querySelector('span').textContent = sections[active].name;
      root.classList.remove('is-changed'); void root.offsetWidth; root.classList.add('is-changed');
    }
  };
}
/* View 2 — the earlier floor stack (ground floor = introduction), compacted and held at the screen edge. */
function floorsView(sections) {
  const slab = '<svg viewBox="0 0 34 14" aria-hidden="true"><path class="side" d="M1 6v2.6L17 13.6 33 8.6V6L17 11Z"/><path class="top" d="M17 1 33 6 17 11 1 6Z"/></svg>';
  const root = document.createElement('nav');
  root.className = 'hz-floors';
  root.setAttribute('aria-label', phrase('أقسام الصفحة', 'Page sections'));
  root.innerHTML = '<button type="button" class="hz-floors-toggle" aria-expanded="false">' + slab + '<span></span><b></b></button><ol>' +
    sections.map((s, i) => '<li><a href="#' + s.id + '" aria-label="' + label(s, i, sections.length) + '">' + slab + '<span class="lbl"><i>' + two(i + 1) + '</i>' + s.name + '</span></a></li>').join('') + '</ol>';
  document.body.append(root);
  const links = [...root.querySelectorAll('ol a')], toggle = root.querySelector('.hz-floors-toggle');
  const close = disclosure(root, toggle, links);
  return {
    links, close,
    show(active) {
      links.forEach((a, i) => {
        a.classList.toggle('is-past', i < active);
        if (i === active) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
      toggle.querySelector('span').textContent = sections[active].name;
      toggle.querySelector('b').textContent = two(active + 1) + ' / ' + two(sections.length);
    }
  };
}

/* The header has no plate of its own: it reads the surface beneath it and switches to light-on-dark
   over navy sections, and condenses once the page has scrolled. */
function surface(header) {
  const darkBg = n => {
    const bg = getComputedStyle(n).backgroundColor.match(/[d.]+/g);
    if (!bg || (bg[3] !== undefined && +bg[3] < .5)) return null;
    return (+bg[0] * .299 + +bg[1] * .587 + +bg[2] * .114) < 110;
  };
  /* prefer the top-level section that holds the header line, in page order (pinned sequences can leave
     transparent layers on top); otherwise read the first visible surface under the header */
  const blocks = [...document.querySelectorAll('main section, footer')].filter(el => !el.parentElement.closest('section'));
  const probe = () => {
    const y = header.offsetHeight / 2;
    let hit = null;
    for (const el of blocks) { const r = el.getBoundingClientRect(); if (r.height && r.top <= y && r.bottom > y) hit = el; }
    if (hit) for (let n = hit; n && n !== document.documentElement; n = n.parentElement) { const d = darkBg(n); if (d !== null) return d; }
    for (const el of document.elementsFromPoint(innerWidth / 2, y)) {
      if (header.contains(el) || el.closest('.hz-floors')) continue;
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) { const d = darkBg(n); if (d !== null) return d; }
      return false;
    }
    return false;
  };
  let frame = 0;
  const sync = () => {
    frame = 0;
    header.classList.toggle('is-compact', scrollY > 120);
    header.classList.toggle('is-past-hero', scrollY > innerHeight * .6);
    header.classList.toggle('on-dark', probe());
  };
  addEventListener('scroll', () => { frame ||= requestAnimationFrame(sync); }, { passive: true });
  addEventListener('resize', () => { frame ||= requestAnimationFrame(sync); });
  sync();
}

export function initNav() {
  const header = document.querySelector('[data-shared-nav]');
  if (!header || header.dataset.ready || document.body.hasAttribute('data-no-shell')) return;
  header.dataset.ready = '1';
  const id = currentId(), user = id ? profiles()[id] : null;
  const lang = language();
  if (lang === 'en') {
    document.querySelectorAll('.hz-header,.site-footer').forEach(el => { el.lang = 'en'; el.dir = 'ltr'; });
    if (document.body.hasAttribute('data-public')) { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; }
    localize();
  }
  const languageButton = header.querySelector('.hz-language');
  if (languageButton) {
    languageButton.hidden = ARABIC_ONLY;
    languageButton.textContent = lang === 'ar' ? 'EN' : 'ع';
    languageButton.setAttribute('aria-label', lang === 'ar' ? 'English' : 'العربية');
    languageButton.onclick = () => {
      const next = lang === 'ar' ? 'en' : 'ar';
      localStorage.setItem('hayyez.lang', next);
      if (user) { const all = profiles(); all[id].lang = next; localStorage.setItem(profileKey, JSON.stringify(all)); }
      location.reload();
    };
  }
  document.querySelectorAll('.site-footer a').forEach(link => { if (link.pathname === location.pathname) link.setAttribute('aria-current', 'page'); });
  surface(header);
  const account = header.querySelector('.hz-account');
  if (user) {
    header.classList.add('is-signed-in');
    /* signed in: the account menu is the single entry to My projects; page-level "start planning" links lead there too */
    header.querySelectorAll('[data-login],[data-start]').forEach(el => el.hidden = true);
    document.querySelectorAll('main [data-start]').forEach(el => { el.href = new URL('../pages/projects.html', import.meta.url); });
    document.querySelectorAll('main [data-signup]').forEach(el => el.hidden = true);
    account.hidden = false;
    const trigger = account.querySelector('.hz-who'), panel = account.querySelector('.hz-panel');
    const initial = (user.name || '?').trim().charAt(0).toUpperCase();
    account.querySelectorAll('.hz-initial').forEach(el => el.textContent = initial);
    account.querySelector('.hz-name').textContent = user.name;
    trigger.setAttribute('aria-label', phrase('الحساب: ', 'Account: ') + user.name);
    panel.querySelector('.hz-card-name').textContent = user.name; panel.querySelector('.hz-card-mail').textContent = user.email;
    const here = /projects\.html$/.test(location.pathname);
    panel.querySelector('[data-projects]').toggleAttribute('aria-current', here && !location.hash);
    const show = open => { panel.hidden = false; panel.classList.toggle('is-open', open); trigger.setAttribute('aria-expanded', String(open)); };
    trigger.onclick = () => show(!panel.classList.contains('is-open'));
    /* on the projects page the settings entry opens the profile dialog in place */
    panel.querySelector('[data-profile]').addEventListener('click', e => {
      if (!here) return;
      e.preventDefault(); show(false);
      if (location.hash === '#profile') dispatchEvent(new HashChangeEvent('hashchange'));
      else location.hash = 'profile';
    });
    panel.querySelector('[data-signout]').onclick = () => {
      sessionStorage.removeItem(sessionKey); localStorage.removeItem(rememberKey);
      location.replace(new URL('../index.html', import.meta.url));
    };
    document.addEventListener('click', e => { if (!account.contains(e.target)) show(false); });
    account.addEventListener('keydown', e => { if (e.key === 'Escape') { show(false); trigger.focus(); } });
  }
  window.addEventListener('pageshow', event => { if (event.persisted && currentId() !== id) location.reload(); });
  sectionNavigator(header);
}
initNav();
