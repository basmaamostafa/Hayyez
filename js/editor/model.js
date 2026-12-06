import {phrase} from '../nav.js';

const formatter = new Intl.NumberFormat(phrase('ar-EG','en'),{maximumFractionDigits:2,useGrouping:false});
export const formatNumber = value => formatter.format(value);

// The plan, its oblique projection and placement checks share oriented centimetre footprints.
const furniture = [
  ['bed','سرير مزدوج','Double bed',160,200,44,'النوم'], ['wardrobe','خزانة','Wardrobe',160,60,180,'النوم'],
  ['desk','مكتب','Desk',140,70,75,'العمل'], ['chair','كرسي','Chair',44,44,45,'الجلوس'],
  ['sofa','أريكة','Sofa',200,90,65,'الجلوس'], ['coffee','طاولة قهوة','Coffee table',120,60,40,'الجلوس'],
  ['shelf','وحدة رفوف','Shelving unit',160,36,105,'العمل'], ['armchair','كرسي بذراعين','Armchair',90,90,58,'الجلوس'],
  ['single','سرير مفرد','Single bed',96,200,44,'النوم'], ['nightstand','طاولة جانبية','Bedside table',46,44,44,'النوم'],
  ['plant','نبتة','Plant',48,48,65,'الجلوس'], ['dining','طاولة طعام','Dining table',120,85,75,'الطعام'],
  ['door','باب','Door',85,85,5,'العناصر الثابتة'], ['window','نافذة','Window',120,8,55,'العناصر الثابتة'],
  ['column','عمود','Column',35,35,135,'العناصر الثابتة']
];
const categoryNames = {'النوم':'Bedroom','العمل':'Office','الجلوس':'Living room','الطعام':'Dining','العناصر الثابتة':'Fixed elements'};
export const catalog = furniture.map(([type,arabic,english,w,d,h,category]) => ({
  type,name:phrase(arabic,english),w,d,h,
  category:phrase(category,categoryNames[category]),fixed:category==='العناصر الثابتة'
}));
const byType = new Map(catalog.map(item=>[item.type,item]));
export const label = type => byType.get(type)?.name || '';
export function makePiece(type) {
  const {w,d,h}=byType.get(type);
  return {id:crypto.randomUUID(),type,x:0,y:0,w,d,h,angle:0};
}
const number = (value,fallback,min=-Infinity) => Number.isFinite(Number(value)) && value!=null ? Math.max(min,Number(value)) : fallback;
const quarter = deg => ((Math.round(deg/90)*90)%360+360)%360;

export function normalizeRoom(raw={},layout) {
  const saved = layout?.room || layout || raw;
  const room = {...raw,w:number(saved.w,number(raw.w,480,1),1),d:number(saved.d,number(raw.d,330,1),1),
    shape:saved.shape || raw.shape || 'rectangle',layouts:raw.layouts || []};
  const source = saved.pieces ?? raw.pieces ?? raw.layouts?.[0]?.pieces ?? [];
  room.pieces = source.flatMap(p=>{
    const item=typeof p.type==='number' ? catalog[p.type] : byType.get(p.type);
    if(!item)return [];
    return [{...p,id:p.id || crypto.randomUUID(),type:item.type,x:number(p.x,0),y:number(p.y,0),
      angle:quarter(number(p.angle,0)),w:number(p.w,item.w,1),d:number(p.d,item.d,1),h:number(p.h,item.h,1)}];
  });
  if (raw.door && !room.pieces.some(p=>p.type==='door')) {
    const span=Math.min(raw.doorWidth || 82,room.w,room.d);
    room.pieces.push({...makePiece('door'),id:'room-door',angle:raw.hinge==='left'?180:180,mirror:raw.hinge==='left',
      x:raw.hinge==='left'?0:room.w-span,y:room.d-span,w:span,d:span});
  }
  if (raw.window && !room.pieces.some(p=>p.type==='window')) room.pieces.push({...makePiece('window'),id:'room-window',x:room.w*.16,w:room.w*.26});
  if (raw.column && !room.pieces.some(p=>p.type==='column')) room.pieces.push({...makePiece('column'),...raw.column,id:'room-column'});
  delete room.door; delete room.window; delete room.column;
  return room;
}

