import {phrase as t,localize,profiles,currentId,profileKey} from "../nav.js";
import {formatNumber as num,catalog,makePiece,findSpot,rotatePiece,clearances,assess,alternatives,area} from './model.js';
import {planSvg,isoSvg,iconSvg,thumbnail} from './graphics.js';
import {loadContext,mountContext,editorDialog as openDialog} from './context.js';
import {attachCamera} from './camera.js';
import {toast,escapeHTML as esc} from '../pages/dialog.js';

const $=s=>document.querySelector(s);
document.documentElement.lang=t('ar','en');
document.documentElement.dir=t('rtl','ltr');
localize();
if(document.documentElement.lang==='en'){
  for(const [source,attribute] of [['data-en-aria','aria-label'],['data-en-title','title']]){
    document.querySelectorAll('['+source+']').forEach(el=>el.setAttribute(attribute,el.getAttribute(source)));
  }
}
const ctx=loadContext();
if(!ctx)await new Promise(()=>{}); // redirecting: stop here without errors
let room=ctx.model, unit=ctx.unit==='m'?'m':'cm', selected=room.pieces.find(p=>!catalog.find(c=>c.type===p.type)?.fixed)?.id;
let scope=selected?'piece':'room', view='plan', filter='furniture', dragStart, context, camera;
const undo=[],redo=[];
const current=()=>room.pieces.find(p=>p.id===selected);
const entry=p=>catalog.find(c=>c.type===p.type);
const val=n=>Number((n/(unit==='m'?100:1)).toFixed(2));
const suffix=()=>unit==='m'?t('م','m'):t('سم','cm');
const snapshot=()=>structuredClone(room);
const paths={
 undo:'M8 4 3 9l5 5M4 9h9a6 6 0 0 1 0 12',redo:'m16 4 5 5-5 5m4-5h-9a6 6 0 0 0 0 12',
 fit:'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5',
 pan:'M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5c0 4-2 7-7 7-3 0-5-2-7-5l-3-4c-1-2 1-3 3-1l2 2',
 account:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0',
 exit:'m6 6 12 12M18 6 6 18',save:'M4 3h13l3 3v15H4zM8 3v6h8V3M8 21v-8h8v8',
 arrangements:'m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5', rotate:'M4 9a8 8 0 1 1 0 7M4 3v6h6',
 duplicate:'M8 8h12v13H8zM4 16H2V3h13v2',remove:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15',
 check:'m4 12 5 5L20 6',warning:'m12 3 10 18H2zM12 8v6m0 2v1',swap:'M4 7h15l-4-4m5 14H5l4 4'
};
const icon=n=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`;
for(const n of ['undo','redo','fit','pan'])$('[data-act="'+n+'"]').innerHTML=icon(n);
for(const n of ['account','exit'])$('#'+n).innerHTML=icon(n);
for(const n of ['save','arrangements'])$('#'+n).insertAdjacentHTML('afterbegin',icon(n));
$('#room-name').textContent=ctx.name||room.name;
$('#exit').href=ctx.closeURL||'./projects.html';
$('#account').href=ctx.accountURL||'./projects.html';

function library(){
  const items=catalog.filter(c=>Boolean(c.fixed)===(filter==='fixed'));
  $('#items').innerHTML=`<div class="ed-items">${items.map(c=>`<button class="ed-item" data-add="${c.type}" title="${t('إضافة','Add')} ${c.name}"><span class="ed-icon-well">${iconSvg(c.type)}</span><strong>${c.name}</strong><small dir="ltr">${num(val(c.w))} × ${num(val(c.d))} <bdi>${suffix()}</bdi></small></button>`).join('')}</div>`;
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
}
let validation, options=null, choice=0;
function suggestions(){
  const restore=room.original?'<button data-act="original">'+t('استعادة ترتيبي الأصلي','Restore original layout')+'</button>':'';
  if(!options)return '<button data-act="suggest">'+t('استكشف توزيعات','Explore layouts')+'</button>'+restore;
  const picked=options[choice-1];
  const names=[t('ترتيبي','Mine'),...options.map((_,i)=>num(i+1))];
  return '<div class="ed-preview"><p class="ed-preview-label">'+t('قارن التوزيعات على المخطط','Compare layouts on the plan')+'</p><div class="ed-switch" role="group" aria-label="'+t('التوزيعات','Layouts')+'">'+names.map((name,i)=>'<button data-act="compareOption" data-choice="'+i+'" aria-pressed="'+(choice===i)+'"'+(i?' aria-label="'+t('اقتراح ','Option ')+num(i)+'"':'')+'>'+name+'</button>').join('')+'</div>'+
    '<p>'+(picked?t('معاينة فقط — الخط المتقطع يوضح ترتيبك الحالي ولن يتغير شيء حتى تطبّق.','Preview only — dashed outlines show your layout. Nothing changes until you apply.'):t('هذا ترتيبك الحالي. اختر رقمًا لمعاينة اقتراح.','This is your layout. Pick a number to preview an option.'))+'</p>'+
    '<div class="ed-preview-actions">'+(picked?'<button data-act="apply" class="is-primary">'+t('تطبيق هذا التوزيع','Apply this layout')+'</button>':'')+'<button data-act="closeCompare">'+t('إنهاء المقارنة','Done comparing')+'</button></div>'+restore+'</div>';
}
function draw(){
  validation=assess(room);
  const picked=options&&choice?options[choice-1]:null, shown=picked?{...room,pieces:picked}:room;
  $('#viewport').classList.toggle('is-preview',!!picked);
  $('#sheet').innerHTML=view==='plan'?(picked?planSvg(shown,{dimensions:true,unit,validation:assess(shown),original:room.pieces}):planSvg(room,{selected,interactive:true,dimensions:true,unit,validation})):isoSvg(shown);
  $('#mini-art').innerHTML=view==='plan'?isoSvg(room):planSvg(room,{dimensions:false});
  $('#view-title').textContent=(view==='plan'?t('المخطط الأفقي','Floor plan'):t('المنظور الثلاثي','3D view'))+(picked?t(' — معاينة الاقتراح ',' — previewing option ')+num(choice):'');
  $('#mini-caption').innerHTML=icon('swap')+(view==='plan'?t('المنظور الثلاثي','3D view'):t('المخطط الأفقي','Floor plan'));
  $('#room-area').textContent=num(area(room))+t(' م²',' m²');
}
function field(key,label,n,min=5){
  return `<label>${label}<span><input type="number" data-field="${key}" dir="ltr" min="${val(min)}" max="${val(3000)}" step="${val(1)}" value="${val(n)}"><small>${suffix()}</small></span></label>`;
}
const shapes={rectangle:t('مستطيل','Rectangle'),L:t('شكل L','L-shaped'),cut:t('زاوية مقطوعة','Cut corner')};
function inspector(){
  const p=current(), item=scope==='piece'&&p;
  document.querySelectorAll('[data-scope]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.scope===scope);b.disabled=b.dataset.scope==='piece'&&!p});
  const src=item?p:room;
  $('#properties').innerHTML=`<div class="ed-object">${item?`<i>${iconSvg(p.type)}</i>`:''}<div><h3>${esc(item?entry(p)?.name:room.name)}</h3><small>${item?entry(p)?.category:t('أبعاد الغرفة وشكلها','Room size and shape')}</small></div></div>
    <div class="ed-fields">${field('w',t('العرض','Width'),src.w,item?1:100)}${field('d',t('العمق','Depth'),src.d,item?1:100)}${item?field('h',t('الارتفاع','Height'),p.h,1):''}</div>
    ${item?`<h4>${t('الموضع','Position')}</h4><div class="ed-fields">${field('x',t('أفقي','Horizontal'),p.x,0)}${field('y',t('رأسي','Vertical'),p.y,0)}</div>
      <h4>${t('الاتجاه','Orientation')}</h4><div class="ed-orientation"><button data-angle="0" aria-pressed="${p.angle%180===0}">${t('أفقي','Horizontal')}</button><button data-angle="90" aria-pressed="${p.angle%180!==0}">${t('رأسي','Vertical')}</button><button data-act="rotate" title="${t('تدوير ٩٠°','Rotate 90°')}" aria-label="${t('تدوير ٩٠°','Rotate 90°')}">${icon('rotate')} ${num(90)}°</button></div>
      <div class="ed-edit-actions"><button data-act="duplicate">${icon('duplicate')}${t('تكرار','Duplicate')}</button><button data-act="remove">${icon('remove')}${t('حذف','Delete')}</button></div>
      ${p.type==='door'?'<button data-act="hinge">'+t('عكس جهة المفصلة','Reverse door hinge')+'</button>':''}
      ${p.reference?`<p>${esc(p.reference)}</p>`:''}`:
      `<h4>${t('شكل الغرفة','Room shape')}</h4><div class="ed-shapes">${Object.entries(shapes).map(([key,name])=>`<button data-shape="${key}" aria-pressed="${key===room.shape}">${name}</button>`).join('')}</div>`}
    ${room.references?.length?`<button data-act="references">${t('صور الغرفة','Room photos')}</button>`:''}`;
}
function feedback(){
  const findings=validation.findings;
  const p=current(),problem=findings.find(f=>f.other===p)||findings.find(f=>f.p===p)||findings[0];
  const clear=p?clearances(room,p):null;
  $('#feedback').innerHTML=`<p class="ed-result ${problem?'problem':''}">${icon(problem?'warning':'check')}${problem?esc(problem.message):t('لا توجد تعارضات في المخطط.','No conflicts in this plan.')}</p>
    ${findings.length>1?'<details><summary>'+t('جميع التنبيهات','All issues')+' ('+num(findings.length)+')</summary><ul>'+findings.map(f=>'<li>'+esc(f.message)+'</li>').join('')+'</ul></details>':''}
    ${suggestions()}
    ${p?`<h4>${t('المسافات حول العنصر','Clearances')} <small>${t('(سم)','(cm)')}</small></h4><dl class="ed-gaps">${Object.entries({right:t('يمين','Right'),left:t('يسار','Left'),top:t('أعلى','Top'),bottom:t('أسفل','Bottom')}).map(([k,l])=>`<div><dt>${l}</dt><dd>${num(clear[k])}</dd></div>`).join('')}</dl>`:''}`;
}
function render(){
  draw();inspector();feedback();
  $('#units').textContent=suffix();$('#units').setAttribute('aria-label',t('وحدة القياس: ','Measurement unit: ')+suffix());
  for(const n of ['plan','iso'])$('[data-act="'+n+'"]').setAttribute('aria-pressed',n===view);
  $('[data-act="undo"]').disabled=!undo.length;$('[data-act="redo"]').disabled=!redo.length;
}
function remember(before){options=null;undo.push(before);if(undo.length>60)undo.shift();redo.length=0;context.changed()}
function edit(fn){const before=snapshot();fn();remember(before);render()}
function restore(from,to){
  if(!from.length)return;options=null;to.push(snapshot());room=from.pop();if(!current()){selected=room.pieces[0]?.id;scope=selected?'piece':'room'}context.changed();render();
}
function add(p){
  const spot=findSpot(room,p) || {x:0,y:0};
  edit(()=>{Object.assign(p,spot);room.pieces.push(p);selected=p.id;scope='piece'});
}
function rotate(){if(current())edit(()=>rotatePiece(current()))}
function pick(id){selected=id;scope='piece';dragStart={before:snapshot(),x:current().x,y:current().y};render();$('#plan-stage').focus({preventScroll:true})}
function coordinates(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform($('#sheet svg').getScreenCTM().inverse())}
let frame=0;
function live(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{draw();feedback();if(scope==='piece')for(const k of ['x','y']){const f=$('[data-field="'+k+'"]');if(f)f.value=val(current()[k])}})}
camera=attachCamera({viewport:$('#viewport'),sheet:$('#sheet'),point:coordinates,editable:()=>view==='plan',pick,rotate,
  move(dx,dy){const p=current();p.x=Math.round((dragStart.x+dx)/5)*5;p.y=Math.round((dragStart.y+dy)/5)*5;live()},
  finish(){cancelAnimationFrame(frame);if(dragStart&&(current().x!==dragStart.x||current().y!==dragStart.y))remember(dragStart.before);dragStart=null;render()},
  clear(){selected=null;scope='room';render()}
});
function setView(next){view=next;camera.fit();render()}
function refs(){
  const imgs=(room.references||[]).filter(r=>/^data:image\/(jpeg|png|webp);base64,/.test(r.src));
  openDialog({title:t('صور الغرفة','Room photos'),html:imgs.map(r=>`<img class="ed-reference-image" src="${esc(r.src)}" alt="${esc(r.name)}">`).join('')});
}
function addReference(){
  openDialog({title:t('إضافة قطعة من مرجع','Add from a reference'),html:`<fieldset class="ed-ref-options"><legend>${t('اختر شكل القطعة','Choose a piece')}</legend>${catalog.filter(c=>!c.fixed).map((c,i)=>`<label><input type="radio" name="type" value="${c.type}" ${i?'':'checked'}>${c.name}</label>`).join('')}</fieldset><label class="field">${t('رابط المنتج','Product URL')}<input name="url" type="url" placeholder="https://"></label><label class="ed-ref-file">${t('اختيار صورة','Choose an image')}<input type="file" name="file" accept="image/*"></label><p>${t('أدخل قياسات القطعة في لوحة الخصائص.','Enter the measurements in Properties.')}</p>`,submitLabel:t('إضافة','Add'),onSubmit(data){const p=makePiece(data.get('type'));p.reference=data.get('url')||data.get('file')?.name||'';add(p)}});
}
const actions={
  undo:()=>restore(undo,redo),redo:()=>restore(redo,undo),rotate,
  hinge(){if(current()?.type==='door')edit(()=>{current().mirror=!current().mirror})},
  remove(){if(current())edit(()=>{room.pieces=room.pieces.filter(p=>p.id!==selected);selected=null;scope='room'})},
  duplicate(){if(current())add({...current(),id:crypto.randomUUID()})},
  language(){
    if(!context.prepareReload())return;
    const next=t('en','ar'), id=currentId(), all=profiles();
    localStorage.setItem('hayyez.lang',next);
    if(all[id]){all[id].lang=next;localStorage.setItem(profileKey,JSON.stringify(all))}
    location.reload();
  },
  units(){unit=unit==='cm'?'m':'cm';library();render()},
  plan:()=>setView('plan'),iso:()=>setView('iso'),swap:()=>setView(view==='iso'?'plan':'iso'),
  save:()=>context.save(),arrangements:()=>context.arrangements(),help:()=>context.help(),
  fit:()=>camera.fit(),'zoom-in':()=>camera.zoom(1.2),'zoom-out':()=>camera.zoom(1/1.2),
  pan:b=>b.setAttribute('aria-pressed',camera.hand()),
  suggest(){
    options=alternatives(room);
    if(!options.length){options=null;toast(t('لم نجد توزيعًا آخر يحقق مسافات الحركة لهذه القطع.','No other layout found with clear access for these pieces.'));return}
    choice=1;render();document.querySelector('[data-choice="1"]').focus();
  },
  compareOption(b){choice=Number(b.dataset.choice);render();document.querySelector('[data-choice="'+choice+'"]').focus()},
  closeCompare(){options=null;choice=0;render();document.querySelector('[data-act="suggest"]')?.focus()},
  apply(){
    const pieces=options?.[choice-1];if(!pieces)return;
    edit(()=>{room.original ||= structuredClone({w:room.w,d:room.d,shape:room.shape,pieces:room.pieces});room.pieces=structuredClone(pieces)});
    $('[data-act="undo"]').focus();
  },
  original(){if(room.original)edit(()=>{Object.assign(room,structuredClone(room.original));room.original=null;selected=null;scope='room'})},
  references:refs,'add-reference':addReference
};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.closest('dialog'))return;
  const d=b.dataset;
  if(d.act){actions[d.act]?.(b);return}
  if(d.add)add(makePiece(d.add));
  if(d.filter){filter=d.filter;library()}
  if(d.scope){scope=d.scope;inspector()}
  if(d.shape)edit(()=>{room.shape=d.shape});
  if(d.angle!=null&&current()&&current().angle%180!==Number(d.angle))rotate();
  if(d.panel){document.body.dataset.panel=d.panel;$('#'+d.panel).focus({preventScroll:true})}
});
$('#properties').addEventListener('change',e=>{
  const f=e.target,k=f.dataset.field;if(!k)return;
  if(!f.value||!f.checkValidity()){toast(t('أدخل قياسًا ضمن النطاق المحدد.','Enter a measurement within the allowed range.'));inspector();return}
  edit(()=>{const target=scope==='piece'?current():room;target[k]=Math.round(Number(f.value)*(unit==='m'?100:1));if(target.type==='door'&&['d','w'].includes(k))target.w=target.d=target[k]});
  $('[data-field="'+k+'"]')?.focus({preventScroll:true});
});
document.addEventListener('keydown',e=>{
  if(e.target.closest('input,textarea,[contenteditable],dialog,[role=dialog]')||document.querySelector('dialog[open]'))return;
  const k=e.key.toLowerCase(),mod=e.metaKey||e.ctrlKey;
  if(mod&&['z','y'].includes(k)){e.preventDefault();actions[k==='y'||e.shiftKey?'redo':'undo']();return}
  if(mod&&k==='s'){e.preventDefault();context.save();return}
  const g=e.target.closest('[data-piece]');
  if(g&&(k==='enter'||k===' ')){e.preventDefault();pick(g.dataset.piece);dragStart=null;return}
  if(!current()||e.altKey||mod)return;
  const delta={arrowleft:[-5,0],arrowright:[5,0],arrowup:[0,-5],arrowdown:[0,5]}[k];
  if(delta&&e.target.closest('#plan-stage')){e.preventDefault();edit(()=>{current().x+=delta[0];current().y+=delta[1]});$('#plan-stage').focus()}
  else if(k==='r'){e.preventDefault();rotate()}
  else if(k==='delete'){e.preventDefault();actions.remove()}
});
library();render();
context=mountContext(ctx,{getModel:()=>room,replaceModel(model){options=null;room=structuredClone(model);selected=room.pieces[0]?.id;scope=selected?'piece':'room';undo.length=redo.length=0;camera.fit();render()},preview:thumbnail,toast});
