import { projectKey, phrase, profiles, profileKey, currentId } from '../nav.js';
import { hashPassword } from '../account.js';
import { thumbnail as renderThumbnail } from '../editor/graphics.js';
import { normalizeRoom, area } from '../editor/model.js';
import { escapeHTML as esc, nameDialog, confirmDialog } from './dialog.js';

const app = document.getElementById('workspace');
const page = document.body.dataset.page;
const query = new URLSearchParams(location.search);
const userId = currentId();
const lang = phrase('ar', 'en');
document.documentElement.lang = lang;
document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
document.body.dataset.title = phrase(document.body.dataset.title, document.body.dataset.titleEn);

function thumbnail(room) {
  return renderThumbnail(room).replace(/aria-label="[^"]*"/, 'aria-label="' + phrase('مخطط الغرفة', 'Room plan') + '"');
}
const storeKey = projectKey(userId);
const read = () => JSON.parse(localStorage.getItem(storeKey) || '[]');
const fmt = new Intl.NumberFormat(lang === 'ar' ? 'ar-u-nu-arab' : 'en', { maximumFractionDigits:2 });
const num = n => fmt.format(n);
const paths = {
  plus:'M12 5v14m-7-7h14', arrow:'m9 5-7 7 7 7M2 12h19', folder:'M2 7V5h7l3 3h10v12H2Z',
  camera:'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
  upload:'M12 16V3m-5 5 5-5 5 5M3 15v6h18v-6', shape:'M3 3h10v7h8v11H3z',
  more:'M4 12h2m5 0h2m5 0h2', grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  remove:'m6 6 12 12m0-12L6 18', image:'M3 3h18v18H3z m1 16 5-6 4 4 3-5 5 7 M8 8h.01',
  shapeSmall:'M3 4h18v16H3z M7 20v-4h5', chevron:'m14 7-5 5 5 5'
};
const icon = (name,size=20) => `<svg class="j-icon-${name}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`;
function href(name, params={}) {
  const search = new URLSearchParams(params);
  return './' + name + '.html' + (search.size ? '?' + search : '');
}
function update(fn) {
  const all = read();
  fn(all);
  localStorage.setItem(storeKey, JSON.stringify(all));
}
const projectId = query.get('p');
const getProject = all => all.find(p=>p.id === projectId);
function roomCount(n) {
  if (lang === 'en') return n === 0 ? 'No rooms' : num(n) + (n === 1 ? ' room' : ' rooms');
  return n===0 ? 'لا توجد غرف' : n===1 ? 'غرفة واحدة' : n===2 ? 'غرفتان' : num(n)+(n<11?' غرف':' غرفة'); }
function arrangements(n) {
  if (lang === 'en') return n === 0 ? 'No saved layouts' : num(n) + (n === 1 ? ' saved layout' : ' saved layouts');
  return n===0 ? 'بلا ترتيبات محفوظة' : n===1 ? 'ترتيب محفوظ' : n===2 ? 'ترتيبان محفوظان' : num(n)+(n<11?' ترتيبات محفوظة':' ترتيبًا محفوظًا'); }
