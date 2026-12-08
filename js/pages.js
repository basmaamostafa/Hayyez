import {opening, clearance, doorHits, heights, perspective} from './pages/geometry.js';
const $ = (selector, root = document) => root.querySelector(selector);
const app = $('#workspace');
const dialog = $('#action-dialog');
const page = document.body.dataset.page;
const query = new URLSearchParams(location.search);
const id = () => crypto.randomUUID();
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy = value => structuredClone(value);
const profileKey = 'hayyez.demo.profiles.v1';
const profiles = JSON.parse(localStorage.getItem(profileKey) || '{}');
const userId = sessionStorage.getItem('hayyez.demo.session');
const user = profiles[userId];
const storeKey = 'hayyez.demo.projects.v1.' + (user ? userId : 'guest');
const catalog = [
  ['سرير','الأسرّة',140,190], ['خزانة','الخزائن',110,55], ['مكتب','المكاتب',120,55],
  ['كرسي','الكراسي',45,45], ['أريكة','الأرائك',170,75], ['طاولة','الطاولات',75,60], ['وحدة تخزين','وحدات التخزين',80,40]
];
function piece(type,x,y) {
  return {id:id(),type,x,y,w:catalog[type][2],d:catalog[type][3],h:heights[type]};
}
function exampleRoom() {
  const pieces = [piece(0,52,42),piece(2,355,242),piece(1,302,24)];
  const clear = copy(pieces);
  clear[1].x = 205;
  return {id:'example-room',name:'غرفة النوم',shape:'rectangle',w:480,d:330,door:true,window:true,
    layouts:[{id:'first',name:'التوزيع الأول',pieces},{id:'second',name:'مسار الباب المفتوح',pieces:clear}]};
}
const projects = JSON.parse(localStorage.getItem(storeKey) || 'null') ?? [];
for(const p of projects) if(p.id==='example' && p.name==='المنزل '+String.fromCharCode(1575,1604,1578,1580,1585,1610,1576,1610)) p.name='المنزل';
const project = query.has('p') ? projects.find(p=>p.id===query.get('p')) : projects[0];
const room = query.has('r') ? project?.rooms.find(r=>r.id===query.get('r')) : project?.rooms[0];
let unit = user?.unit || 'cm';
function href(name,params={}) {
  const q = new URLSearchParams(Object.entries(params).filter(([,v])=>v!=null));
  return './' + name + '.html' + (q.size?'?'+q:'');
}
const context = {p:project?.id,r:room?.id};
const link = (title,url,primary=false) => '<a class="btn '+(primary?'main':'')+'" href="'+esc(url)+'">'+esc(title)+'</a>';
const button = (title,action,primary=false) => '<button type="button" class="btn '+(primary?'main':'')+'" data-act="'+esc(action)+'">'+esc(title)+'</button>';
const measure = n => Number((n/(unit==='m'?100:1)).toFixed(2));
const unitText = () => unit==='m'?'م':'سم';
const dims = r => '<bdi class="number">'+measure(r.w)+' × '+measure(r.d)+'</bdi> '+unitText();
function persist() { localStorage.setItem(storeKey,JSON.stringify(projects)); }
function toast(message) {
  $('#toast').textContent=message;
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>$('#toast').textContent='',3500);
}
const signin = (intent) => href('signin',{...Object.fromEntries(query),next:page,intent});
function requireAccount(intent) {
  if (user) return true;
  location.assign(signin(intent));
  return false;
}
function modal(title,body,submit,callback) {
  const opener=document.activeElement;
  dialog.addEventListener('close',()=>{if(!opener.isConnected)document.querySelector('#workspace button, #workspace a')?.focus({preventScroll:true})},{once:true});
  dialog.className='';
  dialog.innerHTML='<form class="stack"><h2 id="action-title">'+esc(title)+'</h2>'+body+'<div class="tools"><button class="btn main">'+esc(submit)+'</button>'+button('إلغاء','cancel')+'</div></form>';
  dialog.showModal();
  const input=$('input',dialog);
  if(input){input.focus();if(['text','url'].includes(input.type))input.select()}else $('[data-act=cancel]',dialog).focus();
  $('[data-act=cancel]',dialog).onclick=()=>dialog.close();
  $('form',dialog).onsubmit=e=>{
    e.preventDefault();
    if(input?.required && !input.value.trim()){input.setCustomValidity('أدخل اسمًا');input.reportValidity();input.oninput=()=>input.setCustomValidity('');return}
    try { callback(input?.value.trim()); dialog.close(); } catch {toast('تعذّر الحفظ على هذا الجهاز. أعد المحاولة.')}
  };
}
const nameModal=(title,value,callback)=>modal(title,'<label class="field">الاسم<input required maxlength="80" value="'+esc(value)+'"></label>','حفظ',callback);
const photo=(file,caption,cls='')=>'<figure class="sheet-art '+cls+'"><img src="../assets/optimized/'+file+'-900.webp" alt=""><figcaption>'+esc(caption)+'</figcaption></figure>';
const empty=(title,actions)=>'<div class="empty stack"><h2>'+esc(title)+'</h2><div class="tools">'+actions+'</div></div>';
function actions(handlers,root=app) {
  root.onclick=e=>{
    const control=e.target.closest('[data-act]');
    if(control && root.contains(control)) handlers[control.dataset.act]?.(control);
  };
}
function steps(names,current) {
  return '<ol class="steps">'+names.map((n,i)=>'<li '+(i===current?'aria-current="step"':'')+'>'+n+'</li>').join('')+'</ol>';
}
function overlaps(a,b) {return a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.d && a.y+a.d>b.y}
function accessZone(p) {
  switch(p.angle||0){
    case 90:return {x:p.x-50,y:p.y,w:50,d:p.d};
    case 180:return {x:p.x,y:p.y-50,w:p.w,d:50};
    case 270:return {x:p.x+p.w,y:p.y,w:50,d:p.d};
    default:return {x:p.x,y:p.y+p.d,w:p.w,d:50};
  }
}
function warnings(r,pieces) {
  const result=[];

  for(const [i,p] of pieces.entries()){
    const name=catalog[p.type][0];
    if(p.x<0||p.y<0||p.x+p.w>r.w||p.y+p.d>r.d||(r.shape==='L' && overlaps(p,{x:r.w*.6,y:0,w:r.w*.4,d:r.d*.4})))result.push(name+' يتجاوز حدود الغرفة.');
    if(r.column && overlaps(p,r.column))result.push(name+' يتداخل مع العمود.');
    if(doorHits(r,p)) result.push(name+' يعيق مساحة فتح الباب.');
    for(const other of pieces.slice(i+1)) if(overlaps(p,other))result.push(name+' يتداخل مع '+catalog[other.type][0]+'.');
    const gap=clearance(r,p,pieces);
    if((p.type===1||p.type===3) && gap<50) result.push((p.type===1?'مساحة فتح الخزانة':'مساحة سحب الكرسي')+' · '+gap+' سم. أبقِ 50 سم أمام القطعة.');
  }
  return [...new Set(result)];
}
function alerts(r,pieces) {
  const msgs=warnings(r,pieces);
  return msgs.length?msgs.map(m=>'<p class="alert">'+m+'</p>').join(''):'<p>مساحات الفتح وحدود القطع سليمة.</p>';
}
function furniture(p,active,interactive,blocked=false) {
  const angle=p.angle||0;
  const [w,d]=angle%180?[p.d,p.w]:[p.w,p.d];
  const origin={0:'0 0',90:p.w+' 0',180:p.w+' '+p.d,270:'0 '+p.d}[angle];
  let detail='';
  if(p.type===0) detail='<rect x="8" y="8" width="'+Math.max(1,w-16)+'" height="'+(d*.18)+'" rx="5"/><path d="M2 '+d*.34+'H'+(w-2)+'"/>';
  if(p.type===1||p.type===6)detail='<path d="M'+w/2+' 2V'+(d-2)+'M3 3L'+w/2+' '+(d-3)+' '+(w-3)+' 3"/>';
  if(p.type===2)detail='<rect x="'+w*.27+'" y="'+d*.15+'" width="'+w*.45+'" height="'+d*.34+'"/>';
  if(p.type===4||p.type===3)detail='<rect x="'+w*.1+'" y="'+d*.25+'" width="'+w*.8+'" height="'+d*.63+'" rx="4"/>';
  return '<g transform="translate('+p.x+' '+p.y+')" '+(interactive?'data-piece="'+p.id+'" tabindex="0" role="button" aria-pressed="'+(active===p.id)+'" aria-label="'+catalog[p.type][0]+'، استخدم الأسهم للتحريك"':'')+'><g transform="translate('+origin+') rotate('+angle+')"><rect width="'+w+'" height="'+d+'" rx="2" fill="'+(blocked?'#f6d7c6':active===p.id?'#a9cbe3':'#d6e6f4')+'" stroke="'+(blocked?'#a63f16':'#365779')+'" stroke-width="'+(active===p.id?3:2)+'"/><g stroke="#476985" fill="none" stroke-width="1.5">'+detail+'</g></g><title>'+catalog[p.type][0]+'</title></g>';
}
function drawing(r,pieces=[],active=null,interactive=false,caption='المخطط الأفقي') {
  const {w,d}=r, door=opening(r), pad=Math.max(w,d)*.12;
  const wall=r.shape==='L'?'M0 0H'+w*.6+'V'+d*.4+'H'+w:'M0 0H'+w;
  const line=wall+'V'+d+'H'+(r.door?w-door:w)+'M'+(r.door?w-door:w)+' '+d+'H0V0';
  const outline=wall+'V'+d+'H0Z';
  const fs=pad*.27;
  return '<figure class="drawing"><svg viewBox="'+[-pad,-pad,w+pad*2,d+pad*1.6].join(' ')+'" '+(interactive?'role="group"':'role="img"')+' aria-label="'+esc(caption)+'"><path d="'+outline+'" fill="#fff" fill-opacity=".68"/><path d="M0 '+(-pad*.45)+'H'+w+'M0 '+(-pad*.58)+'v'+pad*.27+'M'+w+' '+(-pad*.58)+'v'+pad*.27+'" stroke="#55748c" fill="none"/><g font-family="Manrope,sans-serif" font-size="'+fs+'" text-anchor="middle" fill="#294768"><text x="'+w/2+'" y="'+(-pad*.59)+'">'+measure(w)+' '+unit+'</text><text transform="translate('+(-pad*.32)+' '+d/2+') rotate(-90)">'+measure(d)+' '+unit+'</text></g><path d="'+line+'" fill="none" stroke="#102943" stroke-width="6"/>'+
    (r.window?'<path d="M'+w*.16+' 0h'+w*.26+'" stroke="#83a9c3" stroke-width="7"/><path d="M'+w*.16+' 0h'+w*.26+'" stroke="white" stroke-width="2"/>':'')+
    (r.column?'<rect x="'+r.column.x+'" y="'+r.column.y+'" width="'+r.column.w+'" height="'+r.column.d+'" fill="var(--slate)"/>':'')+
    (r.door?'<g transform="'+(r.hinge==='left'?'translate('+w+' 0) scale(-1 1)':'')+'"><path d="M'+w+' '+d+'h-'+door+'a'+door+' '+door+' 0 0 1 '+door+' -'+door+'Z" fill="#e6eef4" stroke="#56768f" stroke-dasharray="4 3"/><path d="M'+(w-door)+' '+d+'H'+w+'" stroke="white" stroke-width="7"/></g>':'')+
    pieces.filter(p=>p.type===1||p.type===3).map(p=>{const z=accessZone(p);return '<rect x="'+z.x+'" y="'+z.y+'" width="'+z.w+'" height="'+z.d+'" fill="var(--ice)" fill-opacity=".35" stroke="var(--steel)" stroke-dasharray="4 4"/>'}).join('')+
    pieces.map(p=>furniture(p,active,interactive,warnings(r,[p]).some(m=>!m.includes('50')) || pieces.some(q=>p!==q && overlaps(p,q)))).join('')+'</svg><figcaption><span>'+esc(caption)+'</span><span>'+dims(r)+'</span></figcaption></figure>';
}

