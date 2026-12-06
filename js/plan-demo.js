import {layouts,furniture,rect,snap,analyze,room} from './plan-state.js';
import {planView,drawOblique} from './plan-view.js';

const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
export function setupEditor() {
  const root=document.querySelector('#plan'), find=s=>root.querySelector(s);
  const svg=find('#editor-svg'), oblique=find('#oblique-svg'), picker=find('select');
  const draw=planView(svg);
  let layout=structuredClone(layouts.A), selected='bed', view='2', drag=null;
  svg.setAttribute('tabindex','0');
  svg.setAttribute('aria-describedby','position-label');
  function render(){
    const p=layout[selected], b=rect(selected,p), {conflicts,metrics}=analyze(layout);
    draw(layout,{selected,conflicts});
    svg.style.display=view==='2'?'block':'none';
    oblique.style.display=view==='3'?'block':'none';
    if(view==='3')drawOblique(oblique,layout);
    find('#editor-paper').classList.toggle('is-oblique',view==='3');
    picker.value=selected;
    find('#piece-size').textContent=b.w+' × '+b.h+' cm';
    find('#position-label').textContent='من اليسار '+p.x+' سم · من الأعلى '+p.y+' سم';
    svg.setAttribute('aria-label','مخطط الغرفة. القطعة المحددة '+furniture[selected].name+'، حرّكها بالأسهم.');
    const messages=conflicts.map(c=>'<li>'+c.message+'</li>').join('')||'<li>✓ لا توجد تعارضات في هذا التوزيع.</li>';
    const list=find('#plan-issues');
    const content=messages+(metrics.walkway<60?'<li>الممر عند قدم السرير أضيق من ٦٠ سم.</li>':'');
    if(list.innerHTML!==content)list.innerHTML=content;
    list.classList.toggle('warnings',conflicts.length>0);
    root.querySelectorAll('[data-view]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.view===view)));
  }
  function move(x,y){
    const p=layout[selected], b=rect(selected,p);
    // Keep a grabbable edge visible while still allowing a boundary conflict.
    p.x=Math.max(15-b.w,Math.min(room.w-15,snap(x)));
    p.y=Math.max(15-b.h,Math.min(room.h-15,snap(y)));
    render();
  }
  function rotate(){layout[selected].r=(layout[selected].r+1)%4;move(layout[selected].x,layout[selected].y);}
  function nudge(key){const [dx,dy]=directions[key];move(layout[selected].x+5*dx,layout[selected].y+5*dy);}
  picker.addEventListener('change',()=>{selected=picker.value;render();});
  root.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.target===picker)return;
    if(directions[event.key]){event.preventDefault();nudge(event.key);}
    else if(event.key.toLowerCase()==='r'){event.preventDefault();rotate();}
  });
  find('#rotate').addEventListener('click',rotate);
  root.querySelectorAll('[data-direction]').forEach(btn=>btn.addEventListener('click',()=>nudge(btn.dataset.direction)));
  root.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{view=btn.dataset.view;render();}));
  find('#reset-plan').addEventListener('click',()=>{layout=structuredClone(layouts.A);selected='bed';view='2';render();});
  const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  svg.addEventListener('pointerdown',e=>{
    const g=e.target.closest('[data-piece]');
    if(!g||drag||e.button!==0)return;
    selected=g.dataset.piece;
    const pt=point(e),p=layout[selected];
    drag={id:e.pointerId,dx:pt.x-p.x,dy:pt.y-p.y};
    svg.setPointerCapture(e.pointerId);svg.focus({preventScroll:true});render();
  });
  svg.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const pt=point(e);move(pt.x-drag.dx,pt.y-drag.dy);
  });
  svg.addEventListener('lostpointercapture',()=>{drag=null;});
  render();
}
