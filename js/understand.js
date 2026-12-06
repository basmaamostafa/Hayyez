export function setupUnderstand() {
  const root = document.querySelector('#understand');
  if (!root || !window.gsap || !window.ScrollTrigger) return;
  const paths = root.querySelectorAll('.u-bounds path,.u-dims path,.u-open path');
  paths.forEach(path => path.setAttribute('pathLength', 1));

  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add('(min-width:821px) and (min-height:620px) and (prefers-reduced-motion:no-preference)', () => {
    const pin = root.querySelector('.u-pin');
    const beats = [...root.querySelectorAll('.u-beats li')];
    const select = gsap.utils.selector(pin);
    gsap.set(paths, { '--o': 1 });
    gsap.set(pin, { '--free': 0 });
    gsap.set(select('.u-tag'), { '--t': 0 });

    const tl = gsap.timeline({
      defaults: { ease: 'power3.out' },
      scrollTrigger: {
        trigger: root, pin, start: 'top top', end: () => '+=' + innerHeight * 2.4,
        scrub: .6, refreshPriority: 9
      }
    });
    tl.addLabel('bounds', 0)
      .to(select('.u-bounds path'), { '--o': 0, stagger: .08, duration: 1 }, 'bounds')
      .to(select('.u-dims path'), { '--o': 0, stagger: .05, duration: .8 }, .5)
      .to(select('.u-w,.u-d'), { '--t': 1, duration: .5 }, 1)
      .addLabel('openings', 1.9)
      .to(select('.u-open path'), { '--o': 0, stagger: .2, duration: 1 }, 'openings')
      .to(select('.u-win,.u-clo,.u-door'), { '--t': 1, stagger: .15, duration: .5 }, 2.3)
      .addLabel('floor', 3.6)
      .to(pin, { '--free': 1, duration: 1 }, 'floor')
      .to(select('.u-fr'), { '--t': 1, duration: .5 }, 4)
      .to({}, { duration: .8 });

    let current;
    function syncBeat() {
      const index = tl.time() >= tl.labels.floor ? 2 : tl.time() >= tl.labels.openings ? 1 : 0;
      if (current === index) return;
      beats[current]?.removeAttribute('aria-current');
      beats[index].setAttribute('aria-current', 'step');
      current = index;
    }
    syncBeat();
    tl.eventCallback('onUpdate', syncBeat);
    return () => beats[current].removeAttribute('aria-current');
  });
}
