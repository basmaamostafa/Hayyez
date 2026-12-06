import './brand-visual.js';
import './shell.js';
import {phrase, localize} from './nav.js';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const english=phrase('a','b')==='b';
localize();
if(english)$$('[data-aria-en]').forEach(el=>el.setAttribute('aria-label',el.dataset.ariaEn));

/* roving-tabindex tablist with arrow keys; RTL aware */
function tablist(list,onSelect){
  const tabs=$$('[role=tab]',list);
  const select=(tab,focus)=>{tabs.forEach(t=>{const on=t===tab;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1});if(focus)tab.focus();onSelect(tab)};
  tabs.forEach(t=>{
    t.tabIndex=t.getAttribute('aria-selected')==='true'?0:-1;
    t.addEventListener('click',()=>select(t));
    t.addEventListener('keydown',e=>{
      const i=tabs.indexOf(t),rtl=getComputedStyle(list).direction==='rtl';
      const step={ArrowRight:rtl?-1:1,ArrowLeft:rtl?1:-1,ArrowDown:1,ArrowUp:-1}[e.key];
      if(step){e.preventDefault();select(tabs[(i+step+tabs.length)%tabs.length],true)}
      else if(e.key==='Home'){e.preventDefault();select(tabs[0],true)}
      else if(e.key==='End'){e.preventDefault();select(tabs.at(-1),true)}
    });
  });
  return select;
}

/* sheet index rail + scrollspy + progress */
const rail=$('#bk-nav'), sheets=$$('[data-sheet]').filter(s=>s.id!=='cover');
/* sequential sheet numbers regardless of which fragment a sheet comes from; sub-sheets (x.1) follow their parent */
let major=0,minor=0;
sheets.forEach(s=>{
  const no=$('.sheet-no',s);if(!no)return;
  if(no.textContent.includes('.')){minor++;no.textContent=`${String(major).padStart(2,'0')}.${minor}`}
  else{major++;minor=0;no.textContent=String(major).padStart(2,'0')}
});
rail.innerHTML=sheets.map(s=>`<a href="#${s.id}"><i>${$('.sheet-no',s)?.textContent||''}</i><span>${$('h2',s)?.textContent||s.id}</span></a>`).join('');
const links=$$('a',rail), bar=$('.bk-progress i');
let frame=0;
function spy(){
  frame=0;const y=parseFloat(getComputedStyle(sheets[0]).scrollMarginTop)+2;let cur=null;
  sheets.forEach(s=>{if(s.getBoundingClientRect().top<=y)cur=s});
  links.forEach((a,i)=>{if(sheets[i]===cur){if(!a.hasAttribute('aria-current')){a.setAttribute('aria-current','true');if(rail.scrollWidth>rail.clientWidth){rail.scrollBy({left:a.getBoundingClientRect().left-rail.getBoundingClientRect().left-(rail.clientWidth-a.offsetWidth)/2,behavior:'instant'});}const offset=a.getBoundingClientRect().top-rail.getBoundingClientRect().top;if(offset<0||offset+a.offsetHeight>rail.clientHeight)rail.scrollTop+=offset-rail.clientHeight/2;}}else a.removeAttribute('aria-current')});
  const max=document.documentElement.scrollHeight-innerHeight;
  bar.style.transform=`scaleX(${max>0?Math.min(1,scrollY/max):0})`;
}
addEventListener('scroll',()=>{frame||=requestAnimationFrame(spy)},{passive:true});
addEventListener('resize',spy);spy();
rail.addEventListener('click',e=>{
  const a=e.target.closest('a');if(!a)return;e.preventDefault();
  const t=$(a.getAttribute('href'));
  t.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});
  history.replaceState(null,'',a.getAttribute('href'));
  t.tabIndex=-1;t.focus({preventScroll:true});
});

/* foundation */
const fd=$('.fd-tabs');
if(fd)tablist(fd,t=>{$$('.fd-panel').forEach(p=>p.hidden=p.id!==t.getAttribute('aria-controls'))});
const who=$('.fd-toggle');
if(who)tablist(who,t=>{$$('.fd-list').forEach(l=>l.hidden=l.dataset.list!==t.dataset.who)});
$$('.fd-bar i').forEach(i=>{
  const p=i.style.getPropertyValue('--p');
  if(reduce)return;
  i.style.setProperty('--p','50%');
  setTimeout(()=>i.style.setProperty('--p',p),200);
});

/* lockup backgrounds */
const stage=$('.lg-stage');
if(stage){
  const view=$('.lg-view',stage),img=$('.lg-sym',view);
  tablist($('.lg-tabs',stage),t=>{
    const bg=t.dataset.bg;view.dataset.view=bg;
    img.src=bg==='navy'?'../assets/brand/symbol_dark.svg':bg==='white'?'../assets/brand/symbol_light.svg':'../assets/brand/symbol_mono_navy.svg';
  });
}

