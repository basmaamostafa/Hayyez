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

/* Section navigation for the landing page — a slim rail held in the page's start margin.
   Each section is a small architectural pictogram; a chamfered marker slides to the current one and a
   hairline beside it fills with the reading progress. The plate reads the surface behind it and turns
   from frosted white to navy over dark sections. Jumps land instantly and bring every scroll-linked
   animation to its true frame, forwards or backwards. */
const two = n => String(n).padStart(2, '0');
const ICONS = {
  intro: '<path d="M9 5h8l4 4v10H9z"/><path d="M3 9v10M3 14h6"/>',
  understand: '<path d="M4 7h16v13H4z"/><path d="M4 3.5h16M4 2v3M20 2v3"/><path d="M4 15a5 5 0 0 1 5-5"/>',
  how: '<path d="m12 3 9 4.5-9 4.5-9-4.5z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>',
  start: '<path d="M7.5 2.5h9v19h-9z"/><path d="M3 7V3h4M21 7V3h-4M3 17v4h4M21 17v4h-4"/>',
  plan: '<path d="M4 10h16v7H4z"/><path d="M6 10V7h12v3M6 17v2.5M18 17v2.5"/>',
  usecases: '<path d="M3 11 12 4l9 7v9H3z"/><path d="M10 20v-5h4v5"/>',
  faq: '<path d="M4 4h16v13H10l-5 4v-4H4z"/><path d="M10 9a2 2 0 1 1 3 1.7c-.6.4-1 .8-1 1.5M12 14.5v.01"/>',
  cta: '<path d="M13 3h7v18h-7"/><path d="M3 12h11M10 8l4 4-4 4"/>'
};
function sectionNavigator() {
  if (!document.querySelector('.hero-track')) return;
  const sections = [
    ['intro', 'الرئيسية', 'Introduction'], ['understand', 'افهم مساحتك', 'Understand your space'], ['how', 'كيف يعمل', 'How it works'],
    ['start', 'صوّر غرفتك', 'Photograph your room'], ['plan', 'جرّب المخطط', 'Try the planner'], ['usecases', 'حالات الاستخدام', 'Use cases'],
    ['faq', 'الأسئلة', 'Questions'], ['cta', 'ابدأ التخطيط', 'Start planning']
  ].map(([id, ar, en]) => ({ id, name: phrase(ar, en), section: document.getElementById(id) })).filter(s => s.section);
  const view = railView(sections);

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
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    view.progress(Math.min(1, scrollY / max));
    view.surface();
    const y = scrollY + innerHeight * .35;
    let active = 0;
    sections.forEach((s, i) => { if (start(s.section) <= y) active = i; });
    if (scrollY >= max - 4) active = sections.length - 1;
    if (held) active = held.i;
    if (active === current) return;
    const first = current < 0;
    current = active;
    view.show(active, first);
  }
  const schedule = () => { frame ||= requestAnimationFrame(update); };
  function jump(i) {
    const target = sections[i].section;
    view.close();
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
function label(s, i, n) { return phrase('القسم ', 'Section ') + (i + 1) + phrase(' من ', ' of ') + n + ': ' + s.name; }
const icon = id => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[id] || ICONS.intro) + '</svg>';
function railView(sections) {
  const n = sections.length;
  const root = document.createElement('nav');
  root.className = 'hz-rail';
  root.setAttribute('aria-label', phrase('أقسام الصفحة', 'Page sections'));
  root.style.setProperty('--n', n);
  root.innerHTML =
    '<button type="button" class="hz-rail-toggle" aria-expanded="false"><span class="hz-rail-now"></span><b></b><i class="hz-rail-bar"><i></i></i></button>' +
    '<div class="hz-rail-plate"><span class="hz-rail-mark" aria-hidden="true"></span><ol>' +
    sections.map((s, i) => '<li><a href="#' + s.id + '" aria-label="' + label(s, i, n) + '">' + icon(s.id) +
      '<span class="hz-rail-tip" aria-hidden="true"><i>' + two(i + 1) + '</i>' + s.name + '</span></a></li>').join('') +
    '</ol><span class="hz-rail-track" aria-hidden="true"><i></i></span></div>';
  document.body.append(root);
  const links = [...root.querySelectorAll('ol a')], toggle = root.querySelector('.hz-rail-toggle');
  const setOpen = open => { root.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); };
  toggle.onclick = () => setOpen(!root.classList.contains('is-open'));
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') { setOpen(false); toggle.offsetParent && toggle.focus(); }
    const k = links.indexOf(document.activeElement);
    if (k > -1 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); links[Math.max(0, Math.min(n - 1, k + (e.key === 'ArrowDown' ? 1 : -1)))].focus(); }
  });
  document.addEventListener('click', e => { if (!root.contains(e.target)) setOpen(false); });
  let announce = 0;
  const plate = root.querySelector('.hz-rail-plate');
  return {
    links, close: () => setOpen(false),
    show(active, first) {
      root.style.setProperty('--i', active);
      links.forEach((a, i) => {
        a.classList.toggle('is-past', i < active);
        if (i === active) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
      toggle.querySelector('.hz-rail-now').innerHTML = icon(sections[active].id) + '<span>' + sections[active].name + '</span>';
      toggle.querySelector('b').textContent = two(active + 1) + ' / ' + two(n);
      toggle.setAttribute('aria-label', label(sections[active], active, n));
      if (first) return;
      /* name the new section for a moment so the change is noticed without looking for it */
      clearTimeout(announce);
      root.classList.add('is-announcing');
      announce = setTimeout(() => root.classList.remove('is-announcing'), 1600);
    },
    progress(p) { root.style.setProperty('--p', p.toFixed(4)); },
    surface() {
      const r = (toggle.offsetParent ? toggle : plate).getBoundingClientRect();
      const x = r.width ? r.left + r.width / 2 : innerWidth - 30, y = r.height ? r.top + r.height / 2 : innerHeight - 30;
      root.classList.toggle('on-dark', isDarkAt(x, y, root));
    }
  };
}
/* reads the first painted surface under a point, ignoring the given overlay */
function darkBg(n) {
  const css = getComputedStyle(n).backgroundColor;
  let bg = css.match(/[\d.]+/g)?.map(Number);
  /* colour-mix() surfaces come back as color(srgb r g b / a) in 0–1 units */
  if (bg && css.startsWith('color(')) bg = [bg[0] * 255, bg[1] * 255, bg[2] * 255, bg[3]];
  if (!bg || (bg[3] !== undefined && bg[3] < .5)) return null;
  return (+bg[0] * .299 + +bg[1] * .587 + +bg[2] * .114) < 110;
}
function isDarkAt(x, y, skip) {
  for (const el of document.elementsFromPoint(x, y)) {
    if (skip?.contains(el) || el.closest('.hz-header')) continue;
    if (el.tagName === 'CANVAS' || el.tagName === 'IMG' || el.tagName === 'VIDEO') continue;
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) { const d = darkBg(n); if (d !== null) return d; }
    return false;
  }
  return false;
}

/* The header has no plate of its own: it reads the surface beneath it and switches to light-on-dark
   over navy sections, and condenses once the page has scrolled. */
function surface(header) {
    /* prefer the top-level section that holds the header line, in page order (pinned sequences can leave
     transparent layers on top); otherwise read the first visible surface under the header */
  const blocks = [...document.querySelectorAll('main section, footer')].filter(el => !el.parentElement.closest('section'));
  const probe = () => {
    const y = header.offsetHeight / 2;
    /* the closing navy band is shorter than the viewport: once it fills the lower half, treat the page end as dark */
    const end = document.getElementById('cta');
    if (end && end.getBoundingClientRect().top < innerHeight * .5) return true;
    let hit = null;
    for (const el of blocks) { const r = el.getBoundingClientRect(); if (r.height && r.top <= y && r.bottom > y) hit = el; }
    if (hit) for (let n = hit; n && n !== document.documentElement; n = n.parentElement) { const d = darkBg(n); if (d !== null) return d; }
    for (const el of document.elementsFromPoint(innerWidth / 2, y)) {
      if (header.contains(el) || el.closest('.hz-rail')) continue;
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