function guide() {
  let stage=0;
  const r=exampleRoom(), items=copy(r.layouts[0].pieces);
  const names=['افهم المساحة','حرّك المكتب','راجع الاقتراح','صحّح المسار'];
  const instructions=['تتبّع الجدارين وخطّي القياس. يمثّل القوس عند الزاوية مساحة فتح الباب.','قرّب المكتب من الباب ولاحظ كيف تتغيّر مساحة الفتح.','المكتب داخل قوس الباب. نقله نحو منتصف الجدار يترك مساحة لفتح الباب.','جرّب الموضع المقترح، ثم راجع التنبيه على المخطط.'];
  items[1].x=205;
  function render(){
    const blocked=warnings(r,items).length>0;
    app.innerHTML=steps(names,stage)+'<div class="split guide-layout"><div class="panel stack"><h2>'+names[stage]+'</h2><p>'+instructions[stage]+'</p>'+
      (stage===3?alerts(r,items):'')+'<div class="tools">'+(stage===3&&!blocked?link('ابدأ التخطيط',href('signin',{next:'projects'}),true):button(['استكشف موضع المكتب','حرّك المكتب نحو الباب','جرّب التصحيح','أبعد المكتب عن الباب'][stage],'next',true))+'</div><a class="link" href="'+href('signin',{next:'projects'})+'">تخطَّ التجربة</a></div><div class="visual stack">'+photo('room_layoutB_clear_v1','غرفة النوم · مثال إرشادي','guide-photo')+drawing(r,items,items[1].id,false,'غرفة النوم')+'</div></div>';
    actions({next(){if(stage===1)items[1].x=355;if(stage===3)items[1].x=205;stage=Math.min(3,stage+1);render();$('.panel h2').tabIndex=-1;$('.panel h2').focus({preventScroll:true})}});
  }
  render();
}
async function digest(password,salt) {
  const bytes=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',bytes.encode(password),'PBKDF2',false,['deriveBits']);
  const hash=await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes.encode(salt),iterations:100000,hash:'SHA-256'},key,256);
  return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
}
const authField=(name,label,type='text',mode='')=>'<label class="field">'+label+'<input name="'+name+'" type="'+type+'" autocomplete="'+mode+'" required aria-describedby="err-'+name+'"><span class="field-error" id="err-'+name+'" aria-live="polite"></span></label>';
function signinPage() {
  if(user){location.replace(href('projects'));return}
  let create=false;
  function render(){
    app.innerHTML='<div class="split"><div class="panel stack"><div role="tablist" aria-label="الوصول إلى الحساب" class="tools">'+['تسجيل الدخول','إنشاء حساب'].map((t,i)=>'<button class="choice" id="auth-'+i+'" role="tab" aria-controls="auth-form" aria-selected="'+(i===Number(create))+'" tabindex="'+(i===Number(create)?0:-1)+'">'+t+'</button>').join('')+'</div><form class="stack" id="auth-form" role="tabpanel" aria-labelledby="auth-'+Number(create)+'" novalidate>'+
      (create?authField('name','الاسم','text','name'):'')+authField('email','البريد الإلكتروني','email','email')+authField('password','كلمة المرور','password',create?'new-password':'current-password')+
      '<p class="note">يُحفظ حسابك ومشروعاتك في هذا المتصفح.</p><button class="btn main">'+(create?'إنشاء حساب':'تسجيل الدخول')+'</button></form><p>يمكن للضيف الاستكشاف. يتطلب إنشاء مشروع وحفظه حسابًا.</p><a class="link" href="'+href('guide')+'">متابعة كضيف ←</a></div>'+photo('room-empty','مساحتك قبل ترتيب الأثاث')+'</div>';
    function tab(i){create=Boolean(i);render();$('#auth-'+i).focus()}
    app.querySelectorAll('[role=tab]').forEach((el,i)=>{el.onclick=()=>tab(i);el.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();tab(e.key==='Home'?0:e.key==='End'?1:1-i)}}});
    const form=$('form',app);
    const error=(name,msg)=>{const field=form.elements[name];field.setAttribute('aria-invalid',String(!!msg));$('#err-'+name).textContent=msg};
    form.oninput=e=>error(e.target.name,'');
    form.onsubmit=async e=>{
      e.preventDefault();
      const email=form.elements.email.value.trim().toLowerCase(), password=form.elements.password.value;
      if(create)error('name',form.elements.name.value.trim()?'':'أدخل اسم الحساب.');
      error('email',email && form.elements.email.validity.valid?'':'أدخل بريدًا إلكترونيًا صحيحًا.');
      error('password',password.length>=6?'':'أدخل ستة أحرف على الأقل.');
      const invalid=$('[aria-invalid=true]',form);if(invalid){invalid.focus();return}
      const existing=Object.entries(profiles).find(([,p])=>p.email===email);
      if(create&&existing){error('email','هذا البريد مسجّل على الجهاز. اختر تسجيل الدخول.');return}
      if(!create&&!existing){error('email','لا يوجد حساب محلي بهذا البريد. اختر إنشاء حساب.');return}
      const submit=$('button',form); submit.disabled=true;
      try {
        const salt=create?id():existing[1].salt;
        const hash=await digest(password,salt);
        if(!create && hash!==existing[1].hash){error('password','كلمة المرور غير مطابقة.');return}
        const key=create?id():existing[0];
        if(create){profiles[key]={name:form.elements.name.value.trim(),email,hash,salt,unit:'cm',lang:'ar'};localStorage.setItem(profileKey,JSON.stringify(profiles))}
        sessionStorage.setItem('hayyez.demo.session',key);
        const next=query.get('next');
        const dest=['projects','project','editor','layouts','room-setup','account'].includes(next)?next:'projects';
        location.assign(href(dest,{p:query.get('p'),r:query.get('r'),l:query.get('l'),draft:query.get('draft'),intent:query.get('intent')}));
      } catch {toast('تعذّر فتح الحساب المحلي. أعد المحاولة.')} finally {submit.disabled=false}
    };
  }
  render();
}
function projectsPage(){
  if(!projects.length) app.innerHTML='<div class="split opening">'+empty('أنشئ مشروعك الأول',button('إنشاء مشروع','new',true))+photo('room-empty','مساحتك قبل ترتيب الأثاث')+'</div>';
  else app.innerHTML='<div class="row"><p>مشروعاتك على هذا الجهاز</p>'+button('إنشاء مشروع','new',true)+'</div>'+
    (projects.length?'<div class="cards">'+projects.map(p=>'<article class="card project-card">'+(p.id==='example'?'<img class="project-cover" src="../assets/optimized/room_layoutB_clear_v1-900.webp" alt="غرفة النوم">':'')+'<div class="project-info">'+(p.rooms[0]?drawing(p.rooms[0],p.rooms[0].layouts[0]?.pieces, null,false,p.rooms[0].name):'')+'<h2>'+esc(p.name)+'</h2><p>عدد الغرف · '+p.rooms.length+'</p><div class="tools">'+link('فتح المشروع',href('project',{p:p.id}),true)+'<button class="btn" data-act="rename" data-id="'+p.id+'">إعادة تسمية</button><button class="btn" data-act="delete" data-id="'+p.id+'">حذف</button></div></div></article>').join('')+'</div>':empty('أنشئ مشروعك الأول',button('إنشاء مشروع','new',true)));
  actions({new(){if(requireAccount('create'))nameModal('إنشاء مشروع','',name=>{const p={id:id(),name,rooms:[]};projects.push(p);persist();location.assign(href('project',{p:p.id}))})},
    rename(el){if(!requireAccount())return;const p=projects.find(x=>x.id===el.dataset.id);nameModal('إعادة تسمية المشروع',p.name,name=>{p.name=name;persist();projectsPage()})},
    delete(el){if(!requireAccount())return;const i=projects.findIndex(x=>x.id===el.dataset.id);modal('حذف المشروع؟','<p>سيُحذف «'+esc(projects[i].name)+'» مع غرفه وتوزيعاته من هذا الجهاز.</p>','تأكيد الحذف',()=>{projects.splice(i,1);persist();projectsPage()})}});
}
if(page==='projects' && user && query.get('intent')==='create'){
  query.delete('intent');
  history.replaceState(null,'',href('projects',Object.fromEntries(query)));
  queueMicrotask(()=>$('[data-act=new]')?.click());
}
function projectPage(){
  if(!project){app.innerHTML=empty('اختر مشروعًا',link('مشاريعي',href('projects'),true));return}
  document.querySelector('h1').textContent=project.name;
  app.innerHTML='<div class="row"><a class="link" href="'+href('projects')+'">العودة إلى مشاريعي</a>'+link('إضافة غرفة',href('room-setup',{p:project.id}),true)+'</div>'+
    (project.rooms.length?'<div class="cards">'+project.rooms.map(r=>'<article class="card">'+drawing(r,r.layouts[0]?.pieces,null,false,'مخطط الغرفة')+'<h2>'+esc(r.name)+'</h2><p>التوزيعات المحفوظة · '+r.layouts.length+'</p><div class="tools">'+link('فتح التوزيعات',href('layouts',{p:project.id,r:r.id}),true)+link('فتح المحرر',href('editor',{p:project.id,r:r.id}))+link('تعديل الغرفة',href('room-setup',{p:project.id,r:r.id}))+'<button class="btn" data-act="rename" data-id="'+r.id+'">تسمية الغرفة</button></div></article>').join('')+'</div>':empty('أضف الغرفة الأولى',link('بدء إعداد غرفة',href('room-setup',{p:project.id}),true)));
  actions({rename(el){if(!requireAccount())return;const r=project.rooms.find(x=>x.id===el.dataset.id);nameModal('تسمية الغرفة',r.name,name=>{r.name=name;persist();projectPage()})}});
}

