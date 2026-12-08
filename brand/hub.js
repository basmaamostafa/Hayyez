// HAYYEZ Brand Hub — one chapter at a time, direct selection, previous/next,
// architectural wipe between chapters. No dependencies.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const chapters = $$('.ch');
const arabic = n => new Intl.NumberFormat('ar-u-nu-latn', { minimumIntegerDigits: 2 }).format(n);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const wipe = $('.wipe');
let current = -1, busy = false;

/* Latin-only snippets read left to right inside the Arabic flow */
$$('.lt').forEach(el => { if (!/[\u0600-\u06FF]/.test(el.textContent)) el.dir = 'ltr'; });

/* chapter rail + cover index */
const rail = $('#rail-list'), coverIndex = $('.cover-index');
chapters.forEach((ch, i) => {
  ch.querySelectorAll('[data-r]').forEach((el, k) => el.style.setProperty('--i', k));
  const li = document.createElement('li');
  li.innerHTML = `<button type="button" data-go="${i}"><span class="n">${arabic(i)}</span><span class="t">${ch.dataset.title}</span></button>`;
  rail.append(li);
  if (i) {
    const item = document.createElement('li');
    item.innerHTML = `<button type="button" data-go="${i}"><span class="lt">${arabic(i)}</span>${ch.dataset.title}</button>`;
    coverIndex.append(item);
  }
});

function setChrome(i) {
  const ch = chapters[i];
  document.body.classList.toggle('dark', ch.classList.contains('ch-cover'));
  $$('.rail li button').forEach((b, k) => {
    b.toggleAttribute('aria-current', k === i);
    if (k === i) b.setAttribute('aria-current', 'true');
    b.classList.toggle('done', k < i);
  });
  $('.rail-now').textContent = arabic(i) + ' · ' + ch.dataset.title;
  $('.p-num').textContent = arabic(i) + ' / ' + arabic(chapters.length - 1);
  $('.p-bar').style.setProperty('--p', (i / (chapters.length - 1)) * 100 + '%');
  $('.p-title').textContent = chapters[i + 1] ? 'التالي: ' + chapters[i + 1].dataset.title : 'نهاية الدليل';
  $('[data-prev].nav-btn').disabled = i === 0;
  $('.nav-btn.next').disabled = i === chapters.length - 1;
  document.title = (i ? ch.dataset.title + ' · ' : '') + 'حيز — دليل الهوية البصرية';
  $('#announce').textContent = 'الفصل ' + arabic(i) + ': ' + ch.dataset.title;
}

function show(i) {
  chapters.forEach((ch, k) => {
    const on = k === i;
    ch.classList.toggle('is-active', on);
    ch.classList.remove('is-in');
    ch.toggleAttribute('inert', !on);
    ch.setAttribute('aria-hidden', String(!on));
  });
  const ch = chapters[i];
  ch.scrollTop = 0;
  setChrome(i);
  requestAnimationFrame(() => requestAnimationFrame(() => ch.classList.add('is-in')));
  if (ch.id === 'logo') layersReset();
}

async function go(i, { push = true, focus = false } = {}) {
  i = Math.max(0, Math.min(chapters.length - 1, i));
  if (i === current || busy) return;
  const forward = i > current, first = current === -1;
  busy = true;
  if (!first && !reduce.matches) {
    // RTL: forward travels right → left. A chamfered navy plane crosses the stage.
    const from = forward ? 'polygon(100% 0,100% 0,100% 100%,100% 100%)' : 'polygon(0 0,0 0,0 100%,0 100%)';
    const full = 'polygon(-20% 0,120% 0,120% 100%,-20% 100%)';
    const to = forward ? 'polygon(0 0,0 0,0 100%,0 100%)' : 'polygon(100% 0,100% 0,100% 100%,100% 100%)';
    const mid = forward ? 'polygon(-8% 0,100% 0,100% 100%,0 100%)' : 'polygon(0 0,108% 0,100% 100%,0 100%)';
    await wipe.animate([{ clipPath: from }, { clipPath: mid, offset: .7 }, { clipPath: full }], { duration: 420, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }).finished;
    show(i);
    current = i;
    await wipe.animate([{ clipPath: full }, { clipPath: to }], { duration: 460, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished;
  } else {
    show(i);
    current = i;
  }
  if (push) history.replaceState(null, '', '#' + chapters[i].id);
  if (focus) $('#stage').focus({ preventScroll: true });
  busy = false;
}
const step = d => go(current + d);

document.addEventListener('click', e => {
  const t = e.target.closest('[data-go],[data-next],[data-prev]');
  if (!t) return;
  if (t.matches('a')) e.preventDefault();
  if (t.hasAttribute('data-go')) { go(+t.dataset.go, { focus: true }); closeRail(); }
  else step(t.hasAttribute('data-next') ? 1 : -1);
});

/* keyboard: arrows follow the reading direction (RTL) */
document.addEventListener('keydown', e => {
  if (e.target.closest('input,textarea,[contenteditable=true],[role=tablist],[role=radiogroup],.posts,.uishow')) return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const map = { ArrowLeft: 1, ArrowRight: -1 };
  if (e.key === 'Home') { e.preventDefault(); go(0); }
  else if (e.key === 'End') { e.preventDefault(); go(chapters.length - 1); }
  else if (map[e.key]) { e.preventDefault(); step(map[e.key]); }
  if (e.key === 'Escape') closeRail();
});

/* wheel: normal vertical scrolling inside a chapter; chapters change only via rail, Previous/Next, keys or swipe */

/* touch: horizontal swipe on touch screens */
let tx = 0, ty = 0;
addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6 && !e.target.closest('.posts,.uishow,.tabs,input')) step(dx > 0 ? 1 : -1);
}, { passive: true });

