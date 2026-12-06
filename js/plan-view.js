import {room,furniture,origin,rect,chair} from './plan-state.js';

const shapes={
  bed:'<rect width="160" height="200" rx="2" fill="#f6fafc"/><rect x="11" y="8" width="64" height="34" rx="9" fill="white"/><rect x="85" y="8" width="64" height="34" rx="9" fill="white"/><path d="M1 53Q80 61 159 52V199H1Z" fill="#d6e6f4"/><path d="M2 66Q80 75 158 65" fill="none"/>',
  desk:'<rect x="38" y="52" width="44" height="36" rx="7" fill="#b4c9d9"/><rect width="120" height="60" rx="2" fill="#e8e2d8"/><rect x="44" y="11" width="36" height="23" rx="2" fill="white"/><path d="M40 38H84"/>',
  side:'<rect width="45" height="40" rx="3" fill="#e8e2d8"/><circle cx="23" cy="19" r="9" fill="#fff"/>'
};
const box=b=>`x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"`;
let sequence=0;
export function planView(svg) {
  const grid='grid-'+sequence++;
  const {wardrobe,access,window:opening,door}=room;
  svg.setAttribute('viewBox','-32 -27 544 384');
  svg.innerHTML=`<defs><pattern id="${grid}" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#dce4e9" stroke-width=".8"/></pattern></defs>
  <rect width="480" height="330" fill="white"/><rect width="480" height="330" fill="url(#${grid})"/>
  <rect class="access-zone" ${box(access)} fill="#eaf3fb" stroke="#7f9db8" stroke-dasharray="5 4"/>
  <rect ${box(wardrobe)} fill="#e4dbcf" stroke="#776d61"/><path d="M190 0V55m-65 -6h130" fill="none" stroke="#a79a88"/>
  <path class="wall-line" d="M400 330H0V0H480V330" fill="none" stroke="#0b1f3b" stroke-width="5"/>
  <path d="M0 ${opening.y}v${opening.h}" stroke="#fff" stroke-width="6"/><path d="M-2 50v100h4V50Z" fill="#d6e6f4" stroke="#3e5f82"/>
  <path class="door-zone" d="M${door.x} ${door.y}h-80a80 80 0 0 1 80 -80Z" fill="#eef4fa" stroke="#7f9db8" stroke-dasharray="4 3"/><path d="M480 330v-80" stroke="#3e5f82" stroke-width="3"/>
  <g fill="none" stroke="#7f9db8"><path d="M0 -13H480M0 -18v10m480 -10v10M-15 0V330m-5 0h10m-10 -330h10"/></g>
  ${Object.keys(shapes).map(id=>`<g data-piece="${id}" stroke="#3e5f82" stroke-width="1.8">${shapes[id]}</g>`).join('')}`;
  const groups=[...svg.querySelectorAll('[data-piece]')].map(node=>({
    node,id:node.dataset.piece,pose:{x:0,y:0,angle:0}
  }));
  return function draw(layout,{selected,conflicts=[],animate=false}={}) {
    for(const {id,node:g,pose} of groups){
      const p=layout[id], [x,y]=origin(id,p);
      const target={x,y,angle:p.r*90};
      const paint=()=>g.setAttribute('transform',`translate(${pose.x} ${pose.y}) rotate(${pose.angle})`);
      gsap.killTweensOf(pose);
      if(animate && !matchMedia('(prefers-reduced-motion:reduce)').matches){
        gsap.to(pose,{...target,duration:.65,ease:'power2.inOut',onUpdate:paint,data:'layout-glide'});
      }else{
        Object.assign(pose,target);
        paint();
      }
      g.classList.toggle('piece-active',selected===id);
      g.classList.toggle('piece-conflict',conflicts.some(c=>c.ids.includes(id)));
    }
    for(const [selector,type] of [['.access-zone','access'],['.door-zone','door']])
      svg.querySelector(selector).classList.toggle('zone-conflict',conflicts.some(c=>c.type===type));
  };
}

export function drawOblique(svg,layout) {
  const project=(x,y,z)=>[x+.15*y+15,.59*y-.12*x+104-z].join(',');
  function block(b,z,top,side) {
    const {x,y,w,h}=b;
    const corners=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
    const face=(points,color)=>`<polygon points="${points.join(' ')}" fill="${color}"/>`;
    const ring=height=>corners.map(([a,b])=>project(a,b,height));
    const roof=ring(z),base=ring(0);
    return face([base[3],base[0],roof[0],roof[3]],side)+face([base[2],base[3],roof[3],roof[2]],side)+face(roof,top);
  }
  const wall=(x,y,w,h,height)=>block({x,y,w,h},height,'#0b1f3b','#293f61');
  const bed=layout.bed;
  const solids=[
    block(room.wardrobe,44,'#ede5d9','#bcad96'),
    ...Object.keys(furniture).sort((a,b)=>rect(a,layout[a]).y-rect(b,layout[b]).y).map(id=>{
      if(id==='bed')return block(rect(id,bed),21,'#d6e6f4','#94aec5')+
        [8,84].map(x=>block(rect(id,bed,x,8,68,32),25,'#f6fafc','#c4d6e5')).join('');
      if(id==='desk')return block(rect(id,layout[id]),33,'#e4dacb','#b09c82')+block(chair(layout.desk),18,'#7f9db8','#3e5f82');
      return block(rect(id,layout[id]),21,'#dfd3bf','#a39480');
    })
  ];
  svg.setAttribute('viewBox','-18 -28 610 362');
  svg.innerHTML=block({x:0,y:0,w:480,h:330},0,'#f3efe8','#d5ccbe')+wall(0,-5,485,5,57)+wall(480,0,5,330,57)+solids.join('')+wall(-5,0,5,50,18)+wall(-5,150,5,180,18)+wall(0,330,400,5,12);
}