const shapes={rectangle:'مستطيل',square:'مربع',L:'شكل L'};
const option=(value,text,current)=>'<option value="'+esc(value)+'" '+(value===current?'selected':'')+'>'+esc(text)+'</option>';
function fixtures(r){
    const number=(label,name,value,min,max)=>'<label class="field">'+label+' (سم)<input type="number" required name="'+name+'" min="'+min+'" max="'+max+'" value="'+value+'"></label>';
    return (r.door?'<div class="fields">'+number('عرض الباب','doorWidth',opening(r),30,r.w)+'<label class="field">مفصلة الباب<select name="hinge">'+option('right','يمين',r.hinge||'right')+option('left','يسار',r.hinge)+'</select></label></div>':'')+
      '<label><input name="column" type="checkbox" '+(r.column?'checked':'')+'> عمود ثابت</label>'+
      (r.column?'<div class="fields">'+['x','y','w','d'].map((k,i)=>number(['الموضع الأفقي','الموضع الرأسي','عرض العمود','عمق العمود'][i],'col-'+k,r.column[k],i<2?0:1,i%2?r.d:r.w)).join('')+'</div>':'');
}
function setup(){
  if(user&&!project){app.innerHTML=empty('أنشئ مشروعًا لإضافة الغرفة',link('مشاريعي',href('projects'),true));return}
  const existing=query.has('r')?room:null;
  const r=existing?copy(existing):{id:id(),name:'غرفة جديدة',w:480,d:330,door:true,window:true,shape:'rectangle',layouts:[]};
  let method='template',review=!!existing,files=[];
  const methods={camera:'تصوير بالهاتف',upload:'رفع صور أو مخطط',template:'قالب جاهز'};
  function render(){
    const selected=(a,b)=>a===b?'true':'false';
    app.innerHTML=steps(['طريقة البدء','مراجعة وتأكيد'],Number(review))+'<div class="split"><form class="panel stack"><h2>'+(review?'راجع مخطط الغرفة':'كيف تبدأ غرفتك؟')+'</h2>'+
      (!review?'<div class="tools">'+Object.entries(methods).map(([k,v])=>'<button type="button" class="choice" data-method="'+k+'" aria-pressed="'+selected(method,k)+'">'+v+'</button>').join('')+'</div>':'')+
      (!review&&method==='camera'?'<label class="field">التقط صورة للغرفة<input type="file" accept="image/*" capture="environment"></label><p>التقط زوايا الغرفة والفتحات، ثم أدخل قياساتها.</p>':'')+
      (!review&&method==='upload'?'<label class="field">اختر صورًا من جهازك<input type="file" accept="image/*" multiple></label><p class="file-note">استعن بالصور لضبط الشكل والقياسات يدويًا.</p>':'')+
      (!review&&method==='template'?'<div class="templates">'+Object.entries(shapes).map(([k,v])=>'<button type="button" class="choice" data-shape="'+k+'" aria-pressed="'+selected(r.shape,k)+'"><svg viewBox="0 0 64 46" aria-hidden="true"><path d="'+({square:'M14 5H50V41H14Z',rectangle:'M5 7H59V39H5Z',L:'M5 6H35V20H58V39H5Z'}[k])+'"/></svg>'+v+'</button>').join('')+'</div>':'')+
      (review?'<label class="field">شكل الغرفة<select name="shape">'+Object.entries(shapes).map(([k,v])=>option(k,v,r.shape)).join('')+'</select></label>':'')+
      '<div class="fields">'+['w','d'].map((k,i)=>'<label class="field">'+['العرض','العمق'][i]+' ('+unitText()+')<input name="'+k+'" type="number" min="'+measure(150)+'" max="'+measure(2000)+'" step="'+measure(1)+'" value="'+measure(r[k])+'" required '+(k==='d'&&r.shape==='square'?'readonly':'')+'></label>').join('')+'</div>'+
      (review?'<label class="field">اسم الغرفة<input name="roomName" value="'+esc(r.name)+'" required maxlength="80"></label><fieldset><legend>'+(method==='template'?'عناصر الغرفة':'عناصر الغرفة')+'</legend>'+['door','window'].map((k,i)=>'<label><input type="checkbox" name="'+k+'" '+(r[k]?'checked':'')+'> '+['باب','نافذة'][i]+' </label>').join('')+'</fieldset>'+fixtures(r)+'<p class="note">تحقّق من قياس مرجعي على أرض الواقع قبل اعتماد الأبعاد.</p><label><input type="checkbox" required> أؤكد شكل الغرفة وقياساتها</label>':'')+
      '<div class="tools"><button class="btn main">'+(review?'افتح المحرر':'راجع الغرفة')+'</button>'+(review?button('العودة','back'):'')+'</div></form><div class="visual stack">'+'<div class="reference-strip" id="references"></div>'+'<div id="preview">'+drawing(r,[],null,false,shapes[r.shape])+'</div></div></div>';
    const form=$('form',app);
    function references(){const strip=$('#references');strip.replaceChildren(...files.map(f=>{const img=new Image();img.src=f.url;img.alt=f.name;return img}))}
    references();
    function preview(){ $('#preview').innerHTML=drawing(r,[],null,false,shapes[r.shape]); }
    const formFocus=name=>app.querySelector('[name="'+name+'"]').focus();
    form.oninput=e=>{
      const f=e.target;
      if(f.name==='shape'){
        r.shape=f.value;
        form.elements.d.readOnly=r.shape==='square';
        if(r.shape==='square'){r.d=r.w;form.elements.d.value=measure(r.d)}
      }else if(['w','d'].includes(f.name)&&f.value&&f.validity.valid){
        r[f.name]=Math.round(Number(f.value)*(unit==='m'?100:1));
        if(r.shape==='square'){r.d=r.w;form.elements.d.value=measure(r.d)}
      }else if(f.name==='roomName'){r.name=f.value;f.setCustomValidity('')}
      else if(f.name==='door'||f.name==='window')r[f.name]=f.checked;
      else if(f.type==='file'){
        for(const file of f.files)if(file.type.startsWith('image/'))files.push({name:file.name,url:URL.createObjectURL(file)});
        references();
      }else if(f.name==='hinge')r.hinge=f.value;
      else if(f.name==='doorWidth' && f.validity.valid)r.doorWidth=Number(f.value);
      else if(f.name==='column'){r.column=f.checked?{x:0,y:0,w:35,d:35}:null;render();formFocus('column');return}
      else if(f.name.startsWith('col-') && f.validity.valid)r.column[f.name.slice(4)]=Number(f.value);
      if(f.name==='door'){render();formFocus('door');return}
      preview();
    };
    app.querySelectorAll('[data-shape]').forEach(b=>b.onclick=()=>{r.shape=b.dataset.shape;if(r.shape==='square')r.d=r.w;render();$('[data-shape="'+r.shape+'"]').focus()});
    app.querySelectorAll('[data-method]').forEach(b=>b.onclick=()=>{method=b.dataset.method;files.forEach(f=>URL.revokeObjectURL(f.url));files=[];render();$('[data-method="'+method+'"]').focus()});
    actions({back(){review=false;render()}});
    form.onsubmit=e=>{
      e.preventDefault();
      if(!review){if(method!=='template'&&!files.length){$('input[type=file]').required=true;$('input[type=file]').reportValidity();return}review=true;render();$('h2',app).tabIndex=-1;$('h2',app).focus();return}
      if(!r.name.trim()){form.elements.roomName.setCustomValidity('أدخل اسمًا');form.elements.roomName.reportValidity();return}
      if(user){const previous=project.rooms;project.rooms=existing?previous.map(item=>item.id===r.id?r:item):[...previous,r];try{persist()}catch{project.rooms=previous;toast('تعذّر الحفظ. أعد المحاولة.');return}location.assign(href('editor',{p:project.id,r:r.id}))}
      else{sessionStorage.setItem('hayyez.demo.draft',JSON.stringify(r));location.assign(href('editor',{draft:'1'}))}
    };
  }
  render();
}
function layouts(){
  if(!room){app.innerHTML=empty('اختر غرفة لعرض توزيعاتها',link('مشاريعي',href('projects'),true));return}
  const options=room.layouts;
  const open=l=>href('editor',{...context,l:l.id});
  function render(){
    app.innerHTML='<div class="row"><div><a class="link" href="'+href('project',{p:project.id})+'">'+esc(project.name)+'</a> / '+esc(room.name)+'</div><div class="tools">'+(options.length>1?button('قارن توزيعين','compare'):'')+link('توزيع جديد',href('editor',{...context,new:'1'}),true)+'</div></div><div id="comparison"></div>'+
      (options.length?'<div class="cards">'+options.map(l=>'<article class="card">'+drawing(room,l.pieces,null,false,room.name)+'<h2>'+esc(l.name)+'</h2>'+alerts(room,l.pieces)+'<div class="tools">'+link('فتح في المحرر',open(l),true)+'<button class="btn" data-act="rename" data-id="'+l.id+'">إعادة تسمية</button><button class="btn" data-act="delete" data-id="'+l.id+'">حذف</button></div></article>').join('')+'</div>':empty('لا توجد توزيعات محفوظة',link('افتح المحرر',href('editor',context),true)));
    actions({compare(){comparison(options[0].id,options[1].id);$('#comparison select').focus()},
      rename(b){if(!requireAccount())return;const l=options.find(x=>x.id===b.dataset.id);nameModal('إعادة تسمية التوزيع',l.name,name=>{l.name=name;persist();render()})},
      delete(b){if(!requireAccount())return;const i=options.findIndex(x=>x.id===b.dataset.id);modal('حذف التوزيع؟','<p>سيُحذف «'+esc(options[i].name)+'» من هذه الغرفة.</p>','تأكيد الحذف',()=>{options.splice(i,1);persist();render()})}});
  }
  function comparison(a,b,three=false){
    const target=$('#comparison');
    target.innerHTML='<div class="row"><h2 class="section-title">مقارنة التوزيعات</h2><button class="choice" data-view>'+ (three?'المخطط الأفقي':'منظور الغرفة')+'</button></div><div class="side-by-side">'+[a,b].map((key,i)=>{
      const l=options.find(x=>x.id===key);return '<div class="panel stack"><label class="field">'+(i?'الخيار الثاني':'الخيار الأول')+'<select>'+options.filter(x=>x.id!==(i?a:b)).map(x=>option(x.id,x.name,key)).join('')+'</select></label>'+(three?perspective(room,l.pieces,furniture):drawing(room,l.pieces,null,false,l.name))+alerts(room,l.pieces)+'</div>'
    }).join('')+'</div><button class="btn section-title">إغلاق المقارنة</button>';
    target.querySelectorAll('select').forEach((el,i)=>el.onchange=()=>{comparison(i?a:el.value,i?el.value:b,three);target.querySelectorAll('select')[i].focus()});
    $('[data-view]',target).onclick=()=>{comparison(a,b,!three);$('[data-view]',target).focus()};
    $('.section-title.btn',target).onclick=()=>{target.replaceChildren();$('[data-act=compare]').focus()};
  }
  render();
}