function crumbs(items) {
  return '<nav class="j-crumb" aria-label="' + phrase('مسار التنقل', 'Breadcrumb') + '">'+items.map(([label,url])=>url?`<a href="${esc(url)}">${esc(label)}</a>`:`<span aria-current="page">${esc(label)}</span>`).join(icon('chevron',14))+'</nav>';
}
function action(label, act, url) {
  return url ? `<a class="btn main j-primary" href="${esc(url)}">${icon('plus',17)}${label}</a>` : `<button class="btn main j-primary" data-action="${act}">${icon('plus',17)}${label}</button>`;
}
function menu(name,id) {
  return `<details class="j-menu" data-id="${esc(id)}"><summary aria-label="${phrase('خيارات ', 'Options for ')}${esc(name)}">${icon('more')}</summary><div><button data-action="rename">${phrase('إعادة تسمية', 'Rename')}</button><button data-action="delete">${phrase('حذف', 'Delete')}</button></div></details>`;
}
function emptyBoard(isProject, actionHTML) {
  return `<section class="j-empty"><div class="j-empty-sign" aria-hidden="true">
    <svg viewBox="0 0 200 115" fill="none"><g stroke="currentColor"><path opacity=".26" stroke-dasharray="3 4" d="M6 92h188M6 26h188M40 6v100m120-100v100"/><path stroke-width="2" d="${isProject?'M40 91V29h45l12 10h62v52z M48 28v-7h45l12 10h48v7':'M40 92V25h120v67h-38m-24 0H40 M99 91V68a24 24 0 0 1 24 24'}"/></g></svg>
    </div><h2>${isProject?phrase('أنشئ مشروعك الأول', 'Create your first project'):phrase('أضف غرفتك الأولى', 'Add your first room')}</h2>
    <p>${isProject?phrase('اجمع غرف المساحة الواحدة وترتيباتها في مشروع.', 'Keep the rooms and layouts for one space together in a project.'):phrase('ابدأ بشكل الغرفة أو بصورة، ثم اضبط قياساتها وأضف الأثاث.', 'Start with a room shape or photo, enter its dimensions, then add furniture.')}</p>${actionHTML}</section>`;
}
function roomPreview(room) { return thumbnail({...room, ...room.draft}); }
function cards(project,all) {
  const roomsView = !!project;
  return `<section class="j-collection" aria-label="${roomsView?phrase('غرف المشروع', 'Project rooms'):phrase('قائمة المشاريع', 'Projects')}">${all.map(item=>{
    const rooms = roomsView ? [item] : item.rooms;
    const dest = roomsView ? href('editor',{p:project.id,r:item.id}) : href('project',{p:item.id});
    const model = roomsView ? normalizeRoom({...item, ...item.draft}) : null;
    return `<article class="j-record"><a class="j-cover ${rooms.length>1?'multi':''}" aria-label="${esc((roomsView?phrase('فتح الغرفة ', 'Open room: '):phrase('فتح المشروع ', 'Open project: '))+item.name)}" href="${esc(dest)}">
      ${rooms.length ? rooms.slice(0,3).map(r=>`<span class="j-sample">${roomPreview(r)}</span>`).join('') : `<span class="j-vacant">${icon('folder',48)}</span>`}
      </a><div class="j-record-body"><div class="j-record-line"><h2><a href="${esc(dest)}">${esc(item.name)}</a></h2>${menu(item.name,item.id)}</div>
      <p>${roomsView ? arrangements(item.layouts?.length || 0) : roomCount(rooms.length)}</p>
      <div class="j-record-foot">${roomsView ? `<span><bdi>${num(area(model))}</bdi> ${phrase('م²', 'm²')}</span>` : icon('folder',18)}
      <a href="${esc(dest)}">${roomsView?phrase('فتح المحرر', 'Open editor'):phrase('فتح المشروع', 'Open project')} ${icon('arrow',17)}</a></div></div></article>`;
  }).join('')}</section>`;
}

