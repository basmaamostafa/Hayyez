import {formatNumber} from './model.js';
import {phrase} from '../nav.js';
export function attachCamera({viewport,sheet,point,pick,move,finish,rotate,clear,editable}) {
  let scale=1,x=0,y=0,space=false,hand=false,gesture=null;
  const pointers=new Map();
  function paint(){
    sheet.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
    document.querySelector('#zoom').textContent=formatNumber(Math.round(scale*100))+phrase('٪','%');
    viewport.classList.toggle('is-hand',space||hand);
  }
  function zoom(factor,cx,cy){
    const rect=viewport.getBoundingClientRect(),dx=(cx??rect.left+rect.width/2)-rect.left-rect.width/2,dy=(cy??rect.top+rect.height/2)-rect.top-rect.height/2;
    const next=Math.max(.3,Math.min(4,scale*factor));
    x=dx-(dx-x)*next/scale;y=dy-(dy-y)*next/scale;scale=next;paint();
  }
  const pair=()=>{const [a,b]=pointers.values();return {dist:Math.hypot(a.x-b.x,a.y-b.y),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2}};
  viewport.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-Math.max(-120,Math.min(120,e.deltaY))*.0025),e.clientX,e.clientY)},{passive:false});
  viewport.onpointerdown=e=>{
    if(e.button!==0&&e.button!==1)return;
    const piece=e.target.closest('[data-piece]'),handle=e.target.closest('[data-rotate]');
    viewport.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){if(gesture?.kind==='piece')finish();gesture={kind:'pinch',...pair()};return}
    if(space||hand||e.button===1){gesture={kind:'pan',x:e.clientX-x,y:e.clientY-y};return}
    if(handle&&editable()){rotate();return}
    if(piece&&editable()){const pos=point(e);pick(piece.dataset.piece);gesture={kind:'piece',pos};return}
    gesture={kind:'background',x:e.clientX-x,y:e.clientY-y,sx:e.clientX,sy:e.clientY};
  };
  viewport.onpointermove=e=>{
    if(!pointers.has(e.pointerId)||!gesture)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(gesture.kind==='pinch'&&pointers.size>=2){
      const p=pair();x+=p.cx-gesture.cx;y+=p.cy-gesture.cy;zoom(p.dist/Math.max(1,gesture.dist),p.cx,p.cy);Object.assign(gesture,p);return;
    }
    if(gesture.kind==='piece'){const pos=point(e);move(pos.x-gesture.pos.x,pos.y-gesture.pos.y);return}
    if(gesture.kind==='pan'||gesture.kind==='background'){x=e.clientX-gesture.x;y=e.clientY-gesture.y;paint()}
  };
  function end(e){
    if(!pointers.delete(e.pointerId))return;
    if(gesture?.kind==='piece')finish();
    if(e.type==='pointerup'&&gesture?.kind==='background'&&Math.hypot(e.clientX-gesture.sx,e.clientY-gesture.sy)<3)clear();
    gesture=null;
    if(pointers.size===1){const [p]=pointers.values();gesture={kind:'pan',x:p.x-x,y:p.y-y}}
  }
  viewport.onpointerup=end;viewport.onpointercancel=end;viewport.onlostpointercapture=end;
  window.addEventListener('keydown',e=>{if(e.code==='Space'&&['BODY','SECTION','svg','g'].includes(document.activeElement?.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();space=true;paint()}});
  window.addEventListener('keyup',e=>{if(e.code==='Space'){space=false;paint()}});
  window.addEventListener('blur',()=>{space=false;paint()});
  return {zoom,fit(){scale=1;x=0;y=0;paint()},hand(){hand=!hand;paint();return hand}};
}
