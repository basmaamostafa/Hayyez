export const profileKey = 'hayyez.demo.profiles.v1';
export const sessionKey = 'hayyez.demo.session';
export const rememberKey = 'hayyez.demo.remember';
export function profiles() { return JSON.parse(localStorage.getItem(profileKey) || '{}'); }
export function currentId() {
  const id = sessionStorage.getItem(sessionKey) || localStorage.getItem(rememberKey);
  if (id) sessionStorage.setItem(sessionKey,id);
  return id;
}
export const guestId='guest';
export const projectKey=id=>'hayyez.demo.projects.v1.'+id;
export const projectStorage=id=>id===guestId?sessionStorage:localStorage;
export function endGuest(){
  for(const key of [projectKey(guestId),'hayyez.editor.guest.v1','hayyez.demo.draft'])sessionStorage.removeItem(key);
}
/* Arabic-only release (Namakken submission): English copy and the switch stay in the code; flip to false to restore them. */
export const ARABIC_ONLY=true;
if(ARABIC_ONLY)document.documentElement.dataset.arabicOnly='1';
function language() {return ARABIC_ONLY ? 'ar' : (profiles()[currentId()]?.lang || localStorage.getItem('hayyez.lang') || 'ar')}
export function phrase(ar,en) {return language() === 'en' ? en : ar}
export function localize(root=document) {
  if(language() !== 'en') return;
  root.querySelectorAll('[data-aria-en]').forEach(el=>el.setAttribute('aria-label',el.dataset.ariaEn));
  root.querySelectorAll('[data-en]').forEach(el => {el.textContent=el.dataset.en});
}
/* Section navigator: one slab per landing section, stacked like floors (ground floor = introduction).
   Shows where the visitor is and jumps straight to any section, skipping the scroll-driven sequences in between. */