function dashboard() {
  const all=read(), isDetail=page==='project', project=isDetail?getProject(all):null;
  if (isDetail && !project) { unavailable(); return; }
  const items=project?project.rooms:all;
  const newAction=project? action(phrase('إضافة غرفة', 'Add room'),'',href('room-setup',{p:project.id})):action(phrase('إنشاء مشروع', 'Create project'),'new');
  const trail=project?[[phrase('مشاريعي', 'My projects'),href('projects')],[project.name]]:[[phrase('الرئيسية', 'Home'),'../index.html'],[phrase('مشاريعي', 'My projects')]];
  app.innerHTML=(project?crumbs(trail):'')+`<header class="j-heading"><h1>${esc(project?project.name:phrase('مشاريعي', 'My projects'))}${items.length?`<span class="j-count" aria-label="${project?phrase('عدد الغرف', 'Room count'):phrase('عدد المشاريع', 'Project count')}">${num(items.length)}</span>`:''}</h1>${items.length?newAction:''}</header>
    ${items.length?cards(project,items):emptyBoard(!project,newAction)}`;
  app.onclick=e=>{
    const btn=e.target.closest('[data-action]');
    const details=btn?.closest('details');
    if(!btn) return;
    if(btn.dataset.action==='new'){
      nameDialog(phrase('إنشاء مشروع', 'Create project'),'',name=>{
        const p={id:crypto.randomUUID(),name,rooms:[]};
        update(list=>list.push(p)); location.assign(href('project',{p:p.id}));
      });
      return;
    }
    const item=items.find(it=>it.id===details?.dataset.id);
    if(!item)return;
    details.open=false;
    details.querySelector('summary').focus();
    const listFor=allItems=>isDetail?getProject(allItems).rooms:allItems;
    const label=isDetail?'الغرفة':'المشروع';
    const englishLabel=isDetail?'room':'project';
    if(btn.dataset.action==='rename'){
      nameDialog(phrase('إعادة تسمية '+label, 'Rename '+englishLabel),item.name,name=>{
        update(saved=>{const target=listFor(saved).find(x=>x.id===item.id); if(!target)throw Error();target.name=name; if(isDetail && target.draft)target.draft.name=name;}); dashboard();
        app.querySelector('[data-id="'+CSS.escape(item.id)+'"] summary')?.focus();
      });
    } else {
      confirmDialog(phrase('حذف '+label+'؟', 'Delete '+englishLabel+'?'),phrase(`سيُحذف «${item.name}» مع ${isDetail?'ترتيباته المحفوظة':'غرفه وترتيباتها'}.`, `Delete “${item.name}” and ${isDetail?'its saved layouts':'all its rooms and layouts'}?`),()=>{
        update(saved=>{const list=listFor(saved), i=list.findIndex(x=>x.id===item.id); if(i>=0)list.splice(i,1);});dashboard();
        app.querySelector('.j-primary')?.focus();
      });
    }
  };
}
function unavailable() {
  app.innerHTML=`<section class="j-empty"><h1>${phrase('المشروع غير متاح', 'Project unavailable')}</h1><a class="btn main" href="${href('projects')}">${phrase('العودة إلى مشاريعي', 'Back to my projects')}</a></section>`;
}

