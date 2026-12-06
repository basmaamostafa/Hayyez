export const room = {w:480, h:330, door:{x:480,y:330,r:80}, window:{y:50,h:100},
  wardrobe:{x:120,y:0,w:140,h:55}, access:{x:120,y:55,w:140,h:65}};
export const furniture = {
  bed:{name:'السرير', w:160,h:200}, desk:{name:'المكتب',w:120,h:60},
  side:{name:'الطاولة الجانبية',w:45,h:40}
};
const pose = (x,y,r=0)=>({x,y,r});
export const layouts = {
  A:{bed:pose(135,75),desk:pose(5,230),side:pose(425,275)},
  B:{bed:pose(275,65,1),desk:pose(0,50),side:pose(420,15)},
  C:{bed:pose(15,125,1),desk:pose(330,20),side:pose(230,235)}
};
export const snap = n=>Math.round(n/5)*5;
export function origin(id,p) {
  const {w,h}=furniture[id];
  return [p.x+[0,h,w,0][p.r],p.y+[0,0,h,w][p.r]];
}
// Transform local desk accessories by the same quarter turn as their parent.
export function rect(id,p,x=0,y=0,w=furniture[id].w,h=furniture[id].h) {
  const [ox,oy]=origin(id,p);
  const [dx,dy,width,height]=[[x,y,w,h],[-y-h,x,h,w],[-x-w,-y-h,w,h],[y,-x-w,h,w]][p.r];
  return {x:ox+dx,y:oy+dy,w:width,h:height};
}
export const chair=p=>rect('desk',p,38,60,44,28);
export const pullout=p=>rect('desk',p,38,60,44,70);
export const overlaps=(a,b)=>a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h;
export const outside=b=>b.x<0 || b.y<0 || b.x+b.w>room.w || b.y+b.h>room.h;
export function inSwing(b) {
  const {x,y,r}=room.door;
  if(b.x>=x || b.y>=y)return false;
  return Math.hypot(Math.max(0,x-b.x-b.w),Math.max(0,y-b.y-b.h))<r;
}
export function analyze(layout) {
  const solids=Object.entries(layout).map(([id,p])=>({id,...rect(id,p)}));
  solids.push({id:'desk',...chair(layout.desk)});
  const conflicts=[];
  function flag(type,ids,message) {
    if(!conflicts.some(c=>c.type===type && c.ids.join()===ids.join()))conflicts.push({type,ids,message});
  }
  solids.forEach((b,i)=>{
    const name=furniture[b.id].name, verb=b.id==='side'?'ت':'ي';
    if(outside(b))flag('bounds',[b.id],name+' '+verb+'تجاوز حدود الغرفة. انقل القطعة إلى الداخل.');
    if(inSwing(b))flag('door',[b.id],name+' '+verb+'عترض الباب. اترك قوس الفتح فارغًا.');
    if(overlaps(b,room.wardrobe))flag('overlap',[b.id],name+' '+verb+'تداخل مع الخزانة. أبعد القطعة عن جسم الخزانة.');
    if(overlaps(b,room.access))flag('access',[b.id],name+' '+verb+'عيق فتح الخزانة. انقل القطعة خارج نطاق الفتح.');
    for(const a of solids.slice(0,i))if(a.id!==b.id && overlaps(a,b)){
      const ids=[a.id,b.id].sort();
      flag('overlap',ids,furniture[ids[0]].name+' يتداخل مع '+furniture[ids[1]].name+'. افصل بين القطعتين.');
    }
  });
  const zone=pullout(layout.desk);
  if(outside(zone)||inSwing(zone)||[room.wardrobe,...solids.filter(s=>s.id!=='desk')].some(s=>overlaps(s,zone)))
    flag('chair',['desk'],'مساحة سحب الكرسي ضيقة. اترك ٧٠ سم أمام المكتب.');
  // Clear depth along the entry-side aisle, from the bed midpoint to the door.
  const bed=rect('bed',layout.bed), start=bed.x+bed.w/2;
  const walkway=Math.max(0,room.h-Math.max(0,...solids.filter(s=>s.x+s.w>start && s.x<room.w).map(s=>s.y+s.h)));
  return {conflicts,metrics:{walkway,conflicts:conflicts.length,access:!solids.some(s=>overlaps(s,room.access)||overlaps(s,room.wardrobe))}};
}
