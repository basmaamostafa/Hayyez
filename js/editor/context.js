import { guestId, projectKey, currentId, profiles, phrase as t } from '../nav.js';
import { normalizeRoom, guestRoom, area, formatNumber as num } from './model.js';
import { thumbnail } from './graphics.js';
import { openDialog as sharedDialog, escapeHTML } from '../pages/dialog.js';

const guestKey = 'hayyez.editor.guest.v1';
const tourKey = 'hayyez.editor.tour.v1';
const $ = selector => document.querySelector(selector);
const storageFor=key=>key===guestKey || key===projectKey(guestId)?sessionStorage:localStorage;
const read = (key, fallback) => JSON.parse(storageFor(key).getItem(key) || 'null') ?? fallback;
export function editorDialog(options) {
  const submit = options.onSubmit;
  const dialog = sharedDialog({...options, async onSubmit(data, dialog) {
    try { return await submit?.(data,dialog); }
    catch {
      dialog.querySelector('.dialog-error').textContent=t('تعذّر حفظ التغيير. تحقّق من مساحة التخزين ثم أعد المحاولة.','Could not save the change. Check device storage and try again.');
      return false;
    }
  }});
  dialog.querySelector('.dialog-close').setAttribute('aria-label',t('إغلاق','Close'));
  const cancel=dialog.querySelector('footer [data-dismiss]');
  if(cancel) cancel.textContent=t('إلغاء','Cancel');
  return dialog;
}
function nameDialog(title,value,onName) {
  editorDialog({title,submitLabel:t('حفظ','Save'),html:`<label class="field">${t('الاسم','Name')}<input type="text" name="name" required maxlength="80" value="${escapeHTML(value)}"></label>`,
    onSubmit(data,dialog) {
      const name=data.get('name').trim();
      if(name)return onName(name);
      dialog.querySelector('.dialog-error').textContent=t('أدخل اسمًا للمتابعة.','Enter a name to continue.');
      dialog.querySelector('input').focus();
      return false;
    }
  });
}
function confirmDialog(title,message,onSubmit) {
  editorDialog({title,html:'<p>'+escapeHTML(message)+'</p>',submitLabel:t('تأكيد الحذف','Delete arrangement'),onSubmit});
}

function page(name, params = {}) {
  return './' + name + '.html' + (Object.keys(params).length ? '?' + new URLSearchParams(params) : '');
}

// Snapshots carry their own room boundary. Photos remain on the room so that
// saving another arrangement does not make a second copy of every upload.
function geometry(room) {
  return {original:structuredClone(room.original||null),w:room.w, d:room.d, shape:room.shape, pieces:structuredClone(room.pieces || [])};
}

export function loadContext() {
  const query = new URLSearchParams(location.search);
  const userId = currentId();
  const user = userId===guestId?{}:profiles()[userId];
  const key = projectKey(userId);
  const project = user && read(key, []).find(p => p.id === query.get('p'));
  const personal = project?.rooms.find(r => r.id === query.get('r'));
  // No demo room: the editor only opens a room the visitor created.
  if(!personal){location.replace(userId&&(userId===guestId||user)?page('projects'):page('signin',{next:'projects'}));return null;}
  const room = personal || read(guestKey, null) || guestRoom();
  const layouts = room.layouts || [];
  const requested = layouts.find(l => l.id === query.get('l'));
  const resume = !requested || requested.id === room.activeLayout;
  const layout = requested || layouts.find(l => l.id === room.activeLayout) || (!room.draft && layouts[0]);
  const snapshot = (resume && room.draft) || layout;
  const model = normalizeRoom({...room, ...(snapshot?.w ? geometry(snapshot) : {}), name:room.name}, snapshot || undefined);
  model.name = !personal && room.id==='guest-room' ? t('غرفة النوم','Bedroom') : room.name;
  model.id = room.id;
  model.references = room.references || [];
  return {
    model, name:model.name, roomId:room.id, projectId:project?.id, projectName:project?.name,
    guest:!personal, key, activeId:layout?.id || null, draft:!!(resume && room.draft), unit:user?.unit || 'cm',
    closeURL:personal ? page('project', {p:project.id}) : '../index.html',
    accountURL:user ? page('account') : page('signin', {next:'projects'})
  };
}