function editor(){
  const draft=query.has('draft')?JSON.parse(sessionStorage.getItem('hayyez.demo.draft')||'null'):null;
  const r=draft||room;
  if(!r){app.innerHTML=empty('اختر غرفة لبدء التخطيط',link('إعداد غرفة',href('room-setup',{p:project?.id}),true));return}
  let layout=query.has('new')?null:query.has('l')?r.layouts.find(l=>l.id===query.get('l')):r.layouts[0];
  let pieces=copy(layout?.pieces||[]),active=pieces[0]?.id,mode='2D',dirty=false,drag=null;
  let sheet=null;
  const undo=[], redo=[];
  let snapshot=JSON.stringify(pieces), zoom=1;
  const savedState=snapshot;
  function record(){const state=JSON.stringify(pieces);if(state!==snapshot){undo.push(snapshot);if(undo.length>100)undo.shift();redo.length=0;snapshot=state}}
  function restore(from,to){if(!from.length)return;to.push(snapshot);snapshot=from.pop();pieces=JSON.parse(snapshot);if(!current())active=pieces[0]?.id;changed();draw()}
  const current=()=>pieces.find(p=>p.id===active);
  const changed=()=>{dirty=JSON.stringify(pieces)!==savedState;$('#dirty').textContent=dirty?'تعديلات غير محفوظة':''};
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
  app.innerHTML='<div class="row"><div><a class="link" href="'+href('project',{p:project?.id})+'">'+esc(project?.name||'مثال')+'</a> / '+esc(r.name)+' <small id="dirty"></small></div><div class="tools">'+button('حفظ باسم','save-as',true)+(layout?button('تحديث التوزيع','save'):'')+link('التوزيعات المحفوظة',href('layouts',context))+'</div></div><div class="editor-grid"><div class="stack"><div class="row"><h2>'+esc(r.name)+'</h2><div class="tools"><button class="choice" data-act="2D" aria-label="مخطط ثنائي الأبعاد">2D</button><button class="choice" data-act="3D" aria-label="معاينة ثلاثية الأبعاد">3D</button><label>الوحدة <select id="unit">'+option('cm','سم',unit)+option('m','م',unit)+'</select></label></div></div><div class="canvas-tools tools">'+button('تراجع','undo')+button('إعادة','redo')+button('تكبير','zoom-in')+button('تصغير','zoom-out')+'</div><div id="board" tabindex="0" aria-label="مخطط الغرفة"></div><div id="distance" class="clearance"></div><div class="tools mobile-tools">'+button('مكتبة الأثاث','library')+button('خصائص القطعة','props')+'</div><div class="panel stack"><h3>التنبيهات والاقتراحات</h3><div aria-live="polite" id="alerts"></div><div id="proposal"></div></div></div><aside class="stack" id="editor-tools"></aside></div>';
  const board=$('#board');
  function library(){return '<div class="panel stack catalog"><h3>مكتبة الأثاث</h3><div class="library">'+catalog.map((c,i)=>'<button class="choice symbol-choice" data-act="add-'+i+'"><svg aria-hidden="true" viewBox="-8 -8 '+(c[2]+16)+' '+(c[3]+16)+'">'+furniture({type:i,x:0,y:0,w:c[2],d:c[3]})+'</svg><span>'+c[0]+'</span></button>').join('')+'</div>'+button('إضافة قطعة من مرجع','reference')+'</div>'}
  function reference(){
    modal('إضافة قطعة من مرجع','<label class="field">نوع القطعة<select name="type">'+catalog.map((c,i)=>option(String(i),c[0],'0')).join('')+'</select></label><label class="field">رابط المنتج<input name="url" type="url" pattern="https?://.+" placeholder="https://"></label><label class="field">صورة القطعة<input name="image" type="file" accept="image/*"></label><p>أدخل قياسات المنتج في خصائص القطعة.</p>','إضافة قطعة',()=>{
      const form=$('form',dialog),p=piece(Number(form.elements.type.value),20,20);
      p.reference=form.elements.url.value || form.elements.image.files[0]?.name || '';
      pieces.push(p);active=p.id;mode='2D';edit();
    });
  }
  function props(){
    const p=current();
    if(!p)return '<div class="panel"><h3>خصائص القطعة</h3><p>أضف قطعة من المكتبة أو اختر قطعة في المخطط.</p></div>';
    return '<div class="panel stack"><h3>خصائص القطعة · '+catalog[p.type][0]+'</h3>'+(p.reference?'<p class="reference-name">'+esc(p.reference)+'</p>':'')+'<div class="fields">'+['w','d','h','x','y'].map((k,i)=>'<label class="field">'+['العرض','العمق','الارتفاع','الموضع الأفقي','الموضع الرأسي'][i]+' ('+unitText()+')<input type="number" data-prop="'+k+'" min="'+measure(i<3?20:0)+'" max="'+measure(2000)+'" step="'+measure(1)+'" value="'+measure(p[k]??heights[p.type])+'"></label>').join('')+'</div><div class="tools">'+button('تدوير ٩٠°','rotate')+button('حذف القطعة','remove')+'</div></div>';
  }
  function tools(){
    $('#editor-tools').innerHTML=library()+props();
    if(sheet)$('#sheet-content',dialog).innerHTML=sheet==='library'?library():props();
  }
  function solution(locked,nearWindow){
    const issueCount=warnings(r,pieces).length;
    let best=null,score=Infinity;
    for(const p of pieces){
      if(p.id===locked)continue;
      for(let y=10;y<=r.d-p.d;y+=Math.max(20,Math.ceil(r.d/18)))for(let x=10;x<=r.w-p.w;x+=Math.max(20,Math.ceil(r.w/24))){
        const moved={...p,x,y};
        const count=warnings(r,pieces.map(item=>item===p?moved:item)).length;
        const windowDistance=nearWindow && p.type===2 && r.window ? Math.hypot(x-r.w*.25,y) : 0;
        if(count>issueCount || (!issueCount && !nearWindow) || (count===issueCount && !(nearWindow&&p.type===2&&windowDistance<Math.hypot(p.x-r.w*.25,p.y))))continue;
        const cost=count*100000+windowDistance+Math.hypot(x-p.x,y-p.y)*.05;
        if(cost<score){best=moved;score=cost}
      }
    }
    return best;
  }
  let proposed;
  function feedback(withProposal=true){
    const selected=current();
    $('#distance').textContent=selected?catalog[selected.type][0]+' · المساحة أمام القطعة '+clearance(r,selected,pieces)+' سم':'';
    const report=alerts(r,pieces);
    if($('#alerts').dataset.report!==report){$('#alerts').innerHTML=report;$('#alerts').dataset.report=report}
    if(!withProposal){$('#proposal').replaceChildren();return}
    proposed=null;
    $('#proposal').innerHTML=pieces.length?'<div class="tools"><label><input id="lock" type="checkbox" '+(!current()?'disabled':'')+'> تثبيت القطعة المحددة</label>'+(r.window?'<label><input id="near" type="checkbox"> المكتب قرب النافذة</label>':'')+button('اقترح توزيعًا','propose')+'</div>':'';
  }
  function propose(){
    proposed=solution($('#lock')?.checked?active:null,$('#near')?.checked);
    $('#proposal').innerHTML=proposed?drawing(r,pieces.map(p=>p.id===proposed.id?proposed:p),proposed.id,false,'الموضع المقترح')+'<p>نقل '+catalog[proposed.type][0]+' إلى الموضع المحدد على المخطط.</p>'+button('طبّق الموضع المقترح','suggest')+button('العودة','dismiss'):'<p>لا يتوفر موضع أفضل ضمن القياسات والتفضيلات الحالية.</p>'+button('العودة','dismiss');
  }
  function draw(){
    board.innerHTML=mode==='2D'?drawing(r,pieces,active,true,'اسحب القطعة أو حرّكها بمفاتيح الأسهم'):perspective(r,pieces,furniture);
    for(const m of ['2D','3D'])$('[data-act="'+m+'"]').setAttribute('aria-pressed',String(m===mode));
    board.firstElementChild.style.width=(zoom*100)+'%';
    for(const [act,off] of [['undo',!undo.length],['redo',!redo.length],['zoom-in',zoom>=2],['zoom-out',zoom<=1]]) $('[data-act="'+act+'"]').disabled=off;
    tools();feedback();
  }
  function edit(){record();changed();draw()}
  function openSheet(kind){
    sheet=kind;
    dialog.className='sheet';
    dialog.innerHTML='<div class="row"><h2 id="action-title">'+(kind==='library'?'مكتبة الأثاث':'خصائص القطعة')+'</h2>'+button('إغلاق','close')+'</div><div id="sheet-content"></div>';
    tools();dialog.showModal();
  }
  dialog.addEventListener('close',()=>{sheet=null});
  function save(asNew){
    if(!user){
      const resume={...r,layouts:[{id:'resume',name:'توزيع جديد',pieces}]};
      sessionStorage.setItem('hayyez.demo.draft',JSON.stringify(resume));
      dirty=false;location.assign(href('signin',{next:'editor',draft:'1',p:project?.id}));return;
    }
    if(!project){toast('اختر مشروعًا لحفظ الغرفة.');return}
    const commit=name=>{
      const saved={id:asNew||!layout?id():layout.id,name,pieces:copy(pieces)};
      const next=copy(projects);
      const parent=next.find(p=>p.id===project.id);
      let dest=parent.rooms.find(x=>x.id===r.id);
      if(!dest){dest={...copy(r),id:id(),layouts:[]};parent.rooms.push(dest)}
      const i=dest.layouts.findIndex(x=>x.id===saved.id);
      if(i<0)dest.layouts.push(saved);else dest.layouts[i]=saved;
      localStorage.setItem(storeKey,JSON.stringify(next));
      dirty=false;location.replace(href('editor',{p:parent.id,r:dest.id,l:saved.id}));
    };
    if(asNew||!layout)nameModal('حفظ التوزيع باسم','',commit);
    else{try{commit(layout.name)}catch{toast('تعذّر الحفظ. أعد المحاولة.')}}
  }
  function handle(action){
    if(action==='propose'){propose();$('#proposal button')?.focus();return}
    if(action==='dismiss'){feedback();$('[data-act=propose]')?.focus();return}
    if(action==='reference'){if(dialog.open){sheet=null;dialog.close()}reference();return}
    if(action==='undo'){restore(undo,redo);return}
    if(action==='redo'){restore(redo,undo);return}
    if(action.startsWith('zoom-')){zoom=Math.max(1,Math.min(2,zoom+(action==='zoom-in'?.25:-.25)));draw();return}
    if(action==='close'){dialog.close();return}
    if(action==='library'||action==='props'){openSheet(action);return}
    if(action==='2D'||action==='3D'){mode=action;draw();return}
    if(action==='save'||action==='save-as'){save(action==='save-as');return}
    if(action.startsWith('add-')){
      const p=piece(Number(action.slice(4)),20,20);pieces.push(p);active=p.id;mode='2D';if(dialog.open)dialog.close();edit();return;
    }
    const p=current();
    if(action==='suggest'&&proposed){Object.assign(pieces.find(x=>x.id===proposed.id),proposed);active=proposed.id;edit()}
    if(action==='rotate'&&p){[p.w,p.d]=[p.d,p.w];p.angle=((p.angle||0)+90)%360;edit()}
    if(action==='remove'&&p){pieces=pieces.filter(x=>x!==p);active=pieces[0]?.id;edit()}
  }
  for(const root of [app,dialog]){
    root.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)handle(b.dataset.act)});
    root.addEventListener('change',e=>{
      const f=e.target;
      if(f.id==='unit'){unit=f.value;draw();return}
      if(!f.dataset.prop||!current())return;
      if(!f.value||!f.validity.valid){f.reportValidity();return}
      current()[f.dataset.prop]=Math.round(Number(f.value)*(unit==='m'?100:1));edit();
      const dest=dialog.open?dialog:app;$('[data-prop="'+f.dataset.prop+'"]',dest)?.focus();
    });
  }
  function point(e){
    const svg=$('svg',board);
    return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  }
  board.onpointerdown=e=>{
    const g=e.target.closest('[data-piece]');if(!g||e.button!==0)return;
    e.preventDefault();active=g.dataset.piece;const p=current(),pos=point(e);
    draw();const target=$('[data-piece="'+active+'"]',board);target.focus({preventScroll:true});
    board.setPointerCapture(e.pointerId);drag={dx:pos.x-p.x,dy:pos.y-p.y};
  };
  board.onpointermove=e=>{
    if(!drag)return;
    const pos=point(e),p=current();p.x=Math.round(Math.max(0,Math.min(r.w,pos.x-drag.dx)));p.y=Math.round(Math.max(0,Math.min(r.d,pos.y-drag.dy)));
    $('[data-piece="'+p.id+'"]',board).setAttribute('transform','translate('+p.x+' '+p.y+')');changed();feedback(false);
  };
  board.onlostpointercapture=()=>{if(drag){drag=null;record();draw();$('[data-piece="'+active+'"]',board)?.focus({preventScroll:true})}};
  app.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea')||!(e.ctrlKey||e.metaKey))return;const key=e.key.toLowerCase();if(key==='z'||key==='y'){e.preventDefault();handle(key==='y'||e.shiftKey?'redo':'undo')}});
  board.onkeydown=e=>{
    const g=e.target.closest('[data-piece]');if(!g)return;
    const dirs={ArrowRight:[5,0],ArrowLeft:[-5,0],ArrowDown:[0,5],ArrowUp:[0,-5]};
    if(e.key.toLowerCase()==='r'){e.preventDefault();active=g.dataset.piece;handle('rotate');$('[data-piece="'+active+'"]',board).focus();return}
    const shift=dirs[e.key];if(!shift&&![' ','Enter'].includes(e.key))return;
    e.preventDefault();active=g.dataset.piece;const p=current();
    if(shift){p.x=Math.max(0,Math.min(r.w,p.x+shift[0]));p.y=Math.max(0,Math.min(r.d,p.y+shift[1]));record();changed()}
    draw();$('[data-piece="'+active+'"]',board).focus({preventScroll:true});
  };
  draw();
}

