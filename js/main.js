import { setupHero } from './hero.js';
import { setupStory } from './planning-story.js';
import { runLoader } from './loader.js';
import './nav.js';
import './story.js';
import './cases.js';

// Hero 3D loads after first paint; the loader plays once per session and never blocks content.
const root=document.documentElement,release=()=>root.classList.add('is-ready');
document.addEventListener('hayyez:ready',release,{once:true});setTimeout(release,4800);
runLoader();
setupHero();
import('./understand.js').then(m => m.setupUnderstand());
import('./scan.js').then(m => m.setupScan());
import('./lab.js').then(m => m.setupLab());
setupStory();

let refreshFrame;
function refresh() {
  cancelAnimationFrame(refreshFrame);
  refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
}
document.fonts.ready.then(refresh);
for (const image of document.images) if (!image.complete) image.addEventListener('load', refresh, { once: true });
document.querySelectorAll('#faq details').forEach(item => item.addEventListener('toggle', refresh));

// scroll hint: a fixed mouse that reads the surface beneath it and hides once the footer comes into view
const hint = document.querySelector('.scroll-hint'), foot = document.querySelector('.site-footer');
const darkAt = (x, y) => {
  for (const el of document.elementsFromPoint(x, y)) {
    if (hint.contains(el) || el.closest('.hz-header,.hz-rail')) continue;
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor, v = c.match(/[\d.]+/g)?.map(Number);
      if (!v || (v[3] !== undefined && v[3] < .5)) continue;
      const k = c.startsWith('color(') ? 255 : 1;
      return (v[0] * k * .299 + v[1] * k * .587 + v[2] * k * .114) < 110;
    }
    return false;
  }
  return false;
};
let hintFrame = 0;
const syncHint = () => {
  hintFrame = 0; const r = hint.getBoundingClientRect();
  hint.classList.toggle('at-end', foot.getBoundingClientRect().top < innerHeight);
  hint.classList.toggle('on-dark', darkAt(r.left + r.width / 2, r.top + r.height / 2));
};
if (hint && foot) { addEventListener('scroll', () => { hintFrame ||= requestAnimationFrame(syncHint); }, { passive: true }); addEventListener('resize', syncHint); syncHint(); }