function repository(ctx) {
  const find = projects => projects.find(p => p.id === ctx.projectId)?.rooms.find(r => r.id === ctx.roomId);
  return {
    get() { return ctx.guest ? read(guestKey, null) || guestRoom() : find(read(ctx.key, [])); },
    change(update) {
      const projects = ctx.guest ? null : read(ctx.key, []);
      const room = ctx.guest ? read(guestKey, null) || guestRoom() : find(projects);
      if (!room) throw new Error('missing room');
      room.layouts ||= [];
      // Older arrangements stored pieces only. Preserve their dimensions
      // before an edit changes the shared room boundary.
      for (const layout of room.layouts) {
        if (!layout.w) Object.assign(layout, geometry(normalizeRoom(room, layout)));
      }
      if (room.door || room.window || room.column) {
        room.pieces = normalizeRoom(room).pieces;
        delete room.door; delete room.window; delete room.column;
      }
      update(room);
      storageFor(ctx.guest ? guestKey : ctx.key).setItem(ctx.guest ? guestKey : ctx.key, JSON.stringify(ctx.guest ? room : projects));
    }
  };
}

const tourSteps = [
  ['#catalog',t('مكتبة الأثاث','Furniture library'),t('اختر قطعة، ويجد حيز لها موضعًا يتّسع.','Choose a piece. Hayyez finds a spot where it fits.')],
  ['#sheet',t('حرّك القطع','Move a piece'),t('اسحب القطعة داخل المخطط، أو استخدم الأسهم. اضغط R للتدوير.','Drag a piece or use the arrow keys. Press R to rotate.')],
  ['#inspector',t('القياسات والمسافات','Dimensions and clearances'),t('عدّل أبعاد القطعة وراجع المساحة حولها.','Edit the dimensions and check the space around the piece.')],
  ['#save',t('احفظ ترتيبك','Save your arrangement'),t('سمِّ الترتيب واحفظه. افتح «ترتيبات» للمقارنة.','Name and save your layout. Open Arrangements to compare options.')],
];

const howTo = [
  [t('تعديل المخطط','Edit the floor plan'),t('اختر شكل الغرفة واضبط العرض والعمق. أضف الأبواب والنوافذ والأعمدة من المكتبة.','Choose a room shape and set its width and depth. Add doors, windows and columns from the library.')],
  [t('ترتيب الأثاث','Arrange furniture'),t('حدّد قطعة لتغيير قياساتها. اسحبها أو استخدم الأسهم لتحريكها، واضغط R لتدويرها.','Select a piece to change its dimensions. Drag it or use the arrow keys to move it. Press R to rotate.')],
  [t('التنقّل والمعاينة','Navigate and preview'),t('استخدم عجلة الفأرة أو إصبعين للتكبير، واضغط مفتاح المسافة واسحب لتحريك المخطط. بدّل إلى العرض الثلاثي لمراجعة الترتيب.','Use the mouse wheel or pinch to zoom. Hold Space and drag to pan. Switch to 3D to preview the layout.')],
  [t('التراجع والحفظ','Undo and save'),t('استخدم Ctrl + Z للتراجع وCtrl + Y للإعادة. اختر «حفظ» لتسمية ترتيب، أو «ترتيبات» للمقارنة.','Use Ctrl + Z to undo and Ctrl + Y to redo. Select Save to name an arrangement or Arrangements to compare layouts.')]
];
const faq = [
  [t('كيف أحتفظ بأكثر من ترتيب؟','How do I keep more than one layout?'),t('احفظ الخيار الأول، ثم عدّل مواضع القطع واختر «ترتيبات» ثم «حفظ كترتيب جديد».','Save the first layout, move your pieces, then open Arrangements and select Save as new arrangement.')],
  [t('أين أجد غرفتي لاحقًا؟','Where can I find my room later?'),t('افتح المشروع ثم الغرفة في المتصفح نفسه. تبقى ترتيبات غرفة الاستكشاف منفصلة عن مشروعاتك.','Open the project and room in the same browser. Demo room arrangements are stored separately from your projects.')],
  [t('لماذا تعذّرت إضافة قطعة؟','Why could I not add a piece?'),t('قد لا تتّسع لها المساحة المتاحة أو قد تعيق فتح الباب. غيّر مواضع القطع أو احذف إحداها ثم أعد المحاولة.','The piece may be too large or block a door. Move or remove another piece and try again.')],
  [t('كيف تُحسب الاقتراحات؟','How are positions suggested?'),t('تعتمد الاقتراحات على قياسات المخطط ومواضع القطع والفتحات. راجع قياسات الغرفة على أرض الواقع قبل نقل الأثاث.','Suggestions use room measurements, furniture positions and openings. Check the actual measurements before moving furniture.')]
];

