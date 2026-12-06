// Guided layout lab: a second real-time room instance. Scroll moves the bed; the clearance is measured from the geometry.
export function setupLab() {
  const root = document.querySelector('#plan'); if (!root) return;
  const canvas = root.querySelector('#lab3d'), pin = root.querySelector('.lab-pin');
  const gapEl = root.querySelector('#lab-gap'), chip = root.querySelector('#lab-chip'), note = root.querySelector('#lab-move');
  let room, p = 0, queued = false;
  const apply = () => {
    queued = false; if (!room) return;
    const r = room.lab(p);
    gapEl.textContent = r.gap + ' cm';
    chip.dataset.state = r.ok ? 'ok' : 'warn';
    chip.textContent = document.documentElement.lang==='en' ? (r.ok?'Wardrobe accessible':'Wardrobe blocked') : r.ok ? 'الخزانة متاحة' : 'الخزانة لا تُفتح';
    note.textContent = document.documentElement.lang==='en' ? (r.moved<2?'The bed is in its starting position.':r.ok?'Moving the bed '+r.moved+' cm clears the space in front of the wardrobe.':'Bed moved '+r.moved+' cm…') : r.moved < 2 ? 'السرير في موضعه الأول.' : r.ok ? 'بعد نقل السرير ' + r.moved + ' سم، أصبح المسار أمام الخزانة خاليًا.' : 'السرير ينتقل ' + r.moved + ' سم…';
  };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(min-width:821px) and (prefers-reduced-motion:no-preference)', () => {
    const s = { v: 0 };
    gsap.to(s, { v: 1, ease: 'none', scrollTrigger: { trigger: root, start: 'top top', end: '+=' + innerHeight * 2, pin, scrub: .6, refreshPriority: 6, onUpdate: () => { p = Math.min(1, Math.max(0, (s.v - .2) / .6)); request(); } } });
    return () => { p = 1; request(); };
  });
  gsap.matchMedia().add('(max-width:820px), (prefers-reduced-motion:reduce)', () => { p = 1; request(); });
  const boot = async () => { const { createRoom } = await import('./room3d.js'); room = createRoom(canvas); apply(); };
  new IntersectionObserver((e, io) => { if (e[0].isIntersecting) { io.disconnect(); boot(); } }, { rootMargin: '900px 0px' }).observe(root);
}
