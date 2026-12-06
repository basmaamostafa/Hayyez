import { currentId, profiles, profileKey, rememberKey, sessionKey, phrase } from './nav.js';
const form=document.querySelector('#entry'), fields=form.elements;
const submit=document.querySelector('#submit-entry'), eye=document.querySelector('#eye');
const query=new URLSearchParams(location.search);
function destination() {
  const next=query.get('next');
  const target=new URL('./'+(['project','room-setup','editor','layouts'].includes(next)?next:'projects')+'.html',location.href);
  for(const name of ['p','r','l','intent','draft','new'])if(query.has(name))target.searchParams.set(name,query.get(name));
  return target;
}
if(profiles()[currentId()])location.replace(destination());
let creating=false;
function error(field,message) {
  fields[field].setAttribute('aria-invalid',String(Boolean(message)));
  document.getElementById('err-'+field).textContent=message;
}
function setMode(create) {
  creating=create;
  document.querySelector('.auth-layout').classList.toggle('creating',create);
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mode==='create')===create)));
  fields.name.disabled=!create; fields.name.required=create;fields.name.closest('label').hidden=!create;
  document.querySelector('#forgot').hidden=create;
  fields.password.autocomplete=create?'new-password':'current-password';
  document.querySelector('#auth-title').textContent=create?phrase('إنشاء حساب','Create an account'):phrase('تسجيل الدخول','Sign in');
  submit.textContent=create?phrase('إنشاء حساب','Create account'):phrase('دخول','Sign in');
  document.querySelector('#door-caption').textContent=create?phrase('افتح الباب لمساحة جديدة.','Open the door to a new space.'):phrase('عُد إلى مساحتك.','Step back into your space.');
  for(const field of ['email','password','name'])error(field,'');
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode==='create'));
setMode(false);
document.querySelector('.mode-switch').setAttribute('aria-label',phrase('الحساب','Account'));
document.querySelector('.providers').setAttribute('aria-label',phrase('طرق تسجيل الدخول','Sign-in options'));
eye.setAttribute('aria-label',phrase('إظهار كلمة المرور','Show password'));
eye.onclick=()=>{
  const show=fields.password.type==='password';
  fields.password.type=show?'text':'password';
  eye.setAttribute('aria-pressed',String(show));
  eye.setAttribute('aria-label',show?phrase('إخفاء كلمة المرور','Hide password'):phrase('إظهار كلمة المرور','Show password'));
};
function note(title,body) {
  const dialog=document.querySelector('#entry-note');
  dialog.querySelector('h2').textContent=title;dialog.querySelector('p').textContent=body;dialog.showModal();
}
document.querySelector('#forgot').onclick=()=>note(phrase('استعادة كلمة المرور','Password recovery'),phrase('استعادة كلمة المرور غير متاحة حاليًا.','Password recovery is currently unavailable.'));
let tipTimer;document.querySelectorAll('[data-provider]').forEach(b=>b.onclick=()=>{const st=document.querySelector('#entry-status');st.textContent=phrase('الدخول عبر '+b.dataset.provider+' غير مفعّل في هذه النسخة التجريبية. استخدم بريدك الإلكتروني أو جرّب مثالًا.',b.dataset.provider+' sign-in is not enabled in this demo. Use your email or try an example.');clearTimeout(tipTimer);tipTimer=setTimeout(()=>{st.textContent=''},5000)});
form.oninput=e=>{if(['name','email','password'].includes(e.target.name))error(e.target.name,'')};
form.onsubmit=async e=>{
  e.preventDefault();
  const email=fields.email.value.trim().toLowerCase(), password=fields.password.value, name=fields.name.value.trim();
  if(creating && !name)error('name',phrase('أدخل اسمك.','Enter your name.'));
  if(!email || !fields.email.validity.valid)error('email',phrase('أدخل بريدًا إلكترونيًا صحيحًا.','Enter a valid email address.'));
  if(password.length<6)error('password',phrase('أدخل ستة أحرف على الأقل.','Enter at least six characters.'));
  const invalid=form.querySelector('[aria-invalid=true]');
  if(invalid){invalid.focus();return}
  submit.disabled=true;
  try{
    const all=profiles(), existing=Object.entries(all).find(([,p])=>p.email.toLowerCase()===email);
    if(creating && existing){error('email',phrase('هذا البريد مسجّل بالفعل.','This email is already registered.'));fields.email.focus();return}
    const salt=creating?crypto.randomUUID():existing?.[1].salt;
    const encoder=new TextEncoder();
    const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
    const bytes=await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt||''),iterations:100000,hash:'SHA-256'},key,256);
    const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    if(!creating && hash!==existing?.[1].hash){error('password',phrase('تحقّق من البريد وكلمة المرور.','Check your email and password.'));fields.password.focus();return}
    const id=creating?crypto.randomUUID():existing[0];
    if(creating){all[id]={name,email,hash,salt,unit:'cm',lang:localStorage.getItem('hayyez.lang')||'ar'};localStorage.setItem(profileKey,JSON.stringify(all))}
    sessionStorage.setItem(sessionKey,id);
    if(fields.remember.checked)localStorage.setItem(rememberKey,id);else localStorage.removeItem(rememberKey);
    location.assign(destination());
  } catch {document.querySelector('#entry-status').textContent=phrase('تعذّر فتح الحساب. حاول مجددًا.','Unable to open the account. Try again.')}
  finally {submit.disabled=false}
};