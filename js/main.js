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

// scroll hint leaves for good once the visitor starts scrolling
const markScrolled = () => { if (scrollY > 8) { root.classList.add('has-scrolled'); removeEventListener('scroll', markScrolled); } };
addEventListener('scroll', markScrolled, { passive: true }); markScrolled();