function account(){
  if(!user){
    app.innerHTML='<div class="split">'+empty('افتح حسابك',link('تسجيل الدخول',href('signin',{next:'account'}),true))+
      photo('room_livingroom_rearrange_v1','الغرف والتوزيعات مرتبطة بحسابك المحلي')+'</div>';
    return;
  }
  app.innerHTML='<div class="split"><form class="panel stack"><h2>بيانات الحساب</h2><label class="field">الاسم<input name="name" required maxlength="80" value="'+esc(user.name)+'"></label><label class="field">البريد الإلكتروني<input name="email" type="email" required value="'+esc(user.email)+'"></label><h3>تفضيلات العرض</h3><div class="fields"><label class="field">اللغة<select name="lang">'+option('ar','العربية',user.lang)+option('en','English',user.lang)+'</select></label><label class="field">وحدة القياس<select name="unit">'+option('cm','سنتيمتر',unit)+option('m','متر',unit)+'</select></label></div><button class="btn main">حفظ الإعدادات</button><button class="link" type="button" id="signout">تسجيل الخروج</button></form>'+photo('room_livingroom_rearrange_v1','غرفة المعيشة')+'</div>';
  const form=$('form',app);
  form.onsubmit=e=>{
    e.preventDefault();
    const name=form.elements.name.value.trim(),email=form.elements.email.value.trim().toLowerCase();
    if(!name){form.elements.name.focus();return}
    if(Object.entries(profiles).some(([k,p])=>k!==userId&&p.email===email)){form.elements.email.setCustomValidity('هذا البريد مرتبط بحساب آخر.');form.elements.email.reportValidity();return}
    Object.assign(user,{name,email,lang:form.elements.lang.value,unit:form.elements.unit.value});
    localStorage.setItem(profileKey,JSON.stringify(profiles));location.reload();
  };
  $('#signout').onclick=()=>{sessionStorage.removeItem('hayyez.demo.session');location.replace(href('signin'))};
  form.elements.email.oninput=()=>form.elements.email.setCustomValidity('');
}
if (!user && !['guide','signin'].includes(page)) location.replace(signin(query.get('intent')));
else ({guide,signin:signinPage,projects:projectsPage,project:projectPage,'room-setup':setup,editor,layouts,account})[page]();

