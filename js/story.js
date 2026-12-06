const desktopStory = '(min-width:821px) and (min-height:620px) and (prefers-reduced-motion:no-preference)';

function createChapter(section, length) {
  section.classList.add('story-running');
  return gsap.timeline({
    defaults:{ease:'none'},
    scrollTrigger:{
      trigger:section, pin:true, start:'top top', end:()=>'+='+Math.round(innerHeight*length),
      scrub:true, invalidateOnRefresh:true, anticipatePin:1, refreshPriority:section.classList.contains('how-story')?8:7
    }
  });
}

function copyBeats(section, timeline, times) {
  const copies = section.querySelectorAll('.story-copy');
  times.slice(1).forEach((at,i)=>{
    timeline.to(copies[i],{autoAlpha:0, y:-6, clipPath:'inset(0 0 100% 0)', duration:.22},at)
      .from(copies[i+1],{autoAlpha:0, y:9, clipPath:'inset(100% 0 0 0)', duration:.32},at+.21);
  });
}

function animateRoom(section) {
  const tl = createChapter(section,3.2);
  const plate = section.querySelector('figure');
  const get = selector => plate.querySelector(selector);
  copyBeats(section,tl,[0,1,2.1]);
  tl.from(get('.hs-wall'),{strokeDashoffset:.94,duration:.62},0)
    .from(get('.hs-opening'),{opacity:0,duration:.32},.27)
    .from(get('.hs-dimension-lines'),{strokeDashoffset:1,duration:.46},.39)
    .from(get('.hs-dim'),{opacity:0, y:5, duration:.35},.47)
    .from(get('.hs-ghost'),{opacity:0,duration:.35},1.14)
    .from(plate.querySelectorAll('.hs-piece'),{
      opacity:0, x:i=>[-40,-90,110,22,-230][i], y:i=>[260,0,-218,-58,14][i], stagger:.14, duration:.44, ease:'expo.out'
    },1.15)
    .from(get('.hs-zones'),{opacity:0,duration:.28},2.25)
    .fromTo(get('.hs-warning'),{opacity:0},{opacity:1,duration:.16},2.36)
    .from(get('.hs-shift'),{opacity:0,duration:.22},2.53)
    .to(get('.hs-desk'),{x:40,duration:.46,ease:'power2.inOut'},2.65)
    .to(get('.hs-warning'),{opacity:0,duration:.32},2.74)
    .from(get('.hs-verdict'),{opacity:0,y:4,duration:.28},3.03)
    .to({}, {duration:.24});
}

const templates = [
  [210,137,690,137,690,317,690,467,450,467,210,467],
  [285,137,615,137,615,317,615,467,450,467,285,467],
  [210,137,690,137,690,317,535,317,535,467,210,467]
];
function interpolatePoints(from,to,t) {
  return from.map((value,i)=>(value+(to[i]-value)*t).toFixed(2)).join(' ');
}
function animateMethods(section) {
  const figures = [...section.querySelectorAll('figure')];
  const screen = figures[0].querySelector('svg');
  const layers = figures.slice(1).map(figure=>{
    const layer = figure.querySelector('.ms-mode').cloneNode(true);
    screen.append(layer);
    return layer;
  });
  const [paper,template,clean] = layers;
  screen.setAttribute('aria-label','من صورة الغرفة إلى مخطط بمقاس ٤٨٠ × ٣٣٠ سم');
  const tl = createChapter(section,3.35);
  copyBeats(section,tl,[0,.98,2.03,3.15]);
  const scan = screen.querySelector('.ms-scanline');
  tl.from(screen.querySelector('.ms-brackets'),{opacity:0,duration:.15},0)
    .fromTo(scan,{opacity:0},{opacity:.85,duration:.08},.04)
    .to(scan,{y:474,duration:.68},.09)
    .to(scan,{opacity:0,duration:.1},.7)
    .from(screen.querySelector('.ms-detection path'),{strokeDashoffset:1,duration:.52},.23)
    .from(screen.querySelectorAll('.ms-tags g'),{opacity:0,y:6,stagger:.09,duration:.18},.52)
    .from(paper,{clipPath:'inset(0 0 100% 0)',duration:.44,ease:'power2.inOut'},1)
    .from(paper.querySelector('.ms-trace'),{strokeDashoffset:1,duration:.55},1.4)
    .from(template,{opacity:0,duration:.32},2.08)
    .from(clean,{opacity:0,duration:.37},3.23);
  const polygon = template.querySelector('polygon');
  const widthLabel = template.querySelector('.ms-width');
  const widthRule = template.querySelector('.ms-width-rule');
  // Interpolate both dimensions and vertices from the same reversible playhead.
  const morph = {phase:0};
  function drawTemplate() {
    const i = Math.min(1,Math.floor(morph.phase));
    const t = morph.phase-i;
    polygon.setAttribute('points',interpolatePoints(templates[i],templates[i+1],t));
    const width = i===0 ? 480-150*t : 330+150*t;
    widthLabel.textContent = Math.round(width)+' cm';
    const inset = (480-width)/2;
    const left = 210+inset, right = 690-inset;
    widthRule.setAttribute('d', 'M'+left+' 100H375M525 100H'+right+'M'+left+' 92V109M'+right+' 92V109');
  }
  drawTemplate();
  tl.to(morph,{phase:1,onUpdate:drawTemplate,duration:.31,ease:'power2.inOut'},2.42)
    .to(morph,{phase:2,onUpdate:drawTemplate,duration:.31,ease:'power2.inOut'},2.84)
    .fromTo(section.querySelector('.story-cta'),{'--cta-fill':'0%'},{'--cta-fill':'100%',duration:.35},3.56)
    .to({}, {duration:.22});
  return ()=>{
    layers.forEach(layer=>layer.remove());
    screen.setAttribute('aria-label','صوّر غرفتك');
  };
}

let media;
export function initStories() {
  if (media || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  media = gsap.matchMedia();
  media.add(desktopStory,()=>{
    const how = document.querySelector('.how-story');
    const start = document.querySelector('.methods-story');
    if (how) animateRoom(how);
    const cleanup = start && animateMethods(start);
    return ()=>{
      cleanup?.();
      how?.classList.remove('story-running');
      start?.classList.remove('story-running');
    };
  });
  document.fonts.ready.then(()=>ScrollTrigger.refresh());
}
initStories();