const shapes={rectangle:phrase('مستطيل', 'Rectangle'),square:phrase('مربع', 'Square'),L:phrase('شكل حرف L', 'L-shaped'),cut:phrase('زاوية مشطوفة', 'Cut corner')};
const methods={template:['shape',phrase('شكل جاهز', 'Choose a shape')],camera:['camera',phrase('تصوير الغرفة', 'Take photos')],upload:['upload',phrase('رفع صور أو مخطط', 'Upload images')]};
async function imageReference(file) {
  if(!file.type.startsWith('image/'))throw Error();
  const url=URL.createObjectURL(file);
  try {
    const img=new Image(); img.src=url; await img.decode();
    const scale=Math.min(1,1000/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d'); ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return {name:file.name,src:canvas.toDataURL('image/jpeg',.78)};
  } finally { URL.revokeObjectURL(url); }
}
function setup() {
  const project=getProject(read());
  if(!project){unavailable();return;}
  const room={id:crypto.randomUUID(),name:'',w:480,d:330,shape:'rectangle',pieces:[],layouts:[]};
  let method='template', selectedShape='rectangle', pending=0;
  const draft=history.state?.roomSetup;
  const photos=draft?.photos || {camera:[],upload:[]};
  const editUrl=href('project',{p:project.id});
  app.innerHTML=crumbs([[phrase('مشاريعي', 'My projects'),href('projects')],[project.name,editUrl],[phrase('إعداد الغرفة', 'Room setup')]])+`
    <header class="j-heading"><div><h1>${phrase('إعداد الغرفة', 'Room setup')}</h1><p>${phrase('اختر نقطة البداية وأدخل قياسات غرفتك.', 'Choose how to start and enter your room dimensions.')}</p></div></header>
    <div class="j-setup"><form class="j-form" novalidate><div class="j-methods" role="tablist" aria-label="${phrase('طريقة إعداد الغرفة', 'Room setup method')}">${Object.entries(methods).map(([k,[ico,label]])=>`<button type="button" role="tab" id="method-${k}" aria-controls="j-method-panel" data-method="${k}">${icon(ico,19)}${label}</button>`).join('')}</div>
      <section id="j-method-panel" role="tabpanel"></section>
      <label class="field">${phrase('اسم الغرفة', 'Room name')}<input name="roomName" type="text" placeholder="${phrase('مثل غرفة المعيشة', 'e.g. Living room')}" maxlength="80" required></label>
      <div class="j-dims">${[['w',phrase('العرض', 'Width')],['d',phrase('العمق', 'Depth')]].map(([key,label])=>`<label class="field">${label}<span><input type="number" name="${key}" min="150" max="2000" step="1" value="${room[key]}" required><small>${phrase('سم', 'cm')}</small></span></label>`).join('')}</div>
      <fieldset class="j-openings"><legend>${phrase('فتحات الغرفة','Room openings')}</legend>
      <label><input type="checkbox" name="door"> ${phrase('باب','Door')}</label>
      <label><input type="checkbox" name="window"> ${phrase('نافذة','Window')}</label>
      <label>${phrase('مفصلة الباب','Door hinge')} <select name="hinge"><option value="right">${phrase('يمين','Right')}</option><option value="left">${phrase('يسار','Left')}</option></select></label>
      </fieldset><p class="j-error" role="alert"></p><button class="btn main j-submit" type="submit">${phrase('متابعة إلى المحرر', 'Continue to editor')} ${icon('arrow',19)}</button>
    </form><figure class="j-preview"><div id="j-preview"></div><figcaption></figcaption></figure></div>`;
  const form=app.querySelector('form');
  const panel=document.getElementById('j-method-panel');
  const error=form.querySelector('.j-error');
  const field=k=>form.elements.namedItem(k);
  const tabs=[...form.querySelectorAll('[data-method]')];
  function preview() {
    room.door=field('door').checked;room.window=field('window').checked;room.hinge=field('hinge').value;
    field('hinge').disabled=!room.door;
    const refs=photos[method]||[];
    const preview=document.getElementById('j-preview');
    const caption=app.querySelector('figcaption');
    if(method==='template') {
      preview.innerHTML='<div class="j-plan-sheet">'+thumbnail(room)+'</div>';
      caption.innerHTML=`<span>${icon('shapeSmall')} ${phrase('مخطط الغرفة','Room plan')}</span><span><bdi>${num(room.w)} × ${num(room.d)}</bdi> ${phrase('سم', 'cm')}</span>`;
    } else if(refs.length) {
      preview.innerHTML=`<img class="j-ref-image" alt="${phrase('صورة مرجعية للغرفة', 'Room reference photo')}" src="${esc(refs.at(-1).src)}">`;
      caption.innerHTML=`<span>${icon('image')} ${phrase('الصور المرجعية', 'Reference images')}</span><span>${num(refs.length)}</span>`;
    } else if(method==='camera'){
      preview.innerHTML=`<div class="j-camera-frame"><img alt="${phrase('زاوية غرفة تظهر فيها الأرضية والجدران', 'A room corner showing the walls and floor')}" src="../assets/optimized/room-empty-900.webp"><i></i></div>`;
      caption.innerHTML=`<span>${icon('camera')} ${phrase('زاوية التصوير','Camera angle')}</span><span>${phrase('ضمّن التقاء الجدران بالأرضية','Include the edge where the walls meet the floor')}</span>`;
    } else {
      preview.innerHTML='<div class="j-upload-sample" aria-hidden="true">'+icon('image',72)+icon('shapeSmall',98)+'</div>';
      caption.innerHTML=`<span>${icon('image')} ${phrase('معاينة الصور','Image preview')}</span><span>${phrase('تظهر هنا بعد الرفع','Add an image to preview it here')}</span>`;
    }
  }
  function syncTabs(){
    for(const tab of tabs){const active=tab.dataset.method===method;tab.setAttribute('aria-selected',active);tab.tabIndex=active?0:-1;}
    panel.setAttribute('aria-labelledby','method-'+method);
    field('d').readOnly=method==='template' && selectedShape==='square';
  }
  function methodPanel() {
    syncTabs();
    if(method==='template') {
      panel.innerHTML=`<h2>${phrase('شكل الغرفة', 'Room shape')}</h2><div class="j-shapes">${Object.entries(shapes).map(([s,label])=>`<button data-shape="${s}" aria-pressed="${s===selectedShape}" type="button">${thumbnail({w:s==='square'?360:480,d:330,shape:s==='square'?'rectangle':s,pieces:[]})}<span>${label}</span></button>`).join('')}</div>`;
    } else {
      const camera=method==='camera';
      panel.innerHTML=`<h2>${camera?phrase('صوّر زوايا الغرفة', 'Photograph the corners'):phrase('أضف صورك أو مخططك', 'Add photos or a floor plan')}</h2><p>${camera?phrase('التقط كل زاوية مع الأبواب والنوافذ الظاهرة.', 'Photograph each corner with doors and windows in view.'):phrase('اسحب الصور هنا أو اخترها من جهازك.', 'Drop images here or choose them from your device.')}</p>
      <div class="j-drop"><button type="button" data-files>${icon(camera?'camera':'upload',24)} ${camera?phrase('التقاط صورة', 'Take a photo'):phrase('اختيار الصور', 'Choose images')}</button>
      <input hidden type="file" accept="image/*" ${camera?'capture="environment"':'multiple'}></div>
      <div class="j-references"></div><p class="j-manual">${phrase('تُستخدم الصور مرجعًا بصريًا. أدخل القياسات يدويًا؛ لا تتوفر قراءة تلقائية للصور.', 'Use the images as a visual reference and enter the measurements yourself.')}</p>`;
      const drop=panel.querySelector('.j-drop'), input=panel.querySelector('input');
      panel.querySelector('[data-files]').onclick=()=>input.click();
      input.onchange=()=>addFiles([...input.files]);
      drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
      drop.ondragleave=()=>drop.classList.remove('over');
      drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');addFiles([...e.dataTransfer.files]);};
      references();
    }
    preview();
  }
  function references(){
    const list=panel.querySelector('.j-references');
    if(!list)return;
    list.innerHTML=photos[method].map((f,i)=>`<div><img src="${esc(f.src)}" alt=""><span>${esc(f.name)}</span><button type="button" data-remove="${i}" aria-label="${phrase('إزالة ', 'Remove ')}${esc(f.name)}">${icon('remove',16)}</button></div>`).join('');
  }
  async function addFiles(files) {
    const target=method;
    error.textContent='';
    pending++; form.querySelector('[type=submit]').disabled=true;
    try {
      for(const file of files){
        try{photos[target].push(await imageReference(file));}
        catch{error.textContent=phrase('تعذّرت قراءة إحدى الصور. اختر صورة بصيغة مدعومة.', 'An image could not be opened. Choose a supported image file.');}
      }
      if(method===target){references();preview();}
    } finally {
      pending--;form.querySelector('[type=submit]').disabled=!!pending;
      const input=panel.querySelector('input[type=file]');if(input)input.value='';
    }
  }
  function setMethod(next) {
    method=next;error.textContent='';
    room.shape=method==='template' && selectedShape!=='square'?selectedShape:'rectangle';
    if(method==='template' && selectedShape==='square')field('d').value=room.d=room.w;
    methodPanel();
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>setMethod(tab.dataset.method);
    tab.onkeydown=e=>{
      const step={ArrowLeft:lang==='en'?-1:1,ArrowRight:lang==='en'?1:-1,Home:-i,End:tabs.length-1-i}[e.key];
      if(step===undefined)return;e.preventDefault();const next=tabs[(i+step+tabs.length)%tabs.length];next.click();next.focus();
    };
  });
  panel.onclick=e=>{
    const shape=e.target.closest('[data-shape]'),remove=e.target.closest('[data-remove]');
    if(shape) {selectedShape=shape.dataset.shape;setMethod('template');panel.querySelector('[data-shape="'+selectedShape+'"]').focus();}
    if(remove){photos[method].splice(Number(remove.dataset.remove),1);references();preview();panel.querySelector('[data-remove], [data-files]')?.focus();}
  };
  form.oninput=e=>{
    error.textContent='';
    if(['door','window','hinge'].includes(e.target.name))preview();
    if(['w','d'].includes(e.target.name) && e.target.validity.valid){
      room[e.target.name]=Number(e.target.value);
      if(field('d').readOnly)field('d').value=room.d=room.w;
      preview();
    }
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if(pending)return;
    room.name=field('roomName').value.trim();
    if(!room.name){error.textContent=phrase('أدخل اسم الغرفة.', 'Enter a room name.');field('roomName').focus();return;}
    for (const key of ['w','d']) {
      if (!field(key).validity.valid) {
        error.textContent=phrase('أدخل قياسًا صحيحًا من ١٥٠ إلى ٢٠٠٠ سم.','Enter a whole number from 150 to 2,000 cm.');
        field(key).focus();
        return;
      }
    }
    if(method!=='template' && !photos[method].length){error.textContent=phrase('أضف صورة أو اختر شكلًا جاهزًا.', 'Add an image or choose a room shape.');panel.querySelector('[data-files]').focus();return;}
    room.references=photos[method]||[];
    try{
      update(all=>{const owner=getProject(all);if(!owner)throw Error();owner.rooms.push(room);});
      location.assign(href('editor',{p:project.id,r:room.id}));
    }catch{error.textContent=phrase('تعذّر حفظ الغرفة. تحقّق من المشروع ومساحة التخزين أو قلّل عدد الصور.', 'Could not save the room. Check the project and available storage, or use fewer images.');}
  };
  if (draft) {
    selectedShape=draft.selectedShape;
    field('roomName').value=draft.name;field('door').checked=!!draft.door;field('window').checked=!!draft.window;field('hinge').value=draft.hinge||'right';
    for (const key of ['w','d']) {
      field(key).value=draft[key];
      if (field(key).validity.valid) room[key]=Number(draft[key]);
    }
    setMethod(draft.method);
    history.replaceState(null,'');
  } else methodPanel();

  // The shared language control reloads this history entry.
  document.addEventListener('click', event=>{
    if (!event.target.closest('.hz-language')) return;
    try {
      if (pending) throw Error();
      history.replaceState({...history.state,roomSetup:{method,selectedShape,photos,door:room.door,window:room.window,hinge:room.hinge,
        name:field('roomName').value,w:field('w').value,d:field('d').value}},'');
    } catch {
      event.stopPropagation();
      error.textContent=pending
        ? phrase('انتظر حتى تجهز الصور ثم أعد المحاولة.','Wait for the images to finish loading, then try again.')
        : phrase('تعذّر الاحتفاظ بالصور عند تبديل اللغة. قلّل عدد الصور وحاول مجددًا.','Could not keep the images while switching languages. Remove an image and try again.');
    }
  },true);
}
document.addEventListener('click',e=>document.querySelectorAll('.j-menu[open]').forEach(menu=>{if(!menu.contains(e.target))menu.open=false;}));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const menu=document.querySelector('.j-menu[open]');if(menu){menu.open=false;menu.querySelector('summary').focus();}}});
const signedIn=!!(userId && profiles()[userId]);
if(!signedIn){
  location.replace(href('signin',{...Object.fromEntries(query),next:page}));
} else if(page==='room-setup')setup();
else{
  dashboard();
  if(page==='projects' && query.get('intent')==='create'){
    history.replaceState(null,'',href('projects'));
    app.querySelector('[data-action=new]')?.click();
  }
  window.addEventListener('storage',e=>{if(e.key===storeKey && !document.querySelector('dialog[open]'))dashboard();});
}