/* mobile chapter menu */
const railEl = $('.rail'), railToggle = $('.rail-toggle');
function closeRail() { railEl.classList.remove('open'); railToggle.setAttribute('aria-expanded', 'false'); }
railToggle.onclick = () => { const open = !railEl.classList.contains('open'); railEl.classList.toggle('open', open); railToggle.setAttribute('aria-expanded', String(open)); };
document.addEventListener('pointerdown', e => { if (!railEl.contains(e.target)) closeRail(); });

addEventListener('hashchange', () => {
  const i = chapters.findIndex(c => '#' + c.id === location.hash);
  if (i >= 0) go(i, { push: false });
});

/* colour: copy hex */
const copied = $('.copied');
let copyTimer;
$$('[data-hex]').forEach(b => b.addEventListener('click', async () => {
  const hex = b.dataset.hex;
  try { await navigator.clipboard.writeText(hex); copied.textContent = 'نُسخ ' + hex; }
  catch { copied.textContent = hex; }
  copied.classList.add('on'); clearTimeout(copyTimer);
  copyTimer = setTimeout(() => copied.classList.remove('on'), 1600);
}));

/* typography */
const specimen = $('#specimen');
$$('.ch-type .seg button').forEach(b => b.addEventListener('click', () => {
  $$('.ch-type .seg button').forEach(x => x.setAttribute('aria-checked', String(x === b)));
  specimen.style.setProperty('--w', b.dataset.w);
}));
$('#type-size').addEventListener('input', e => specimen.style.setProperty('--s', e.target.value));
specimen.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); specimen.blur(); } });
specimen.addEventListener('blur', () => { if (!specimen.textContent.trim()) specimen.textContent = 'حيز'; });

/* radiogroups: arrow keys move the checked option */
$$('[role=radiogroup]').forEach(group => {
  const opts = $$('[role=radio]', group);
  const sync = () => opts.forEach(o => o.tabIndex = o.getAttribute('aria-checked') === 'true' ? 0 : -1);
  sync();
  group.addEventListener('click', e => { const o = e.target.closest('[role=radio]'); if (!o) return; opts.forEach(x => x.setAttribute('aria-checked', String(x === o))); sync(); });
  group.addEventListener('keydown', e => {
    const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (!d) return;
    e.preventDefault();
    const i = opts.findIndex(o => o.getAttribute('aria-checked') === 'true');
    const next = opts[(i + d + opts.length) % opts.length]; next.click(); next.focus();
  });
});

/* logo construction layers */
const grid = $('.ly-grid'), u = 160 / 12;
let gridMarkup = '';
for (let x = 0; x <= 12; x++) gridMarkup += `<path d="M${x * u} -6V116"/>`;
for (let y = 0; y <= 8.25; y += 1) gridMarkup += `<path d="M-6 ${y * u}H166"/>`;
gridMarkup += `<path d="M-6 110H166"/>`;
grid.innerHTML = gridMarkup;
const notes = {
  grid: 'وحدة واحدة تساوي سماكة الخط: <bdi dir="ltr">u = 13.33</bdi> في ملف الرمز.',
  dims: 'عرض الرمز <bdi dir="ltr">12u</bdi> وارتفاعه <bdi dir="ltr">8.25u</bdi>، ولا تتغيّر النسبة أبدًا.',
  chamfer: 'زاوية واحدة مشطوبة بـ <bdi dir="ltr">45°</bdi> ومقاسها <bdi dir="ltr">2.25u</bdi>، والحافة الداخلية موازية لها.',
  gap: 'يبدأ ساق H على بعد <bdi dir="ltr">3u</bdi> من الأعلى، فتبقى فجوة <bdi dir="ltr">2u</bdi> تحت الحد. لا تصلها أبدًا.',
  clear: 'مساحة أمان <bdi dir="ltr">2u</bdi> من كل جانب، لا يدخلها نص ولا صورة.'
};
const toggles = $$('[data-layer]'), note = $('.logo-note');
function setLayer(name, on) {
  $('.ly-' + name).classList.toggle('on', on);
  $(`[data-layer=${name}]`).setAttribute('aria-pressed', String(on));
}
function layersReset() { toggles.forEach(t => setLayer(t.dataset.layer, t.dataset.layer === 'grid')); note.innerHTML = notes.grid; }
toggles.forEach(t => t.addEventListener('click', () => {
  const on = t.getAttribute('aria-pressed') !== 'true';
  setLayer(t.dataset.layer, on);
  if (on) note.innerHTML = notes[t.dataset.layer];
}));
$('[data-replay]').addEventListener('click', () => {
  const ch = $('#logo'); ch.classList.remove('is-in'); void ch.offsetWidth; ch.classList.add('is-in');
});

