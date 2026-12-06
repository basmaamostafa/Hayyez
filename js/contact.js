import { phrase } from './nav.js';
const KEY='hayyez.contact.drafts';
const form=document.querySelector('#contact-form'),result=form.querySelector('.result'),f=form.elements;
const topics=[['سؤال','Question'],['ملاحظة','Feedback'],['اقتراح','Suggestion'],['طلب مساعدة','Help']];
const rules={
  name:v=>v.trim()?'':phrase('اكتب اسمك.','Enter your name.'),
  email:v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())?'':phrase('اكتب بريدًا إلكترونيًا صحيحًا.','Enter a valid email address.'),
  message:v=>v.trim().length>=5?'':phrase('اكتب رسالتك (٥ أحرف على الأقل).','Write your message (at least 5 characters).')
};
result.querySelector('textarea').setAttribute('aria-label',phrase('نسخة الرسالة','Message copy'));
function check(name,show=true){
  const err=rules[name](f[name].value),el=document.querySelector('#err-'+name);
  if(show){el.textContent=err;f[name].setAttribute('aria-invalid',String(Boolean(err)))}
  return !err;
}

for(const n of Object.keys(rules)){f[n].addEventListener('blur',()=>check(n));f[n].addEventListener('input',()=>{if(f[n].getAttribute('aria-invalid')==='true')check(n)})}
form.addEventListener('change',()=>{result.hidden=true});
form.onsubmit=e=>{
  e.preventDefault();
  const ok=Object.keys(rules).map(n=>check(n)).every(Boolean);
  if(!ok){form.querySelector('[aria-invalid=true]')?.focus();return}
  const topic=phrase(...topics[Number(f.topic.value)]);
  const text=[phrase('الموضوع: ','Subject: ')+topic,phrase('الاسم: ','Name: ')+f.name.value.trim(),phrase('البريد: ','Email: ')+f.email.value.trim(),'',f.message.value.trim()].join('\n');
  let saved=false;
  try{const all=JSON.parse(localStorage.getItem(KEY)||'[]');all.unshift({at:Date.now(),topic,name:f.name.value.trim(),email:f.email.value.trim(),message:f.message.value.trim()});localStorage.setItem(KEY,JSON.stringify(all.slice(0,20)));saved=true}catch{}
  result.querySelector('b').textContent=saved?phrase('حفظنا رسالتك على هذا الجهاز.','Your message is saved on this device.'):phrase('تعذّر الحفظ على هذا الجهاز. يمكنك نسخ الرسالة أدناه.','Could not save on this device. You can copy your message below.');
  result.querySelector('p').textContent=phrase('هذه النسخة التجريبية لا ترسل البريد بعد، فلم تصل الرسالة إلى أحد. يمكنك نسخها واستخدامها كما تريد.','This demo does not send email yet, so the message has not reached anyone. You can copy it and use it as you like.');
  result.querySelector('textarea').value=text;result.hidden=false;result.focus();
};
document.querySelector('#copy-message').onclick=async()=>{
  const ta=result.querySelector('textarea'),p=result.querySelector('p');
  try{await navigator.clipboard.writeText(ta.value);p.textContent=phrase('نُسخت الرسالة.','Message copied.')}
  catch{ta.focus();ta.select();p.textContent=phrase('حدّدنا النص. استخدم أمر النسخ.','Text selected. Use the copy command.')}
};