/* construction layers */
const layers=$$('.cn-layer'), cr=$('.cn-rules');
if(cr){
  const show=l=>layers.forEach(x=>x.classList.toggle('on',x.dataset.layer===l||x.dataset.layer==='grid'&&l==='grid'));
  tablist(cr,t=>show(t.dataset.layer));
  show('grid');
}

/* clear space and minimum size */
const dist=$('#cs-dist');
if(dist){
  const out=$('#cs-dist-out'),st=$('#cs-status'),intr=$('.cs-intruder'),cs=$('#cs-stage');
  const upd=()=>{
    const d=+dist.value, ok=d>=2;
    cs.style.setProperty('--d',d);out.textContent=d.toFixed(2)+'u';
    intr.classList.toggle('bad',!ok);st.className='cs-status '+(ok?'ok':'bad');
    st.textContent=ok?phrase('مساحة الأمان محترمة.','Clear space respected.'):phrase('داخل مساحة الأمان: ابتعد 2u على الأقل.','Inside the clear space. Keep at least 2u away.');
  };
  dist.addEventListener('input',upd);upd();
}
const mr=$('#min-range');
if(mr){
  const sym=$('#min-sym'),lock=$('#min-lock'),out=$('#min-out'),st=$('#min-status');
  const upd=()=>{
    const w=+mr.value, lw=Math.round(w*2.1);
    sym.setAttribute('width',w);sym.setAttribute('height',w*110/160);lock.style.fontSize=(w/1.8)+'px';
    out.textContent=`${w}px · ${lw}px`;
    let c='ok',m=phrase('الحجم مقبول للرمز والتركيب.','Size is fine for the symbol and the lockup.');
    if(w<16){c='bad';m=phrase('أصغر من الحد الأدنى للرمز (16px).','Below the symbol minimum (16px).')}
    else if(lw<96){c='bad';m=phrase('الرمز مقبول، لكن التركيب أصغر من 96px. استخدم الرمز وحده.','The symbol holds, but the lockup is under 96px. Use the symbol alone.')}
    st.className='cs-status '+c;st.textContent=m;
  };
  mr.addEventListener('input',upd);upd();
}

/* correct / incorrect use: tiles built from the official files with CSS transforms only */
const grid=$('#us-grid');
if(grid){
  const L='../assets/brand/symbol_light.svg',D='../assets/brand/symbol_dark.svg',MN='../assets/brand/symbol_mono_navy.svg';
  const photo="url('../assets/brand-guide/photo_warm-living-room.png')";
  const img=(src,extra='')=>`<img class="us-logo" src="${src}" alt="" ${extra}>`;
  const items=[
    ['do','',img(L),'Primary on white','الأساسي على الأبيض'],
    ['do','navy',img(D),'Reversed on navy','المعكوس على الكحلي'],
    ['do','',img(MN),'Single colour on a quiet ground','لون واحد على أرضية هادئة'],
    ['do','photo',`<span class="us-panel"><img src="${D}" alt=""></span>`,'Solid container on imagery','حاوية صلبة فوق الصورة'],
    ['do','',img(L,'style="width:30%"'),'Clear space kept','مساحة الأمان محفوظة'],
    ['dont','s1',img(L),'Mirrored','معكوس أفقيًا'],
    ['dont','s2',img(L),'Rotated','مُدار'],
    ['dont','s3',img(L),'Recoloured','بلون غير معتمد'],
    ['dont','s4',img(L),'Stretched','مُمدّد'],
    ['dont','s5',img(L),'With a shadow','بظلّ'],
    ['dont','photo',img(L),'Over busy imagery','فوق صورة مزدحمة'],
    ['dont','dark-ph',img(L,'style="opacity:.7"'),'Low contrast','تباين ضعيف']
  ];
  grid.innerHTML=items.map(([k,c,inner,en,ar])=>`<li data-kind="${k}"><div class="us-tile ${c}" ${c==='photo'?`style="background-image:${photo}"`:''}>${inner}</div><p class="us-cap"><b>${k==='do'?phrase('صحيح','DO'):phrase('خطأ','DON’T')}</b><span>${phrase(ar,en)}</span></p></li>`).join('');
  tablist($('.us-tabs'),t=>{const f=t.dataset.f;$$('li',grid).forEach(li=>li.hidden=f!=='all'&&li.dataset.kind!==f)});
}

/* motion: one continuous transformation */
const mo=$('.mo-stage');
if(mo){
  let timer;
  const sel=tablist($('.mo-steps',mo),t=>{clearTimeout(timer);mo.dataset.stage=t.dataset.s});
  $('.mo-play',mo).addEventListener('click',()=>{
    const tabs=$$('.mo-steps [role=tab]',mo);let i=0;
    const go=()=>{sel(tabs[i]);if(++i<tabs.length)timer=setTimeout(go,reduce?400:1500)};
    go();
  });
}