export function guestRoom() {
  const place=(type,x,y,w,d,angle=0)=>({...makePiece(type),id:'guest-'+type,x,y,w,d,angle});
  return {id:'guest-room',name:'غرفة النوم',w:480,d:350,shape:'rectangle',layouts:[],pieces:[
    place('bed',45,18,160,200),place('nightstand',220,18,45,45),
    place('wardrobe',52,286,155,60,180),place('desk',401,53,65,140,90),
    place('chair',343,100,44,44,270),place('plant',283,27,46,46),
    place('window',270,0,120,8),place('door',395,265,85,85,180)
  ]};
}
export function rotatePiece(p,delta=90) {
  if(quarter(delta)%180)[p.w,p.d]=[p.d,p.w];
  p.angle=quarter((p.angle||0)+delta);
  return p;
}
export function roomPolygon({w,d,shape}) {
  const corner = shape==='L'?[[w*.6,0],[w*.6,d*.4],[w,d*.4]]:
    shape==='cut'?[[w*.72,0],[w,d*.28]]:[[w,0]];
  return [[0,0],...corner,[w,d],[0,d]];
}
export function area(room) {
  const poly=roomPolygon(room);
  return Math.abs(poly.reduce((sum,[x,y],i)=>{
    const [u,v]=poly[(i+1)%poly.length];return sum+x*v-u*y;
  },0))/20000;
}
function inside(room,p) {
  if(p.x<-.001 || p.y<-.001 || p.x+p.w>room.w+.001 || p.y+p.d>room.d+.001)return false;
  if(room.shape==='L')return p.x+p.w<=room.w*.6+.001 || p.y>=room.d*.4-.001;
  if(room.shape==='cut')return p.x+p.w<=room.w*.72+p.y*room.w/room.d+.001;
  return true;
}
const overlaps = (a,b)=>a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.d && a.y+a.d>b.y;
function inSwing(door,p) {
  if(!overlaps(door,p))return false;
  let right=door.angle===90||door.angle===180,bottom=door.angle===180||door.angle===270;
  if(door.mirror){if(door.angle%180)bottom=!bottom;else right=!right}
  const dx=Math.max(0,right?door.x+door.w-p.x-p.w:p.x-door.x);
  const dy=Math.max(0,bottom?door.y+door.d-p.y-p.d:p.y-door.y);
  return (dx/door.w)**2+(dy/door.d)**2<1;
}
function contact(a,b) {
  if(a.type==='door')return inSwing(a,b);
  if(b.type==='door')return inSwing(b,a);
  return overlaps(a,b);
}
function onWall(room,p) {
  const pts=roomPolygon(room),angle=quarter(p.angle||0);
  return pts.some(([x,y],i)=>{
    const [u,v]=pts[(i+1)%pts.length];
    if(y===v && (angle===0 || angle===180))return Math.abs(y-(angle===0?p.y:p.y+p.d))<.01 && p.x>=Math.min(x,u)-.01 && p.x+p.w<=Math.max(x,u)+.01;
    if(x===u && (angle===90 || angle===270))return Math.abs(x-(angle===270?p.x:p.x+p.w))<.01 && p.y>=Math.min(y,v)-.01 && p.y+p.d<=Math.max(y,v)+.01;
    return false;
  });
}
const wallFeature=p=>p.type==='door'||p.type==='window';
function valid(room,p,others) {
  return inside(room,p) && (!wallFeature(p)||onWall(room,p)) && !others.some(q=>contact(p,q));
}
export function issues(room,p) {
  const messages=[];
  if(!inside(room,p))messages.push(phrase('تتجاوز القطعة حدود الغرفة.','This piece extends beyond the room.'));
  if(wallFeature(p)&&!onWall(room,p))messages.push(phrase('ضع الفتحة بمحاذاة أحد الجدران.','Place this opening against a wall.'));
  for(const other of room.pieces) {
    if(other.id===p.id || !contact(p,other))continue;
    messages.push(p.type==='door'||other.type==='door'?phrase('مسار فتح الباب محجوب.','The door swing is blocked.'):phrase('تداخل مع ','Overlaps with ')+label(other.type)+'.');
  }
  return [...new Set(messages)];
}
const position=({x,y,w,d,angle})=>({x,y,w,d,angle});
export function findSpot(room,piece) {
  const others=room.pieces.filter(p=>p.id!==piece.id);
  const p={...piece};
  const axis=max=>{
    if(max<0)return [];
    const points=Array.from({length:Math.floor(max/5)+1},(_,i)=>i*5);
    if(points.at(-1)!==max)points.push(max);
    return points;
  };
  for(let turn=0;turn<(wallFeature(p)?4:2);turn++,rotatePiece(p)){
    const xs=axis(room.w-p.w),ys=axis(room.d-p.d);
    if(wallFeature(p)){
      for(const [wx,wy] of roomPolygon(room)){
        const horizontal=p.angle%180===0;
        for(const t of horizontal?xs:ys){
          p.x=horizontal?t:wx-(p.angle===90?p.w:0);
          p.y=horizontal?wy-(p.angle===180?p.d:0):t;
          if(valid(room,p,others))return position(p);
        }
      }
    }else for(const y of ys)for(const x of xs){
      p.x=x;p.y=y;if(valid(room,p,others))return position(p);
    }
  }
  return null;
}
export function clearances(room,p) {
  const others=room.pieces.filter(q=>q.id!==p.id);
  const result={};
  // Sweeping an edge measures the nearest solid, oblique cut or door arc.
  for(const [side,axis,span,negative] of [['left','x','w',true],['right','x','w',false],['top','y','d',true],['bottom','y','d',false]]) {
    let low=0,high=Math.max(room.w,room.d);
    const rect={...p,type:'solid'};
    for(let i=0;i<15;i++){
      const mid=(low+high)/2;
      rect[span]=p[span]+mid;
      rect[axis]=p[axis]-(negative?mid:0);
      if(inside(room,rect)&&!others.some(q=>contact(rect,q)))low=mid;else high=mid;
    }
    result[side]=Math.round(low);
  }
  return result;
}