if (page === 'projects' && signedIn) {
  const dialog=document.querySelector('#profile-dialog'), form=dialog.querySelector('form');
  const status=form.querySelector('[role=status]'), pw=['current','next','confirm'].map(n=>form.elements[n]);
  const say=(text,tone='')=>{status.textContent=text;status.dataset.tone=tone;};
  form.querySelectorAll('.pw-eye').forEach(eye=>{
    const input=eye.previousElementSibling;
    eye.setAttribute('aria-label',phrase('إظهار كلمة المرور','Show password'));
    eye.onclick=()=>{
      const show=input.type==='password';
      input.type=show?'text':'password';
      eye.setAttribute('aria-pressed',String(show));
      eye.setAttribute('aria-label',show?phrase('إخفاء كلمة المرور','Hide password'):phrase('إظهار كلمة المرور','Show password'));
    };
  });
  function openProfile(){
    if(location.hash!=='#profile'||dialog.open)return;
    const user=profiles()[userId];
    form.elements.name.value=user.name;
    form.elements.email.value=user.email;
    pw.forEach(input=>{input.value='';input.type='password';input.removeAttribute('aria-invalid');});
    form.querySelectorAll('.pw-eye').forEach(eye=>eye.setAttribute('aria-pressed','false'));
    form.querySelector('.pw-change').open=false;
    say('');
    dialog.showModal();
  }
  dialog.onclose=()=>{
    history.replaceState(null,'',location.pathname+location.search);
    document.querySelector('.hz-account button')?.focus();
  };
  form.querySelector('[data-dismiss]').onclick=()=>dialog.close();
  form.oninput=e=>{e.target.removeAttribute?.('aria-invalid');if(status.dataset.tone==='error')say('');};
  form.onsubmit=async event=>{
    event.preventDefault();
    const all=profiles(), user=all[userId], name=form.elements.name.value.trim(), email=form.elements.email.value.trim().toLowerCase();
    const fail=(text,input)=>{say(text,'error');if(input){input.setAttribute('aria-invalid','true');input.focus();}};
    if(!name)return fail(phrase('أدخل الاسم.','Enter a name.'),form.elements.name);
    if(!form.elements.email.validity.valid||!email)return fail(phrase('أدخل بريدًا إلكترونيًا صحيحًا.','Enter a valid email address.'),form.elements.email);
    if(Object.entries(all).some(([id,other])=>id!==userId&&other.email===email))return fail(phrase('البريد مستخدم بالفعل.','Email already in use.'),form.elements.email);
    const [current,next,confirm]=pw, changing=pw.some(input=>input.value);
    let passwordChanged=false;
    if(changing){
      if(!current.value)return fail(phrase('أدخل كلمة المرور الحالية.','Enter your current password.'),current);
      if(await hashPassword(current.value,user.salt||'')!==user.hash)return fail(phrase('كلمة المرور الحالية غير صحيحة.','Your current password is incorrect.'),current);
      if(next.value.length<6)return fail(phrase('اختر كلمة مرور جديدة من ستة أحرف على الأقل.','Choose a new password of at least six characters.'),next);
      if(next.value===current.value)return fail(phrase('اختر كلمة مرور تختلف عن الحالية.','Choose a password different from the current one.'),next);
      if(next.value!==confirm.value)return fail(phrase('كلمتا المرور غير متطابقتين.','The new passwords do not match.'),confirm);
      const salt=crypto.randomUUID();
      Object.assign(user,{salt,hash:await hashPassword(next.value,salt)});
      passwordChanged=true;
    }
    Object.assign(user,{name,email});
    try{localStorage.setItem(profileKey,JSON.stringify(all));}
    catch{return fail(phrase('تعذّر حفظ التغييرات على هذا الجهاز.','Could not save the changes on this device.'));}
    pw.forEach(input=>input.value='');
    say(passwordChanged?phrase('حُدّثت بياناتك وكلمة المرور.','Your details and password were updated.'):phrase('حُفظت التغييرات.','Changes saved.'),'ok');
    document.querySelectorAll('[data-account-name]').forEach(el=>el.textContent=name);
    setTimeout(()=>{if(dialog.open)dialog.close();location.reload();},passwordChanged?1400:700);
  };
  addEventListener('hashchange',openProfile);
  openProfile();
}
