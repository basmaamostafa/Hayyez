// Mobile scan chapter. One scrubbed timeline: handheld camera pan → detections appear only when the pan reaches them → plan emerges on the phone screen.
export function setupScan() {
  const root = document.querySelector('.scan');
  if (!root || !window.gsap) return;
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const cam = $('.cam'), phone = $('.phone');
  const steps = $$('.scan-steps li'), hint = $('.hud-hint');
  const copy = document.documentElement.lang==='en' ? ['Move the phone slowly','Window and chair in view','Sofa, table and door in view','Scan complete'] : ['حرّك الهاتف ببطء', 'يتعرّف على النافذة والكرسي…', 'الأريكة والطاولة والباب…', 'اكتمل المسح'];
  const setStep = i => { steps.forEach((s, k) => s.classList.toggle('on', k === i)); };
  const setHint = t => { if (hint.textContent !== t) hint.textContent = t; };

  const finalState = () => {
    gsap.set(cam, { xPercent: -62, scale: 1, rotate: 0 });
    gsap.set('.det .box path,.det .floor', { strokeDashoffset: 0 });
    gsap.set('.tag', { opacity: 1, y: 0 });
    gsap.set('.feed', { opacity: 0 });
    gsap.set('.screen-plan', { opacity: 1 });
    gsap.set('.sp-wall,.sp-open,.sp-door,.sp-f>*,.sp-d,.sp-t1,.sp-t2', { opacity: 1, strokeDashoffset: 0 });
    gsap.set('.hud', { opacity: 0 });
    gsap.set(phone, { opacity: 1, y: 0, rotateY: -6 });
    setStep(2);
  };
  gsap.registerPlugin(ScrollTrigger);
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion:reduce)', finalState);
  mm.add('(prefers-reduced-motion:no-preference)', () => {
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: root, start: 'top top', end: () => '+=' + Math.round(innerHeight * 4), pin: true, scrub: .8, refreshPriority: 7, invalidateOnRefresh: true,
        onUpdate: self => {
          const p = self.progress;
          setStep(p < .3 ? 0 : p < .78 ? 1 : 2);
          setHint(p < .12 ? copy[0] : p < .42 ? copy[1] : p < .78 ? copy[2] : copy[3]);
        }
      }
    });
    // initial state: raw camera feed, nothing detected
    gsap.set(cam, { xPercent: -3, scale: 1.04, rotate: -.6 });
    gsap.set('.det .box path,.det .floor', { strokeDashoffset: 1 });
    gsap.set(phone, { y: 70, opacity: 0, rotateY: -26 });
    // phone arrives
    tl.to(phone, { y: 0, opacity: 1, rotateY: -14, ease: 'power3.out', duration: 1 }, 0)
      .fromTo('.hud-guide', { opacity: 0 }, { opacity: 1, duration: .6 }, .5);
    // continuous handheld pan (window/chair → table/sofa → door)
    tl.to(cam, { xPercent: -36, duration: 3.2, ease: 'sine.inOut' }, 1)
      .to(cam, { xPercent: -62, duration: 3.2, ease: 'sine.inOut' }, 4.6)
      .to(cam, { rotate: .8, scale: 1.08, duration: 3, ease: 'sine.inOut' }, 1)
      .to(cam, { rotate: -.5, scale: 1.05, duration: 3, ease: 'sine.inOut' }, 4.4);
    // the whole phone moves with the hand: sweeps with the pan, tilts into each turn, then settles
    tl.to(phone, { x: -26, y: -4, rotateZ: -2.4, rotateY: -7, rotateX: 3, duration: 3.2, ease: 'sine.inOut' }, 1)
      .to(phone, { x: 34, y: -8, rotateZ: 2.6, rotateY: -20, rotateX: -2.5, duration: 3.2, ease: 'sine.inOut' }, 4.6);
    // scan beam + feature points
    tl.fromTo('.beam', { opacity: 0, xPercent: 0 }, { opacity: 1, xPercent: 260, duration: 3.6 }, 1.2)
      .to('.beam', { opacity: 0, duration: .4 }, 4.8)
      .fromTo('.beam', { opacity: 0, xPercent: 0 }, { opacity: 1, xPercent: 260, duration: 3.2 }, 5.0)
      .to('.beam', { opacity: 0, duration: .4 }, 8.2);
    tl.to('.pts circle', { opacity: .9, duration: .3, stagger: .22 }, 1.2)
      .to('.pts circle', { opacity: 0, duration: .5, stagger: .12 }, 6.2);
    // detections appear only after the pan has brought each group into view
    const group = { 1: ['.b-win path', '.b-chair path', '.b-side path'], 2: ['.b-table path', '.b-sofa path'], 3: ['.b-door path'] };
    const tags = { 1: ['.t-win', '.t-chair', '.t-side'], 2: ['.t-table', '.t-sofa'], 3: ['.t-door'] };
    const when = { 1: 2.0, 2: 4.6, 3: 6.6 };
    for (const k of [1, 2, 3]) {
      tl.to(group[k], { strokeDashoffset: 0, duration: 1.1, stagger: .25, ease: 'power2.out' }, when[k])
        .to(tags[k], { opacity: 1, y: 0, duration: .5, stagger: .2 }, when[k] + .7);
    }
    tl.to('.det .floor', { strokeDashoffset: 0, duration: 1.2, ease: 'power2.out' }, 7.0);
    // the scan becomes a plan on the phone itself
    tl.to('.feed', { opacity: 0, duration: 1.1 }, 8.4)
      .to('.hud', { opacity: 0, duration: .5 }, 8.4)
      .to('.screen-plan', { opacity: 1, duration: .8 }, 8.6)
      .to('.sp-wall', { opacity: 1, strokeDashoffset: 0, duration: 1.1 }, 8.9)
      .to('.sp-open,.sp-door', { opacity: 1, duration: .5 }, 9.7)
      .to('.sp-f>*', { opacity: 1, duration: .5, stagger: .12 }, 9.9)
      .to('.sp-d,.sp-t1,.sp-t2', { opacity: 1, duration: .5 }, 10.5)
      .to(phone, { x: 0, y: 0, rotateY: -6, rotateX: 0, rotateZ: 0, duration: 1.3, ease: 'power2.inOut' }, 9.0)
      .to({}, { duration: .9 }, 11.0);
    return () => finalState();
  });
}
