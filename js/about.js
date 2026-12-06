import { phrase } from './nav.js';
const notes=[...document.querySelectorAll('.story-notes section')];
const sheet=document.querySelector('.section-sheet'),caption=document.querySelector('#sheet-caption');
const names=[['الأريكة تعيق فتح الباب','The sofa blocks the door'],['قوس الفتح يحتاج إلى ٨٠ سم','The door needs 80 cm to swing open'],['جرّب إزاحة الأريكة','Try moving the sofa along the wall'],['أصبح مسار الدخول خاليًا','The entrance is clear']];
sheet.querySelector('svg').setAttribute('aria-label',phrase('مقطع معماري يبيّن الممر والجلوس والنافذة','Section drawing showing the walkway, seating and window'));
let active=-1,frame;
function read(){
  frame=0;
  const i=Math.max(0,notes.findLastIndex(n=>n.getBoundingClientRect().top<innerHeight*.55));
  if(i===active)return;
  active=i;sheet.dataset.step=i;caption.textContent=phrase(...names[i]);
}
const go=()=>{frame||=requestAnimationFrame(read)};
read();addEventListener('scroll',go,{passive:true});addEventListener('resize',go);