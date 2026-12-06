export const heights = [48, 200, 75, 85, 78, 44, 110];
export const opening = room => Math.min(room.doorWidth || 82, room.w, room.d);

export function doorHits(r,p) {
  const dx = r.hinge === 'left' ? p.x : r.w-p.x-p.w;
  return r.door && p.x<r.w && p.x+p.w>0 && p.y<r.d &&
    Math.hypot(Math.max(0,dx), Math.max(0,r.d-p.y-p.d)) < opening(r);
}

// Measure to the first solid object in front of the rotated footprint.
export function clearance(room, item, pieces) {
  const solids = pieces.filter(other => other !== item);
  if(room.shape==='L') solids.push({x:room.w*.6,y:0,w:room.w*.4,d:room.d*.4});
  if(room.column) solids.push(room.column);
  const angle=item.angle||0, horizontal=angle%180!==0;
  const axis=horizontal?'x':'y', size=horizontal?'w':'d';
  const cross=horizontal?'y':'x', breadth=horizontal?'d':'w';
  const forward=angle===0 || angle===270;
  const edge=item[axis]+(forward?item[size]:0);
  let distance=forward?room[size]-edge:edge;
  for(const solid of solids){
    if(solid[cross]>=item[cross]+item[breadth] || solid[cross]+solid[breadth]<=item[cross])continue;
    if(forward && solid[axis]+solid[size]>edge)distance=Math.min(distance,solid[axis]-edge);
    if(!forward && solid[axis]<edge)distance=Math.min(distance,edge-solid[axis]-solid[size]);
  }
  return Math.max(0,Math.round(distance));
}

export function perspective(room,pieces,symbol) {
  const {w,d}=room;
  const project=(x,y,z=0)=>[.86*(x-y),.42*(x+y)-z];
  const face=(points,fill)=>'<polygon points="'+points.map(p=>project(...p).join(',')).join(' ')+'" fill="var(--'+fill+')" stroke="var(--slate)" stroke-width="1.3"/>';
  const wall=(a,b,fill='ice')=>face([a,b,[...b,35],[...a,35]],fill);
  const floor=room.shape==='L'?[[0,0],[w*.6,0],[w*.6,d*.4],[w,d*.4],[w,d],[0,d]]:[[0,0],[w,0],[w,d],[0,d]];
  let scene=face(floor,'white')+floor.slice(0,-3).map((p,i)=>wall(p,floor[i+1])).join('')+wall([0,0],[0,d]);
  if(room.window)scene+=wall([w*.16,0],[w*.42,0],'white');
  if(room.door){
    const hinge=room.hinge==='left'?0:w, sign=hinge===0?1:-1, span=opening(room);
    const arc=Array.from({length:17},(_,i)=>[hinge+sign*span*Math.cos(i*Math.PI/32),d-span*Math.sin(i*Math.PI/32)]);
    scene+=face([[hinge,d],...arc],'ice');
  }
  const items=pieces.map(p=>({...p,h:p.h||heights[p.type]}));
  if(room.column)items.push({...room.column,h:180});
  const top=Math.min(-50,...items.map(p=>project(p.x,p.y,p.h)[1]-16));
  for(const p of items.sort((a,b)=>a.x+a.y+a.w+a.d-b.x-b.y-b.w-b.d)){
    const {x,y,w:width,d:depth,h}=p,right=x+width,front=y+depth;
    scene+=face([[x,front],[right,front],[right,front,h],[x,front,h]],'steel');
    scene+=face([[right,y],[right,front],[right,front,h],[right,y,h]],'slate');
    const [tx,ty]=project(x,y,h);
    scene+=p.type==null?face([[x,y,h],[right,y,h],[right,front,h],[x,front,h]],'ice'):
      '<g transform="matrix(.86 .42 -.86 .42 '+tx+' '+ty+')">'+symbol({...p,x:0,y:0})+'</g>';
  }
  const box=[-d*.86-28,top,(w+d)*.86+56,(w+d)*.42-top+35];
  return '<figure class="drawing perspective"><svg role="img" aria-label="منظور الغرفة" viewBox="'+box.join(' ')+'">'+scene+'</svg><figcaption>منظور الغرفة</figcaption></figure>';
}