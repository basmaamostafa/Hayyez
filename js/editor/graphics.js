import {phrase} from "../nav.js";
import {formatNumber,catalog, label, normalizeRoom, roomPolygon, assess} from './model.js';

const ink='var(--navy,#0B1F3B)', line='var(--slate,#3E5F82)', steel='var(--steel,#7F9DB8)', ice='var(--ice,#D6E6F4)', white='var(--white,#fff)';
const paper='#F4F8FB', fabric='#C6D8E5', print='#E7EEF3', warning='var(--warning,#C2410C)';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rect=(x,y,w,h,fill,rx=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${rx}"/>`;
const path=(d,fill='none',extra='')=>`<path d="${d}" fill="${fill}" ${extra}/>`;
const circle=(cx,cy,r,fill)=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const concat=items=>items.join('');
const pts=xy=>xy.map(p=>p.join(',')).join(' ');
const poly=(points,fill,extra='')=>`<polygon points="${pts(points)}" fill="${fill}" ${extra}/>`;
const dpath=points=>'M'+points.map(pt=>pt.join(' ')).join('L')+'Z';
const arc=(w,d)=>`M0 0H${w}A${w} ${d} 0 0 1 0 ${d}Z`;

function leaves(w,d) {
  return '<g transform="translate('+w/2+' '+d/2+') scale('+w/48+' '+d/48+')">'+
    circle(0,0,16,paper)+Array.from({length:9},(_,i)=>'<g transform="rotate('+i*40+')">'+
    path('M0 1 Q-8 -7 -2 -22 Q6 -12 0 1Z',i%2?ice:fabric)+path('M0 0L-2 -16')+'</g>').join('')+circle(0,0,2.8,line)+'</g>';
}
// Symbols follow the seat/back, pillow/cover, casework and footprint conventions of brand sheet 16.
function face(type,w,d) {
  const base=(fill=paper)=>rect(0,0,w,d,fill);
  const L=(points,extra='')=>path(points,'none',extra);
  switch(type){
    case 'bed':case 'single': {
      const count=type==='bed'?2:1, pillow=(w*.88-(count-1)*w*.04)/count;
      return base()+rect(0,0,w,d*.038,steel)+Array.from({length:count},(_,i)=>
        rect(w*.06+i*(pillow+w*.04),d*.075,pillow,d*.16,white,2.2)).join('')+
        rect(0,d*.29,w,d*.71,fabric)+rect(0,d*.29,w,d*.095,print)+
        L(`M${w*.045} ${d*.39}V${d*.965}H${w*.956}V${d*.39}`,'stroke-opacity=".44"')+
        rect(w*.57,d*.385,w*.33,d*.615,ice)+L(`M${w*.61} ${d*.405}V${d*.98}M${w*.86} ${d*.405}V${d*.98}`,'stroke-opacity=".32"');
    }
    case 'sofa':case 'armchair': {
      const seats=type==='sofa'?2:1;
      return base(fabric)+rect(0,0,w,d*.23,ice,2)+rect(0,d*.23,w*.085,d*.77,ice,2)+rect(w*.915,d*.23,w*.085,d*.77,ice,2)+
        Array.from({length:seats},(_,i)=>rect(w*.09+i*w*.82/seats,d*.27,w*.82/seats,d*.68,paper,3)).join('');
    }
    case 'wardrobe':return base(print)+L(`M0 ${d}L${w/2} ${d*.28}L${w} ${d}M${w/2} 0V${d}M0 ${d*.12}H${w}`);
    case 'desk':return base(print)+rect(w*.31,d*.19,w*.38,d*.39,ice)+rect(w*.33,d*.21,w*.34,d*.06,line)+
      L(`M${w*.34} ${d*.48}h${w*.32}`)+rect(w*.09,d*.2,w*.12,d*.34,white)+L(`M${w*.11} ${d*.24}v${d*.25}`);
    case 'shelf':return base(fabric)+L(`M${w/3} 0V${d}M${w*2/3} 0V${d}`);
    case 'chair':return base()+rect(0,0,w,d*.18,fabric)+rect(w*.08,d*.27,w*.84,d*.63,ice,2);
    case 'coffee':case 'dining':return base(print)+rect(w*.04,d*.06,w*.92,d*.88,paper,1);
    case 'nightstand':return base(print)+circle(w*.55,d*.48,Math.min(w,d)*.26,white)+circle(w*.55,d*.48,Math.min(w,d)*.08,ice);
    case 'plant':return leaves(w,d);
    case 'door':return path(arc(w,d),paper,'stroke-dasharray="4 3"')+
      L(`M0 0H${w}`,'stroke="'+paper+'" stroke-width="7"')+
      L(`M0 0V${d}`,'stroke-width="3"')+circle(0,0,2,ink);
    case 'window':return base(white)+L(`M0 ${d*.48}H${w}M${w*.5} 0V${d}`);
    case 'column':return base(steel)+L(`M0 0L${w} ${d}M${w} 0L0 ${d}`);
    default:return base();
  }
}
function oriented(p) {
  const angle=p.angle||0,swap=angle%180!==0,w=swap?p.d:p.w,d=swap?p.w:p.d;
  const origin=angle===90?[p.w,0]:angle===180?[p.w,p.d]:angle===270?[0,p.d]:[0,0];
  return '<g transform="translate('+origin.join(' ')+') rotate('+angle+')">'+
    (p.mirror?'<g transform="translate('+w+' 0) scale(-1 1)">':'')+
    face(p.type,w,d)+(p.mirror?'</g>':'')+'</g>';
}

export function iconSvg(type) {
  const item=catalog.find(p=>p.type===type);
  if(!item)return '';
  const {w,d}=item,stroke=Math.max(w,d)*.015;
  return `<svg aria-hidden="true" focusable="false" viewBox="${[-5,-5,w+10,d+10].join(' ')}"><g stroke="${line}" stroke-width="${stroke}" stroke-linejoin="round">${face(type,w,d)}</g></svg>`;
}
function selectedOverlay(p,scale) {
  const {w,d}=p,s=scale;
  const corners=[[0,0],[w,0],[0,d],[w,d]].map(([x,y])=>rect(x-2.6*s,y-2.6*s,5.2*s,5.2*s,white)).join('');
  const cx=w/2,cy=-19*s;
  return '<g stroke="'+line+'" stroke-width="'+1.4*s+'">'+
    rect(0,0,w,d,'none')+corners+path('M'+cx+' 0V'+cy)+
    '<g data-rotate="'+escape(p.id)+'" aria-hidden="true" style="cursor:crosshair">'+
    circle(cx,cy,13*s,'transparent').replace('<circle','<circle stroke="none"')+circle(cx,cy,6*s,white)+
    path('M'+(cx-2.8*s)+' '+(cy+1*s)+'a'+3*s+' '+3*s+' 0 1 1 '+4.2*s+' '+1.7*s)+'</g></g>';
}
function ruler(w,d,pad,unit) {
  const size=pad*.2,extent=pad*.44,a=-extent;
  const num=v=>formatNumber(unit==='m'?v/100:Math.round(v));
  const txt=(value,transform)=>'<text transform="'+transform+'" text-anchor="middle" dominant-baseline="central" direction="'+phrase('rtl','ltr')+'" fill="'+line+'" stroke="none" font-family="Manrope,sans-serif" font-size="'+size+'" font-weight="600">'+num(value)+' '+(unit==='m'?phrase('م','m'):phrase('سم','cm'))+'</text>';
  return `<g stroke="${steel}" stroke-width="${pad*.015}" fill="none">`+
    path(`M0 -8V${a-5}M${w} -8V${a-5}M0 ${a}H${w}M-8 0H${a-5}M-8 ${d}H${a-5}M${a} 0V${d}`)+
    path(`M-3 ${a+3}l6 -6M${w-3} ${a+3}l6 -6M${a-3} 3l6 -6M${a-3} ${d+3}l6 -6`,'none','stroke="'+line+'"')+
    txt(w,`translate(${w/2} ${a-size*.95})`)+txt(d,`translate(${a-size*.95} ${d/2}) rotate(-90)`)+'</g>';
}
export function planSvg(room,{selected=null,interactive=false,dimensions=true,unit='cm',validation,original}={}) {
  const {w,d}=room,polyPoints=roomPolygon(room),pad=Math.max(w,d)*(dimensions?.125:.055);
  const scale=Math.max(w,d)/480;
  let body=path(dpath(polyPoints),paper,`stroke="${ink}" stroke-width="5.5" stroke-linejoin="miter"`);
  // Fine planks follow the actual outline; both template notches terminate the courses.
  for(let y=22;y<d;y+=22){
    const end=room.shape==='L'&&y<d*.4?w*.6:room.shape==='cut'&&y<d*.28?w*.72+y*w/d:w;
    body+=path('M3 '+y+'H'+(end-3),'none','stroke="#DAE4EB" stroke-width=".65"');
    for(let x=39+((Math.floor(y/22)%3)*62);x<end-5;x+=184) {
      body+=path('M'+x+' '+y+'v-'+Math.min(20,y),'none','stroke="#DEE7ED" stroke-width=".55"');
    }
  }
  validation ||= interactive?assess(room):{overlays:[],findings:[]};
  // Clearance zones are drawn only inside the room: a zone cut by a wall reads as 'no space here', not as a shape outside.
  const clip='zc'+Math.random().toString(36).slice(2,8);
  let zonesSvg='';
  for(const z of validation.overlays){
    if(z.blocked||z.owner===selected){
      const color=z.blocked?'#C2410C':'#3E5F82';
      zonesSvg+='<g fill-opacity=".16" stroke="'+color+'" stroke-dasharray="4 3">'+rect(z.x,z.y,z.w,z.d,color)+'</g>';
    }
  }
  if(zonesSvg)body+='<clipPath id="'+clip+'"><path d="'+dpath(polyPoints)+'"/></clipPath><g pointer-events="none" clip-path="url(#'+clip+')">'+zonesSvg+'</g>';
  for(const p of [...room.pieces].sort((a,b)=>(a.id===selected)-(b.id===selected))){
    const active=selected===p.id,blocked=validation.findings.some(f=>f.p.id===p.id||f.other?.id===p.id);
    const attrs=interactive?`data-piece="${escape(p.id)}" tabindex="0" role="button" aria-pressed="${active}" aria-label="${escape(label(p.type))}"`:'';
    body+=`<g ${attrs} transform="translate(${p.x} ${p.y})" stroke="${blocked?warning:line}" stroke-width="1.55" stroke-linejoin="round">`+
      (interactive?rect(0,0,p.w,p.d,'transparent').replace('<rect','<rect stroke="none"'):'')+
      (p.type==='door' && interactive?oriented(p).replace('fill="'+paper+'"','fill="'+(blocked?'#C2410C':'#3E5F82')+'" fill-opacity=".18"'):oriented(p))+
      (blocked?'<g pointer-events="none">'+circle(p.w/2,p.d/2,8*scale,'#C2410C')+'<text x="'+p.w/2+'" y="'+p.d/2+'" text-anchor="middle" dominant-baseline="central" fill="white" stroke="none" font-size="'+13*scale+'">!</text></g>':'')+(active&&interactive?selectedOverlay(p,scale):'')+'</g>';
  }
  if(original)for(const p of original)body+='<g pointer-events="none" stroke="'+line+'" stroke-width="2" stroke-dasharray="6 4">'+rect(p.x,p.y,p.w,p.d,'none')+'</g>';
  if(dimensions)body+=ruler(w,d,pad,unit);
  return `<svg xmlns="http://www.w3.org/2000/svg" direction="ltr" role="${interactive?'group':'img'}" aria-label="${phrase('المخطط الأفقي','Floor plan')}" viewBox="${[-pad,-pad,w+2*pad,d+pad*1.65].join(' ')}">${body}</svg>`;
}
export const thumbnail=raw=>planSvg(normalizeRoom(raw),{dimensions:false});

const iso=(x,y,z=0)=>[(x-y)*.866,(x+y)*.435-z];
const isoFace=(vertices,fill)=>poly(vertices.map(([x,y,z])=>iso(x,y,z)),fill);
function block(x,y,w,d,bottom,top,light,shade,lid) {
  const u=x+w,v=y+d;
  return isoFace([[x,v,bottom],[u,v,bottom],[u,v,top],[x,v,top]],light)+
    isoFace([[u,y,bottom],[u,v,bottom],[u,v,top],[u,y,top]],shade)+
    isoFace([[x,y,top],[u,y,top],[u,v,top],[x,v,top]],lid);
}
function surface(p,z,drawing) {
  const [tx,ty]=iso(p.x,p.y,z);
  return `<g transform="matrix(.866 .435 -.866 .435 ${tx} ${ty})">${drawing}</g>`;
}
function extrude(p) {
  const {x,y,w,d,h}=p;
  const cuboid=(lo,hi,light=fabric,dark=steel,lid=paper)=>block(x,y,w,d,lo,hi,light,dark,lid);
  switch(p.type) {
    case 'door':return surface(p,1,oriented(p));
    case 'window': {
      const at=p.angle%180===0?{x,y:y+d/3,w,d:d/3}:{x:x+w/3,y,w:w/3,d};
      return block(at.x,at.y,at.w,at.d,h*.5,h*.5+3,line,steel,paper)+
        block(at.x,at.y,at.w,at.d,h*.5+3,h,ice,steel,paper);
    }
    case 'plant': {
      const r=Math.min(w,d)*.3;
      const [cx,cy]=iso(x+w/2,y+d/2), canopy=h*.65;
      return `<path d="M${cx-r} ${cy-h*.32}q0 -7 ${r} -7t${r} 7l-${r*.22} ${h*.28}q-${r*.78} 7 -${r*1.56} 0Z" fill="${fabric}"/>`+
        path(`M${cx} ${cy-h*.24}V${cy-h}`,'none','stroke-width="2.5"')+
        surface(p,canopy,leaves(w,d))+surface({...p,x:x+w*.16,y:y+d*.16},h,leaves(w*.68,d*.68));
    }
    case 'desk':case 'coffee':case 'dining':case 'chair': {
      const leg=Math.min(w,d)*.095;
      return [[.07,.08],[.87,.08],[.07,.85],[.87,.85]].map(([dx,dy])=>
        block(x+w*dx,y+d*dy,leg,leg,0,h-4,steel,line,ice)).join('')+
        cuboid(h-5,h)+surface(p,h,oriented(p))+
        (p.type==='chair'?seatBack(p,h,h+28):'');
    }
    case 'bed':case 'single': return cuboid(4,h*.64,steel,line,ice)+cuboid(h*.64,h,fabric,steel,paper)+
      surface(p,h,oriented(p))+seatBack(p,h,h+20);
    case 'sofa':case 'armchair':return cuboid(5,h*.75)+surface(p,h*.75,oriented(p))+seatBack(p,h*.75,h+12);
    default: {
      let body=cuboid(0,h,p.type==='column'?steel:fabric,p.type==='column'?line:steel,print);
      if(p.type==='wardrobe'||p.type==='shelf'){
        const [a,b]=[iso(x+w*.5,y+d,3),iso(x+w*.5,y+d,h-2)];
        body+=path('M'+a.join(' ')+'L'+b.join(' '),'none','stroke="'+line+'"');
      }
      return body+surface(p,h,oriented(p));
    }
  }
}
function seatBack(p,base,cap) {
  const thick=Math.min(p.w,p.d)*.095;
  const sides={
    0:[p.x,p.y,p.w,thick],90:[p.x+p.w-thick,p.y,thick,p.d],
    180:[p.x,p.y+p.d-thick,p.w,thick],270:[p.x,p.y,thick,p.d]
  };
  return block(...sides[p.angle||0],base,cap,fabric,steel,ice);
}
export function isoSvg(room) {
  const points=roomPolygon(room),{w,d}=room;
  const topWall=Math.min(82,Math.min(w,d)*.22);
  const floor=points.map(([x,y])=>iso(x,y,-6));
  let scene=poly(floor,steel)+isoFace(points,paper);
  for(let y=22;y<d;y+=22) {
    const end=room.shape==='L'&&y<d*.4?w*.6:room.shape==='cut'&&y<d*.28?w*.72+y*w/d:w;
    scene+=path('M'+iso(0,y).join(' ')+'L'+iso(end,y).join(' '),'none','stroke="#D0DDE6" stroke-width=".8"');
  }
  // Cut away the near two walls. Leave a low edge on a diagonal corner.
  for(let i=0;i<points.length;i++) {
    const [x,y]=points[i],[u,v]=points[(i+1)%points.length];
    if(y===d&&v===d || x===w&&u===w)continue;
    const z=x===0&&u===0||y===v?topWall:topWall*.46;
    scene+=isoFace([[x,y],[u,v],[u,v,z],[x,y,z]],y===v?print:ice);
    const a=iso(x,y,z),b=iso(u,v,z);
    scene+=path('M'+a.join(' ')+'L'+b.join(' '),'none','stroke="'+line+'" stroke-width="2.4"');
  }
  const pieces=[...room.pieces].sort((a,b)=>
    (a.type==='door'?-Infinity:a.x+a.y+(a.w+a.d)*.5)-(b.type==='door'?-Infinity:b.x+b.y+(b.w+b.d)*.5));
  scene+=concat(pieces.map(extrude));
  const bounds=[...floor,...points.map(([x,y])=>iso(x,y,topWall)),...pieces.flatMap(p=>
    [[p.x,p.y],[p.x+p.w,p.y],[p.x,p.y+p.d],[p.x+p.w,p.y+p.d]].map(([x,y])=>iso(x,y,p.h+28)))];
  const xs=bounds.map(pt=>pt[0]),ys=bounds.map(pt=>pt[1]),pad=Math.max(w,d)*.065;
  const minX=Math.min(...xs),minY=Math.min(...ys);
  const box=[minX-pad,minY-pad,Math.max(...xs)-minX+pad*2,Math.max(...ys)-minY+pad*2];
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${phrase('منظور الغرفة ثلاثي الأبعاد','3D room view')}" viewBox="${box.join(' ')}"><g stroke="${line}" stroke-width="1.1" stroke-linejoin="round">${scene}</g></svg>`;
}
