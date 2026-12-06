export const profileKey = 'hayyez.demo.profiles.v1';
export const sessionKey = 'hayyez.demo.session';
export const rememberKey = 'hayyez.demo.remember';
export function profiles() { return JSON.parse(localStorage.getItem(profileKey) || '{}'); }
export function currentId() {
  const id = sessionStorage.getItem(sessionKey) || localStorage.getItem(rememberKey);
  if (id) sessionStorage.setItem(sessionKey,id);
  return id;
}
function language() {return profiles()[currentId()]?.lang || localStorage.getItem('hayyez.lang') || 'ar'}
export function phrase(ar,en) {return language() === 'en' ? en : ar}
export function localize(root=document) {
  if(language() !== 'en') return;
  root.querySelectorAll('[data-aria-en]').forEach(el=>el.setAttribute('aria-label',el.dataset.ariaEn));
  root.querySelectorAll('[data-en]').forEach(el => {el.textContent=el.dataset.en});
}
function chapterIndex() {
  const index = document.querySelector('#chapter-index');
  if (!index) return;
  const sections = [...document.querySelectorAll('main > section, main > .pin-spacer > section')];
  let frame;
  function update() {
    frame = 0;
    const active = sections.findLast(section => (section.closest('.pin-spacer') || section).getBoundingClientRect().top <= innerHeight*.43);
    index.textContent = active?.dataset.navLabel || ({faq:'الأسئلة الشائعة',cta:'ابدأ التخطيط'})[active?.id] || 'الرئيسية';
  }
  function request() {frame ||= requestAnimationFrame(update)}
  update();
  addEventListener('scroll',request,{passive:true});
  addEventListener('resize',request);
  window.ScrollTrigger?.addEventListener('refresh',request);
}
export function initNav() {
  const header = document.querySelector('[data-shared-nav]');
  if (!header || header.dataset.ready || document.body.hasAttribute('data-no-shell')) return;
  header.dataset.ready='1';
  const id = currentId(), user = profiles()[id];
  const lang = language();
  if(lang==='en'){
    document.querySelectorAll('.hz-header,.site-footer').forEach(el=>{el.lang='en';el.dir='ltr'});
    if (document.body.hasAttribute('data-public')) {document.documentElement.lang='en'; document.documentElement.dir='ltr'}
    localize();
  }
  const languageButton=header.querySelector('.hz-language');
  languageButton.textContent=lang==='ar'?'EN':'ع';
  languageButton.setAttribute('aria-label',lang==='ar'?'English':'العربية');
  languageButton.onclick=()=>{
    const next=lang==='ar'?'en':'ar';
    localStorage.setItem('hayyez.lang',next);
    if(user){const all=profiles();all[id].lang=next;localStorage.setItem(profileKey,JSON.stringify(all))}
    location.reload();
  };
  header.querySelectorAll('.hz-links a').forEach(link=>{
    if(link.pathname===location.pathname)link.setAttribute('aria-current','page');
  });
  /* fold / unfold */
  const toggle=header.querySelector('.hz-toggle');
  const setOpen=open=>{header.classList.toggle('is-open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?phrase('إغلاق القائمة','Close menu'):phrase('القائمة','Menu'))};
  toggle.onclick=()=>setOpen(!header.classList.contains('is-open'));
  const progress = document.querySelector('.hz-reading');
  let frame=0;
  const sync=()=>{frame=0;const compact=scrollY>120;header.classList.toggle('is-compact',compact);if(progress){const range=document.documentElement.scrollHeight-innerHeight;progress.value=range>0?scrollY/range:0}};
  addEventListener('scroll',()=>{frame||=requestAnimationFrame(sync)},{passive:true});addEventListener('resize',sync);sync();
  const account=header.querySelector('.hz-account');
  if(user){
    document.querySelectorAll('[data-login]').forEach(el=>el.hidden=true);
    document.querySelectorAll('[data-start]').forEach(el=>{el.textContent=phrase('مشروعاتي','My projects');el.href=new URL('../pages/projects.html',import.meta.url)});
    account.hidden=false;
    const trigger=account.querySelector('.hz-who'), panel=account.querySelector('.hz-panel');
    const initial=(user.name||'?').trim().charAt(0).toUpperCase();
    account.querySelectorAll('.hz-initial').forEach(el=>el.textContent=initial);
    account.querySelector('.hz-name').textContent=user.name;
    panel.querySelector('.hz-card-name').textContent=user.name;panel.querySelector('.hz-card-mail').textContent=user.email;
    const show=open=>{panel.hidden=false;panel.classList.toggle('is-open',open);trigger.setAttribute('aria-expanded',String(open))};
    trigger.onclick=()=>show(!panel.classList.contains('is-open'));
    panel.querySelector('[data-signout]').onclick=()=>{
      sessionStorage.removeItem(sessionKey);localStorage.removeItem(rememberKey);location.replace(new URL('../index.html',import.meta.url));
    };
    document.addEventListener('click',e=>{if(!account.contains(e.target))show(false)});
    account.addEventListener('keydown',e=>{if(e.key==='Escape'){show(false);trigger.focus()}});
  }
  header.addEventListener('keydown',e=>{if(e.key==='Escape'&&header.classList.contains('is-open')){setOpen(false);toggle.focus()}});
  document.addEventListener('click',e=>{if(header.classList.contains('is-open')&&!header.contains(e.target))setOpen(false)});
  window.addEventListener('pageshow',event=>{if(event.persisted && currentId()!==id)location.reload()});
  chapterIndex();
}
initNav();