// The planner stores room content in its original language. Translate interface strings only.
function enableEnglish(){
  const entries=`الملف الشخصي والإعدادات|Profile and settings
انتقل إلى المحتوى|Skip to content
التجربة الإرشادية|Guided example
تفاصيل المشروع|Project details
إعداد الغرفة|Room setup
محرر الغرفة|Room editor
التوزيعات المحفوظة|Saved layouts
مشاريعي|My projects
الصفحة الرئيسية|Home page
الرئيسية|Home
حيز، الرئيسية|Hayyez home
التنقل الرئيسي|Main navigation
فتح فهرس الموقع|Open site navigation
فهرس حيز|Site navigation
روابط التذييل|Footer links
المنتج|Product
افهم مساحتك|Understand your space
حدود الغرفة والفتحات|Room boundaries and openings
كيف يعمل|How it works
خطوات تخطيط مساحتك|Room planning steps
جرّب قبل أن تنقل|Try before moving
اختبر حركة قطعة أثاث|Test furniture placement
حالات الاستخدام|Use cases
من التجهيز إلى إعادة الترتيب|Furnishing and rearranging
الأسئلة|Questions
تفاصيل تجربة التخطيط|Planning questions
حرّك الأثاث في غرفة جاهزة|Move furniture in a furnished room
افتح مشروعاتك وغرفك|Open your projects and rooms
راجع الشكل والقياسات|Review shape and dimensions
المحرر|Editor
رتّب القطع وافحص الحركة|Arrange furniture and check clearance
قارن خيارات الغرفة|Compare room layouts
الحساب|Account
بياناتك وتفضيلات القياس|Profile and measurement preferences
جرّب مثالًا|Try an example
ابدأ التخطيط|Start planning
سرير|Bed
الأسرّة|Beds
خزانة|Wardrobe
الخزائن|Wardrobes
مكتب|Desk
المكاتب|Desks
كرسي|Chair
الكراسي|Chairs
أريكة|Sofa
الأرائك|Sofas
طاولة|Table
الطاولات|Tables
وحدة تخزين|Storage unit
وحدات التخزين|Storage units
غرفة النوم|Bedroom
التوزيع الأول|First layout
مسار الباب المفتوح|Clear doorway
المنزل|Home
إلغاء|Cancel
أدخل اسمًا|Enter a name
تعذّر الحفظ على هذا الجهاز. أعد المحاولة.|Could not save on this device. Try again.
الاسم|Name
حفظ|Save
يتجاوز حدود الغرفة.|extends beyond the room.
يعيق مساحة فتح الباب.|blocks the doorway.
يتداخل مع|overlaps
يعيق فتح الخزانة.|blocks wardrobe access.
مساحات الفتح وحدود القطع سليمة.|Openings and furniture footprints are clear.
، استخدم الأسهم للتحريك|, use the arrow keys to move
المخطط الأفقي|Floor plan
افهم المساحة|Read the room
حرّك المكتب|Move the desk
راجع الاقتراح|Review the suggestion
صحّح المسار|Clear the doorway
تتبّع الجدارين وخطّي القياس. يمثّل القوس عند الزاوية مساحة فتح الباب.|Follow the walls and dimension lines. The arc in the corner marks the door swing.
قرّب المكتب من الباب ولاحظ كيف تتغيّر مساحة الفتح.|Move the desk closer to the door and check the opening.
المكتب داخل قوس الباب. نقله نحو منتصف الجدار يترك مساحة لفتح الباب.|The desk blocks the door swing. Moving it toward the middle of the wall clears the opening.
جرّب الموضع المقترح، ثم راجع التنبيه على المخطط.|Try the suggested position, then check the alert.
استكشف موضع المكتب|Find the desk
حرّك المكتب نحو الباب|Move the desk toward the door
جرّب التصحيح|Try the adjustment
أبعد المكتب عن الباب|Move the desk away
تخطَّ التجربة|Skip the example
مثال إرشادي|Guided example
الوصول إلى الحساب|Account access
تسجيل الدخول|Sign in
إنشاء حساب|Create account
البريد الإلكتروني|Email
كلمة المرور|Password
يُحفظ حسابك ومشروعاتك في هذا المتصفح.|Your account and projects stay in this browser.
إنشاء حساب|Create account
يمكن للضيف الاستكشاف. يتطلب إنشاء مشروع وحفظه حسابًا.|Guests can explore. Create an account to make and save projects.
متابعة كضيف|Continue as guest
مساحتك قبل ترتيب الأثاث|Your space before furnishing
أدخل اسم الحساب.|Enter an account name.
أدخل بريدًا إلكترونيًا صحيحًا.|Enter a valid email address.
أدخل ستة أحرف على الأقل.|Enter at least six characters.
هذا البريد مسجّل على الجهاز. اختر تسجيل الدخول.|This email is registered on this device. Choose sign in.
لا يوجد حساب محلي بهذا البريد. اختر إنشاء حساب.|No local account uses this email. Choose create account.
كلمة المرور غير مطابقة.|The password does not match.
تعذّر فتح الحساب المحلي. أعد المحاولة.|Could not open the local account. Try again.
مشروعاتك على هذا الجهاز|Projects on this device
إنشاء مشروع|Create project
عدد الغرف|Rooms
فتح المشروع|Open project
إعادة تسمية|Rename
حذف|Delete
أنشئ مشروعك الأول|Create your first project
إعادة تسمية المشروع|Rename project
حذف المشروع؟|Delete project?
سيُحذف|Delete
مع غرفه وتوزيعاته من هذا الجهاز.|and its rooms and layouts from this device.
تأكيد الحذف|Confirm deletion
اختر مشروعًا|Select a project
العودة إلى مشاريعي|Back to my projects
إضافة غرفة|Add room
مخطط الغرفة|Room plan
فتح التوزيعات|Open layouts
فتح المحرر|Open editor
تسمية الغرفة|Rename room
أضف الغرفة الأولى|Add your first room
بدء إعداد غرفة|Start room setup
مستطيل|Rectangle
مربع|Square
شكل L|L-shaped
أنشئ مشروعًا لإضافة الغرفة|Create a project to add a room
غرفة جديدة|New room
تصوير بالهاتف|Phone capture
رفع صور أو مخطط|Upload images or plan
قالب جاهز|Room template
طريقة البدء|Starting method
مراجعة وتأكيد|Review and confirm
راجع مخطط الغرفة|Review the room plan
كيف تبدأ غرفتك؟|How would you like to start?
التقط زوايا الغرفة والفتحات، ثم أدخل قياساتها.|Capture corners and openings, then enter measurements.
اختر صورًا من جهازك|Choose images on this device
استعن بالصور لضبط الشكل والقياسات يدويًا.|Use your images to set the shape and dimensions manually.
شكل الغرفة|Room shape
العرض|Width
العمق|Depth
اسم الغرفة|Room name
عناصر الغرفة|Room elements
عناصر الغرفة|Room elements
باب|Door
نافذة|Window
تحقّق من قياس مرجعي على أرض الواقع قبل اعتماد الأبعاد.|Check a real reference measurement before confirming the dimensions.
أؤكد شكل الغرفة وقياساتها|I confirm the room shape and dimensions
افتح المحرر|Open editor
راجع الغرفة|Review room
العودة|Back
زوايا الغرفة|Room corners
اختر غرفة لعرض توزيعاتها|Select a room to view its layouts
قارن توزيعين|Compare layouts
توزيع جديد|New layout
فتح في المحرر|Open in editor
لا توجد توزيعات محفوظة|No saved layouts
إعادة تسمية التوزيع|Rename layout
حذف التوزيع؟|Delete layout?
من هذه الغرفة.|from this room.
مقارنة التوزيعات|Compare layouts
الخيار الثاني|Second option
الخيار الأول|First option
إغلاق المقارنة|Close comparison
اختر غرفة لبدء التخطيط|Select a room to start planning
إعداد غرفة|Set up a room
تعديلات غير محفوظة|Unsaved changes
مثال|Example
حفظ باسم|Save as
تحديث التوزيع|Update layout
مخطط ثنائي الأبعاد|2D floor plan
معاينة ثلاثية الأبعاد|3D preview
الوحدة|Unit
مكتبة الأثاث|Furniture library
خصائص القطعة|Item properties
التنبيهات والاقتراحات|Alerts and suggestions
أضف قطعة من المكتبة أو اختر قطعة في المخطط.|Add a library item or select furniture on the plan.
الموضع الأفقي|Horizontal position
الموضع الرأسي|Vertical position
تدوير ٩٠°|Rotate 90°
حذف القطعة|Remove item
نقل|Move
إلى موضع يقلّل التعارضات في المخطط.|to a position with fewer conflicts.
طبّق الموضع المقترح|Apply suggested position
اسحب القطعة أو حرّكها بمفاتيح الأسهم|Drag furniture or use the arrow keys
منظور الغرفة|Room perspective
إغلاق|Close
اختر مشروعًا لحفظ الغرفة.|Select a project to save this room.
حفظ التوزيع باسم|Save layout as
تعذّر الحفظ. أعد المحاولة.|Could not save. Try again.
افتح حسابك|Access your account
الغرف والتوزيعات مرتبطة بحسابك المحلي|Rooms and layouts belong to your local account
بيانات الحساب|Account details
تفضيلات العرض|Display preferences
اللغة|Language
وحدة القياس|Measurement unit
سنتيمتر|Centimetres
متر|Metres
حفظ الإعدادات|Save preferences
غرفة المعيشة|Living room
هذا البريد مرتبط بحساب آخر.|Another account uses this email.
سم|cm
م|m`.split('\n').map(line=>line.split('|'));
  const terms=new Map(entries);
  const pattern=new RegExp('(?<![\\u0600-\\u065f])('+[...terms.keys()].sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.()?]/g,'\\$&')).join('|')+')(?![\\u0620-\\u065f])','gu');
  const translate=s=>s.replace(pattern,word=>terms.get(word));
  function visit(node){
    if(node.nodeType===Node.TEXT_NODE){const result=translate(node.data);if(result!==node.data)node.data=result;return}
    if(node.nodeType!==Node.ELEMENT_NODE||node.matches('script,style,[translate=no],.lockup,.file-note'))return;
    for(const attr of ['title','aria-label'])if(node.hasAttribute(attr))node.setAttribute(attr,translate(node.getAttribute(attr)));
    node.childNodes.forEach(visit);
  }
  document.documentElement.lang='en';document.documentElement.dir='ltr';
  document.title=translate(document.title);document.body.dataset.title=translate(document.body.dataset.title);
  visit(document.body);
  new MutationObserver(changes=>{for(const change of changes){if(change.type==='characterData')visit(change.target);else change.addedNodes.forEach(visit)}})
    .observe(document.body,{childList:true,subtree:true,characterData:true});
}
if(user?.lang==='en' && !document.documentElement.dataset.arabicOnly)enableEnglish();
