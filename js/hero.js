// Hero controller: lazy-loads the Three.js room after first paint and drives it with one scrubbed ScrollTrigger.
const query = '(min-width:821px) and (min-height:500px) and (prefers-reduced-motion:no-preference)';
export async function setupHero() {
  const canvas = document.querySelector('#room3d');
  const plate = canvas.closest('.plate');
  const track = document.querySelector('.hero-track'), pin = track.firstElementChild;
  let room;
  const final0 = plate.querySelector('.final');
  // small screens / reduced motion: the finished photoreal room only — no WebGL download, no pin
  if (!matchMedia(query).matches) { final0 && final0.style.setProperty('--r', '1'); plate.classList.add('static'); return; }
  try {
    const { createRoom } = await import('./room3d.js');
    room = createRoom(canvas);
  } catch (error) { console.warn('3D hero unavailable', error); return; }
  const state = { progress: 0 };
  let queued = false;
  const final = plate.querySelector('.final'), clamp = v => Math.max(0, Math.min(1, v));
  const setReveal = r => final && final.style.setProperty('--r', r.toFixed(3));
  const draw = () => { queued = false; const p = state.progress; room.render(Math.min(p / .8, 1) * 5); setReveal(clamp((p - .78) / .22)); };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  room.render(0); plate.classList.add('ready');
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add(query, () => {
    state.progress = 0; room.render(0); setReveal(0);
    gsap.timeline({ scrollTrigger: { trigger: track, start: () => 'top top+=' + (document.querySelector('header')?.offsetHeight || 0), end: () => '+=' + innerHeight * 4.9, pin, scrub: .7, refreshPriority: 10, invalidateOnRefresh: true } })
      .to(state, { progress: 1, ease: 'none', onUpdate: request });
    return () => { state.progress = 1; room.render(5); setReveal(1); };
  });
  // small screens / reduced motion: show the finished furnished room, no pinning
  gsap.matchMedia().add('(max-width:820px), (prefers-reduced-motion:reduce)', () => { state.progress = 1; room.render(5); setReveal(1); });
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  addEventListener('resize', request);
}