/* tabs (site sections, social, print) */
$$('[role=tablist]').forEach(list => {
  const tabs = $$('[role=tab]', list);
  const select = t => tabs.forEach(x => {
    const on = x === t;
    x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
    const panel = document.getElementById(x.getAttribute('aria-controls'));
    panel.hidden = !on;
    if (on) panel.querySelectorAll('[data-r]').forEach(el => { el.style.opacity = 1; el.style.transform = 'none'; });
  });
  list.addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (t) select(t); });
  list.addEventListener('keydown', e => {
    const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (!d) return;
    e.preventDefault();
    const i = tabs.indexOf(document.activeElement);
    const next = tabs[(i + d + tabs.length) % tabs.length]; select(next); next.focus();
  });
});

/* start */
const start = chapters.findIndex(c => '#' + c.id === location.hash);
go(start >= 0 ? start : 0, { push: false });

/* shared: autoplay a set of slides only while its chapter (and tab) is visible and motion is allowed */
const autoplay = (box, count, show, ms, { hold = true, still = false } = {}) => {
  const ch = box.closest('.ch'), panel = box.closest('[role=tabpanel]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let i = 0, timer = 0, paused = false;
  const set = n => { i = (n + count) % count; show(i); };
  const tick = () => { clearTimeout(timer); if (!paused && (still || !reduce.matches) && ch.classList.contains('is-active') && !(panel && panel.hidden)) timer = setTimeout(() => { set(i + 1); tick(); }, ms); };
  const pause = on => () => { paused = on; on ? clearTimeout(timer) : tick(); };
  if (hold) { box.addEventListener('pointerenter', pause(true)); box.addEventListener('pointerleave', pause(false));
    box.addEventListener('focusin', pause(true)); box.addEventListener('focusout', pause(false)); }
  new MutationObserver(tick).observe(ch, { attributes: true, attributeFilter: ['class'] });
  if (panel) new MutationObserver(tick).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); set(i + (e.key === 'ArrowLeft' ? 1 : -1)); tick(); } });
  set(0); tick();
  return n => { set(n); tick(); };
};

/* 06 · UI slideshow: one monitor, product pages crossfade; dots jump to a page */
(() => {
  const box = document.querySelector('.uishow'); if (!box) return;
  const imgs = [...box.querySelectorAll('.uis-img')], dots = [...box.querySelectorAll('.uis-dots button')];
  const go = autoplay(box, imgs.length, i => {
    imgs.forEach((im, k) => { im.classList.toggle('on', k === i); im.toggleAttribute('aria-hidden', k !== i); if (k === (i + 1) % imgs.length) im.loading = 'eager'; });
    dots.forEach((d, k) => d.toggleAttribute('aria-current', k === i));
  }, 4200, { hold: false, still: true }); /* keeps rotating after manual steps; reduced motion swaps without the crossfade */
  dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
  const at = () => imgs.findIndex(im => im.classList.contains('on'));
  box.querySelector('.uis-prev').addEventListener('click', () => go(at() - 1));
  box.querySelector('.uis-next').addEventListener('click', () => go(at() + 1));
})();

/* 07 · campaign carousel: one large centred post, neighbours smaller and fainter, rotating on its own */
(() => {
  const g = document.querySelector('#p-po .posts'); if (!g) return;
  const items = [...g.querySelectorAll('figure')], n = items.length;
  const X = [0, .78, 1.36], S = [1, .72, .52], O = [1, .5, .18];
  const go = autoplay(g, n, i => items.forEach((f, j) => {
    let p = ((j - i) % n + n) % n; if (p > n / 2) p -= n;
    const a = Math.min(Math.abs(p), 3), far = a > 2;
    f.style.setProperty('--x', far ? 0 : -Math.sign(p) * X[a]); /* RTL: the next post waits on the left */
    f.style.setProperty('--s', far ? .4 : S[a]); f.style.setProperty('--o', far ? 0 : O[a]); f.style.zIndex = 10 - a;
    f.toggleAttribute('aria-hidden', p !== 0); f.classList.toggle('is-on', p === 0);
  }), 3800);
  items.forEach((f, j) => f.addEventListener('click', () => go(j)));
})();
