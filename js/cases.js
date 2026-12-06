// The door clearance is the horizontal distance from its free edge to the jamb.
// Rotating the leaf as the sofa moves lets both measurements share one playhead.
function animateClearance(timeline, room, at) {
  const leaf = room.querySelector('.uc-leaf');
  const rule = room.querySelector('.uc-gap');
  const label = room.querySelector('.uc-gap-value');
  const clearance = {cm:12};
  function draw() {
    const tip = 90 - clearance.cm;
    const angle = -Math.acos(tip / 90) * 180 / Math.PI;
    leaf.setAttribute('transform', `rotate(${angle} 0 330)`);
    rule.setAttribute('d', `M${tip} 347H90M${tip} 340V354M90 340V354`);
    label.setAttribute('x', (tip + 90) / 2);
    label.textContent = Math.round(clearance.cm) + ' cm';
  }
  draw();
  timeline.to(clearance,{cm:62,duration:.48,ease:'power2.inOut',onUpdate:draw},at);
  return () => { clearance.cm = 62; draw(); };
}

function pinCases(section, select) {
  const find = selector => section.querySelector(selector);
  const chapters = [...section.querySelectorAll('.uc-chapter')];

  section.classList.add('uc-pinned');
  const tl = gsap.timeline({
    defaults:{ease:'none'},
    scrollTrigger:{trigger:section,pin:true,start:'top top',end:()=>'+='+innerHeight*4.5,
      scrub:true,invalidateOnRefresh:true,anticipatePin:1,refreshPriority:5,
      onUpdate:self=>select(Math.min(2,Math.floor(self.progress*3)))}
  });
  chapters.forEach((chapter,i)=>{
    const start = i * 1.5;
    tl.addLabel('answer-' + i, start + 1.26);
    tl.from(chapter.querySelector('.uc-verdict'),{opacity:0,y:4,duration:.14},start+1.08);
    if (i > 0) {
      tl.to(chapters[i-1],{autoAlpha:0,duration:.18},start-.09)
        .from(chapter,{autoAlpha:0,duration:.18},start-.09);
    }
  });
  tl.fromTo(find('.uc-environment'),{xPercent:-1,yPercent:1},{xPercent:2,yPercent:-2,duration:4.5},0)
    .fromTo(find('.uc-sweep'),{xPercent:-65},{xPercent:125,duration:4.5},0)
    .from(find('.uc-trace'),{strokeDashoffset:.87,duration:.44},0)
    .from(find('.uc-openings'),{opacity:0,duration:.2},.22)
    .from(find('.uc-room-rules'),{opacity:0,duration:.18},.3)
    .fromTo(find('.uc-lane'),{opacity:0},{opacity:.88,duration:.16},.42)
    .to(find('.uc-lane'),{opacity:.42,duration:.27},.58)
    .from(section.querySelectorAll('.uc-place'),{y:-18,opacity:0,duration:.23,stagger:.12,ease:'power2.out'},.58);
  const living = chapters[1];
  tl.from(living.querySelectorAll('.uc-shift'),{x:-40,duration:.48,ease:'power2.inOut'},1.99)
    .from(living.querySelector('.uc-swing'),{stroke:'#c2410c',duration:.18},2.21);
  const resetClearance = animateClearance(tl,living,1.99);
  const cabinet = chapters[2];
  tl.from(cabinet.querySelectorAll('.uc-drag'),{x:-42,opacity:.55,duration:.52,ease:'power2.inOut'},3.43)
    .from(cabinet.querySelector('.uc-doors'),{opacity:0,duration:.22},3.89);
  return { timeline:tl, cleanup() {section.classList.remove('uc-pinned');resetClearance();} };
}

function setupQuestions(section) {
  const tabs = [...section.querySelectorAll('[role="tab"]')];
  const panels = [...section.querySelectorAll('[role="tabpanel"]')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let pinned;
  let active = -1;

  function select(index) {
    if (active === index) return;
    active = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].inert = section.classList.contains('uc-pinned') && i !== index;
    });
  }

  function navigate(index) {
    if (pinned) {
      const trigger = pinned.timeline.scrollTrigger;
      const top = trigger.labelToScroll('answer-' + index);
      window.scrollTo({top, behavior:'smooth'});
    } else {
      select(index);
      panels[index].scrollIntoView({block:'start', behavior:motion.matches ? 'instant' : 'smooth'});
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => navigate(index));
    tab.addEventListener('keydown', event => {
      const next = {ArrowLeft:(index+1)%tabs.length, ArrowRight:(index+tabs.length-1)%tabs.length,
        Home:0, End:tabs.length-1}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].focus({preventScroll:true});
      navigate(next);
    });
  });

  gsap.matchMedia().add({wide:'(min-width:821px)', reduced:'(prefers-reduced-motion:reduce)', all:'all'}, context => {
    active = -1;
    if (context.conditions.wide && !context.conditions.reduced) {
      pinned = pinCases(section,select);
      select(Math.min(2, Math.floor(pinned.timeline.scrollTrigger.progress*3)));
      return () => {pinned.cleanup(); pinned = null;};
    }
    function update() {
      const index = panels.findIndex(panel => panel.getBoundingClientRect().bottom > innerHeight * .45);
      select(index < 0 ? panels.length-1 : index);
    }
    update();
    window.addEventListener('scroll', update, {passive:true});
    return () => window.removeEventListener('scroll', update);
  });
}

const casesSection = document.querySelector('#usecases.uc');
if (casesSection && window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  setupQuestions(casesSection);
  document.fonts.ready.then(()=>ScrollTrigger.refresh());
}