export function mountContext(ctx, {getModel, replaceModel, toast}) {
  const repo = repository(ctx);
  let dirty = false, timer, pop, anchor, step = -1, finishFocus, activeId = ctx.activeId;
  const status = message => {const el = $('#save-state'); if (el) el.textContent = message;};
  status(ctx.draft ? t('المسودة محفوظة','Draft saved') : activeId ? t('ترتيب محفوظ','Arrangement saved') : ctx.guest ? t('غرفة استكشاف','Demo room') : t('غرفة جديدة','New room'));

  function change(fn) {
    try {repo.change(fn); return true;}
    catch {status(t('تعذّر الحفظ','Save failed')); toast(t('تعذّر الحفظ على هذا الجهاز. أعد المحاولة.','Could not save on this device. Try again.')); return false;}
  }
  function persistDraft() {
    clearTimeout(timer);
    if (!dirty) return;
    const draft = geometry(getModel());
    if (change(room => {
      Object.assign(room, draft, {draft, activeLayout:activeId});
    })) {
      dirty = false;
      status(t('المسودة محفوظة','Draft saved'));
    }
  }
  function changed() {
    dirty = true; status(t('جارٍ حفظ المسودة…','Saving draft…'));
    clearTimeout(timer);
    timer = setTimeout(persistDraft, 400);
  }
  function syncLayoutURL(){
    const url=new URL(location.href);
    if(!url.searchParams.has('l'))return;
    if(activeId)url.searchParams.set('l',activeId);else url.searchParams.delete('l');
    history.replaceState(history.state,'',url);
  }
  function save(asNew = false) {
    closePop();
    const existing = !asNew && repo.get()?.layouts?.find(l => l.id === activeId);
    function commit(name) {
      const draft = geometry(getModel());
      const id = existing?.id || crypto.randomUUID();
      const ok = change(room => {
        const i = room.layouts.findIndex(l => l.id === id);
        const next = {...draft, id, name};
        if (i === -1) room.layouts.push(next);
        else room.layouts[i] = next;
        Object.assign(room, draft, {draft:null, activeLayout:id});
      });
      if (!ok) return false;
      clearTimeout(timer); dirty = false; activeId = id; syncLayoutURL();
      status(t('ترتيب محفوظ','Arrangement saved')); toast(t('حُفظ الترتيب «','Saved “') + name + t('».','”.'));
      return true;
    }
    if (existing) commit(existing.name);
    else nameDialog(t('حفظ الترتيب باسم','Save arrangement as'), '', commit);
  }

  let spot;
  function place() {
    if (!anchor?.isConnected || !pop) return;
    const r = anchor.getBoundingClientRect(), box = pop.getBoundingClientRect(), gap = 14;
    const bound = (n, min, max) => Math.max(min, Math.min(max, n));
    let x, y, side = 'top';
    if (step >= 0) {
      const room = {right:innerWidth-r.right, left:r.left, bottom:innerHeight-r.bottom, top:r.top};
      const fits = {right:room.right>=box.width+gap+8, left:room.left>=box.width+gap+8, bottom:room.bottom>=box.height+gap+8, top:room.top>=box.height+gap+8};
      side = ['right','left','bottom','top'].find(k=>fits[k]) || 'inside';
      if (side==='right') {x=r.right+gap; y=r.top+Math.min(40,r.height/3);}
      else if (side==='left') {x=r.left-box.width-gap; y=r.top+Math.min(40,r.height/3);}
      else if (side==='bottom') {x=r.left+r.width/2-box.width/2; y=r.bottom+gap;}
      else if (side==='top') {x=r.left+r.width/2-box.width/2; y=r.top-box.height-gap;}
      else {x=r.left+r.width/2-box.width/2; y=r.bottom-box.height-gap-8;}
      x = bound(x, 10, innerWidth - box.width - 10); y = bound(y, 10, innerHeight - box.height - 10);
      pop.dataset.side = side;
      // arrow points at the target's centre along the popup edge
      const along = side==='left'||side==='right' ? r.top+r.height/2-y : r.left+r.width/2-x;
      pop.style.setProperty('--arrow', bound(along, 16, (side==='left'||side==='right'?box.height:box.width)-16)+'px');
      if (spot) Object.assign(spot.style,{left:r.left-4+'px',top:r.top-4+'px',width:r.width+8+'px',height:r.height+8+'px'});
    } else {
      x = document.documentElement.dir==='ltr' ? r.left : r.right - box.width; y = r.bottom + gap;
      if (y + box.height > innerHeight - gap) y = r.top - box.height - gap;
      x = bound(x, gap, innerWidth - box.width - gap); y = bound(y, gap, innerHeight - box.height - gap);
    }
    pop.style.left = x + 'px'; pop.style.top = y + 'px';
  }
  function markTourDone() {try {localStorage.setItem(tourKey,'done');} catch {}}
  function closePop({restore = false, dismissTour = true} = {}) {
    if (!pop) return;
    if (step >= 0 && dismissTour) markTourDone();
    anchor?.classList.remove('ec-tour-target'); spot?.remove(); spot = null;
    if (anchor?.hasAttribute('aria-expanded')) anchor.setAttribute('aria-expanded','false');
    const target = finishFocus || anchor;
    pop.remove(); pop = null; anchor = null; step = -1; finishFocus = null;
    if (restore && target?.isConnected) target.focus({preventScroll:true});
  }
  function panel(target, title, html, cls = '') {
    anchor = target;
    pop = document.createElement('section');
    pop.className = 'ec-pop ' + cls;
    pop.setAttribute('popover','manual');
    pop.setAttribute('role','dialog'); pop.setAttribute('aria-labelledby','ec-title');
    pop.innerHTML = '<header><h2 id="ec-title">'+escapeHTML(title)+'</h2><button type="button" data-ec="close" aria-label="'+t('إغلاق','Close')+'">×</button></header>'+html;
    document.body.append(pop); pop.showPopover(); place();
    document.fonts.ready.then(place);
    if (target instanceof HTMLButtonElement) target.setAttribute('aria-expanded','true');
    pop.querySelector('[data-ec=close]').onclick = () => closePop({restore:true});
    pop.onkeydown = e => {
      if (e.key === 'Escape') {e.preventDefault(); closePop({restore:true});}
      // Keep the workspace's editing shortcuts out of text and help controls.
      e.stopPropagation();
    };
    pop.querySelector('[data-initial], button')?.focus({preventScroll:true});
    return pop;
  }

  function showStep(index, opener) {
    closePop({dismissTour:false});
    const [selector,title,text] = tourSteps[index];
    const target = selector==='#sheet' ? $('#sheet [data-piece][aria-pressed=true]') || $('#sheet [data-piece]') || $('.ed-sheet-heading') : $(selector);
    if (!target?.getClientRects().length) {
      if (index < tourSteps.length - 1) showStep(index + 1, opener);
      else markTourDone();
      return;
    }
    step = index; finishFocus = opener || $('#help');
    const p = panel(target,title,'<p>'+text+'</p><div class="ec-steps" aria-label="'+t('الخطوة ','Step ')+num(index+1)+t(' من ',' of ')+num(tourSteps.length)+'">'+tourSteps.map((_,i)=>'<i class="'+(i<=index?'on':'')+'"></i>').join('')+'</div><footer><button data-ec="next" class="ec-main">'+(index===tourSteps.length-1?t('إنهاء الجولة','Finish tour'):t('التالي','Next'))+'</button>'+(index?'<button data-ec="prev">'+t('السابق','Previous')+'</button>':'')+'<button data-ec="skip">'+t('تخطّي الجولة','Skip tour')+'</button></footer>','ec-tour');
    target.classList.add('ec-tour-target');
    spot = document.createElement('div'); spot.className = 'ec-spot'; spot.setAttribute('aria-hidden','true'); document.body.append(spot); place();
    p.querySelector('[data-ec=next]').onclick = () => index === tourSteps.length-1 ? closePop({restore:true}) : showStep(index+1,opener);
    if (index) p.querySelector('[data-ec=prev]').onclick = () => showStep(index-1,opener);
    p.querySelector('[data-ec=skip]').onclick = () => closePop({restore:true});
    p.querySelector('[data-ec=next]').focus({preventScroll:true});
  }
  function startTour() {showStep(0,$('#help'));}

  function showHelpContent(isFAQ) {
    closePop({restore:true});
    editorDialog({title:isFAQ?t('الأسئلة الشائعة','FAQ'):t('استخدام المحرر','Editor guide'), html:'<div class="ec-help">'+(isFAQ ? faq.map(([q,a],i)=>'<details '+(!i?'open':'')+'><summary>'+q+'</summary><p>'+a+'</p></details>') : howTo.map(([h,t])=>'<section><h3>'+h+'</h3><p>'+t+'</p></section>')).join('')+'</div>'});
  }
  function help() {
    const target = $('#help'), toggle = target === anchor;
    closePop(); if (toggle) return;
    const p = panel(target,t('مساعدة المحرر','Editor help'),'<div class="ec-menu"><button data-ec="tour">'+t('بدء الجولة التعريفية','Restart tour')+'</button><button data-ec="how">'+t('طريقة الاستخدام','How to use the editor')+'</button><button data-ec="faq">'+t('الأسئلة الشائعة','FAQ')+'</button></div>');
    p.querySelector('[data-ec=tour]').onclick = startTour;
    p.querySelector('[data-ec=how]').onclick = () => showHelpContent(false);
    p.querySelector('[data-ec=faq]').onclick = () => showHelpContent(true);
  }

  function compare(models) {
    closePop({restore:true});
    editorDialog({title:t('مقارنة الترتيبات','Compare arrangements'), wide:true, html:'<div class="ec-compare">'+models.map(({name,model})=>'<article><div>'+thumbnail(model)+'</div><h3>'+escapeHTML(name)+'</h3><p>'+num(model.w)+' × '+num(model.d)+t(' سم · ',' cm · ')+num(area(model))+t(' م²',' m²')+'</p><p>'+t('عدد العناصر: ','Pieces: ')+num(model.pieces.length)+'</p></article>').join('')+'</div>'});
  }
  function arrangements() {
    const target = $('#arrangements') || $('[data-act=arrangements]') || $('#save');
    const toggle = anchor === target;
    closePop(); if (toggle) return;
    const room = repo.get(), layouts = room?.layouts || [];
    const models = layouts.map(l => ({...l, model:normalizeRoom({...room,...(l.w?geometry(l):{}),layouts:[]},l)}));
    const cards = models.map((l,i)=>'<li><div class="ec-thumb">'+thumbnail(l.model)+'</div><div><h3>'+escapeHTML(l.name)+'</h3><div class="ec-actions"><button data-open="'+i+'">'+t('فتح','Open')+'</button><button data-rename="'+i+'">'+t('تسمية','Rename')+'</button><button data-delete="'+i+'">'+t('حذف','Delete')+'</button></div></div>'+(layouts.length>1?'<label><input type="checkbox" data-compare="'+i+'" aria-label="'+t('اختيار ','Select ')+escapeHTML(l.name)+t(' للمقارنة',' for comparison')+'"></label>':'')+'</li>').join('');
    const p = panel(target,t('ترتيبات الغرفة','Room arrangements'),'<button class="ec-main ec-new">'+t('حفظ كترتيب جديد','Save as new arrangement')+'</button>'+(cards?'<ul class="ec-list">'+cards+'</ul>':'<p>'+t('احفظ ترتيبك الأول لتعود إليه هنا.','Save your first arrangement to find it here.')+'</p>')+(layouts.length>1?'<button class="ec-compare-btn" disabled>'+t('مقارنة ترتيبين','Compare two arrangements')+'</button>':''),'ec-arrangements');
    const checks = [...p.querySelectorAll('[data-compare]')];
    p.onchange = () => {
      const count = checks.filter(c=>c.checked).length;
      for (const c of checks) c.disabled = count >= 2 && !c.checked;
      p.querySelector('.ec-compare-btn').disabled = count !== 2;
    };
    p.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('ec-new')) {save(true); return;}
      if (b.classList.contains('ec-compare-btn')) {compare(checks.filter(c=>c.checked).map(c=>models[c.dataset.compare])); return;}
      if (b.dataset.open !== undefined) {
        const l = models[b.dataset.open];
        function open() {
          clearTimeout(timer); dirty = false;
          const next = {...l.model, id:ctx.roomId, name:ctx.name, references:getModel().references || []};
          activeId = l.id; syncLayoutURL(); replaceModel(next); changed(); persistDraft();
          closePop({restore:true}); toast(t('فُتح الترتيب «','Opened “')+l.name+t('».','”.'));
        }
        // Opening another layout replaces the current working copy. Preserve
        // deliberate edits by asking only when the draft differs from its source.
        const baseline = models.find(m=>m.id===activeId)?.model;
        if ((!baseline && getModel().pieces.length) || (baseline && JSON.stringify(geometry(baseline))!==JSON.stringify(geometry(getModel())))) {
          closePop({restore:true}); editorDialog({title:t('فتح الترتيب؟','Open arrangement?'),html:'<p>'+t('سيحلّ هذا الترتيب محل المسودة الحالية.','This arrangement will replace the current draft.')+'</p>',submitLabel:t('فتح الترتيب','Open arrangement'),onSubmit:open});
        } else open();
      }
      if (b.dataset.rename !== undefined) {
        const l = models[b.dataset.rename]; closePop({restore:true});
        nameDialog(t('تسمية الترتيب','Rename arrangement'), l.name, name => {
          if (change(r=>{r.layouts.find(item=>item.id===l.id).name=name;})) toast(t('حُدّث اسم الترتيب.','Arrangement renamed.'));
        });
      }
      if (b.dataset.delete !== undefined) {
        const l = models[b.dataset.delete]; closePop({restore:true});
        confirmDialog(t('حذف الترتيب؟','Delete arrangement?'),t('سيُحذف «','Delete “')+l.name+t('» من ترتيبات الغرفة.','” from this room?'), () => {
          if (!change(r=>{r.layouts=r.layouts.filter(item=>item.id!==l.id); if(r.activeLayout===l.id) r.activeLayout=null;})) return;
          if(activeId===l.id){ activeId=null; syncLayoutURL(); changed(); persistDraft(); }
          toast(t('حُذف الترتيب.','Arrangement deleted.'));
        });
      }
    };
  }

  function outside(e) {
    if (pop && !pop.contains(e.target) && !anchor?.contains(e.target)) closePop();
  }
  function escape(e) {if (e.key==='Escape' && pop) closePop({restore:true});}
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('keydown',escape);
  window.addEventListener('resize',place);
  window.addEventListener('pagehide',persistDraft);
  if (!localStorage.getItem(tourKey)) requestAnimationFrame(startTour);
  return {prepareReload(){persistDraft();return !dirty},changed,save,arrangements,help,startTour,dispose(){
    persistDraft(); closePop({dismissTour:false});
    document.removeEventListener('pointerdown',outside,true); document.removeEventListener('keydown',escape);
    window.removeEventListener('resize',place); window.removeEventListener('pagehide',persistDraft);
  }};
}