function floorNavigator() {
  if(!document.querySelector('.hero-track'))return;
  const floors=[
    ['intro','الرئيسية','Introduction'],['understand','افهم مساحتك','Understand your space'],['how','كيف يعمل','How it works'],
    ['start','صوّر غرفتك','Scan your room'],['plan','جرّب المخطط','Try the planner'],['usecases','حالات الاستخدام','Use cases'],
    ['faq','الأسئلة','Questions'],['cta','ابدأ التخطيط','Start planning']
  ].map(([id,ar,en])=>({id,name:phrase(ar,en),section:document.getElementById(id)})).filter(f=>f.section);
  const slab='<svg viewBox="0 0 34 14" aria-hidden="true"><path class="side" d="M1 6v2.6L17 13.6 33 8.6V6L17 11Z"/><path class="top" d="M17 1 33 6 17 11 1 6Z"/></svg>';
  const two=n=>String(n).padStart(2,'0');
  const root=document.createElement('nav');
  root.className='hz-floors';
  root.setAttribute('aria-label',phrase('أقسام الصفحة','Page sections'));
  root.innerHTML='<button type="button" class="hz-floors-toggle" aria-expanded="false">'+slab+'<span></span><b></b></button><ol>'+
    floors.map((f,i)=>'<li><a href="#'+f.id+'" aria-label="'+phrase('القسم ','Section ')+(i+1)+phrase(' من ',' of ')+floors.length+': '+f.name+'">'+slab+'<span class="lbl"><i>'+two(i+1)+'</i>'+f.name+'</span></a></li>').join('')+'</ol>';
  document.body.append(root);
  const links=[...root.querySelectorAll('ol a')], toggle=root.querySelector('.hz-floors-toggle');
  /* where a section starts: the pin start for pinned sequences, the block top otherwise */
  function start(section){
    if(section.id==='intro')return 0;
    const st=window.ScrollTrigger?.getAll().find(t=>t.pin&&t.trigger===section);
    const top=(section.closest('.pin-spacer')||section).getBoundingClientRect().top+scrollY;
    const max=document.documentElement.scrollHeight-innerHeight;
    return Math.round(Math.min(max,Math.max(0,st?st.start:top)));
  }
  let current=-1, held=null;
  function update(){
    frame=0;
    if(held&&Math.abs(scrollY-held.y)>8)held=null;
    const y=scrollY+innerHeight*.35, starts=floors.map(f=>start(f.section));
    let active=0;
    starts.forEach((s,i)=>{if(s<=y)active=i});
    if(scrollY>=document.documentElement.scrollHeight-innerHeight-4)active=floors.length-1;
    if(held)active=held.i;
    if(active===current)return;
    current=active;
    links.forEach((a,i)=>{
      a.classList.toggle('is-past',i<active);
      if(i===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
    });
    toggle.querySelector('span').textContent=floors[active].name;
    toggle.querySelector('b').textContent=two(active+1)+' / '+two(floors.length);
  }
  let frame=0;
  const schedule=()=>{frame||=requestAnimationFrame(update)};
  /* jump: move instantly, then let every scroll-linked animation catch up to the new position
     (forwards or backwards) so the target section opens on its true starting frame, not a half-played one. */
  function jump(i){
    const target=floors[i].section;
    setOpen(false);
    window.scrollTo({top:start(target),behavior:'instant'});
    const ST=window.ScrollTrigger;
    if(ST){
      ST.update();
      ST.getAll().forEach(t=>{const tw=t.getTween?.();if(tw&&typeof tw.progress==='function')tw.progress(1);if(t.animation&&t.vars.scrub)t.animation.progress(t.progress)});
    }
    target.tabIndex=-1;target.focus({preventScroll:true});
    history.replaceState(null,'','#'+target.id);
    held={i,y:scrollY};current=-1;update();
  }
  links.forEach((a,i)=>a.addEventListener('click',e=>{e.preventDefault();jump(i)}));
  const setOpen=open=>{root.classList.toggle('is-open',open);toggle.setAttribute('aria-expanded',String(open))};
  toggle.onclick=()=>setOpen(!root.classList.contains('is-open'));
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'){setOpen(false);toggle.offsetParent&&toggle.focus()}
    const k=links.indexOf(document.activeElement);
    if(k>-1&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();links[Math.max(0,Math.min(links.length-1,k+(e.key==='ArrowUp'?1:-1)))].focus()}
  });
  document.addEventListener('click',e=>{if(!root.contains(e.target))setOpen(false)});
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',()=>{current=-1;schedule()});
  window.ScrollTrigger?.addEventListener('refresh',()=>{current=-1;schedule()});
  update();
}
export function initNav() {
  const header = document.querySelector('[data-shared-nav]');
  if (!header || header.dataset.ready || document.body.hasAttribute('data-no-shell')) return;
  header.dataset.ready='1';
  const id = currentId(), guest = id===guestId;
  const user = guest ? {name:phrase('ضيف','Guest'),email:phrase('جلسة مؤقتة لا تُحفظ','Temporary session')} : profiles()[id];
  const lang = language();
  if(lang==='en'){
    document.querySelectorAll('.hz-header,.site-footer').forEach(el=>{el.lang='en';el.dir='ltr'});
    if (document.body.hasAttribute('data-public')) {document.documentElement.lang='en'; document.documentElement.dir='ltr'}
    localize();
  }
  const languageButton=header.querySelector('.hz-language');
  if(languageButton){
    languageButton.hidden=ARABIC_ONLY;
    languageButton.textContent=lang==='ar'?'EN':'ع';
    languageButton.setAttribute('aria-label',lang==='ar'?'English':'العربية');
    languageButton.onclick=()=>{
      const next=lang==='ar'?'en':'ar';
      localStorage.setItem('hayyez.lang',next);
      if(user && !guest){const all=profiles();all[id].lang=next;localStorage.setItem(profileKey,JSON.stringify(all))}
      location.reload();
    };
  }
  document.querySelectorAll('.site-footer a').forEach(link=>{
    if(link.pathname===location.pathname)link.setAttribute('aria-current','page');
  });
  /* on the sign-in page itself, the dock's own entry points would only loop back here */
  if(/signin.html$/.test(location.pathname)&&!user)header.querySelector('.hz-dock').hidden=true;
  let frame=0;
  const sync=()=>{frame=0;header.classList.toggle('is-compact',scrollY>120)};
  addEventListener('scroll',()=>{frame||=requestAnimationFrame(sync)},{passive:true});sync();
  const account=header.querySelector('.hz-account');
  if(user){
    document.querySelectorAll('[data-login]').forEach(el=>el.hidden=true);
    document.querySelectorAll('[data-start]').forEach(el=>{el.textContent=phrase('مشاريعي','My projects');el.href=new URL('../pages/projects.html',import.meta.url)});
    account.hidden=false;
    const trigger=account.querySelector('.hz-who'), panel=account.querySelector('.hz-panel');
    const initial=(user.name||'?').trim().charAt(0).toUpperCase();
    account.querySelectorAll('.hz-initial').forEach(el=>el.textContent=initial);
    account.querySelector('.hz-name').textContent=user.name;
    trigger.setAttribute('aria-label',phrase('الحساب: ','Account: ')+user.name);
    panel.querySelector('.hz-card-name').textContent=user.name;panel.querySelector('.hz-card-mail').textContent=user.email;
    if(guest){
      const profile=panel.querySelector('a[href*="#profile"]');
      profile.textContent=phrase('إنشاء حساب لحفظ عملك','Create an account to keep your work');
      profile.href=new URL('../pages/signin.html?mode=create&next=projects',import.meta.url);
      panel.querySelector('[data-signout]').textContent=phrase('إنهاء جلسة الضيف','End guest session');
    }
    const show=open=>{panel.hidden=false;panel.classList.toggle('is-open',open);trigger.setAttribute('aria-expanded',String(open))};
    trigger.onclick=()=>show(!panel.classList.contains('is-open'));
    panel.querySelector('[data-signout]').onclick=()=>{
      if(guest)endGuest();
      sessionStorage.removeItem(sessionKey);localStorage.removeItem(rememberKey);location.replace(new URL('../index.html',import.meta.url));
    };
    document.addEventListener('click',e=>{if(!account.contains(e.target))show(false)});
    account.addEventListener('keydown',e=>{if(e.key==='Escape'){show(false);trigger.focus()}});
  }
  window.addEventListener('pageshow',event=>{if(event.persisted && currentId()!==id)location.reload()});
  floorNavigator();
}
initNav();
