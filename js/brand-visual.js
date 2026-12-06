import './shell.js';
import {phrase} from './nav.js';

const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const english = phrase(false,true);

function tabs(id, render) {
  const list = one('#bv-'+id), panel = one('#bv-'+id+'-panel');
  const items = [...list.children];
  function select(index) {
    items.forEach((tab,i) => {
      tab.tabIndex = i === index ? 0 : -1;
      tab.setAttribute('aria-selected', String(i === index));
    });
    panel.setAttribute('aria-labelledby',items[index].id);
    render(index);
  }
  items.forEach((tab,i) => {
    tab.onclick = () => select(i);
    tab.onkeydown = event => {
      const forward = getComputedStyle(list).direction === 'rtl' ? -1 : 1;
      const key = {Home:0, End:items.length-1, ArrowRight:i+forward, ArrowLeft:i-forward}[event.key];
      if (key === undefined) return;
      event.preventDefault();
      const target = (key+items.length)%items.length;
      select(target);
      items[target].focus();
    };
  });
  select(0);
}

function switches(selector, update) {
  const buttons = all(selector+' button');
  buttons.forEach((button,index) => {
    button.onclick = () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      update(index,button);
    };
  });
  update(0,buttons[0]);
}

function slider(id,unit,update) {
  const input = one('#bv-'+id);
  input.oninput = () => {
    input.nextElementSibling.value = input.value+' '+unit;
    update(Number(input.value));
  };
  input.oninput();
}

let toastTimer;
async function copy(value) {
  let success = false;
  try {
    await navigator.clipboard.writeText(value);
    success = true;
  } catch {
    const previous = document.activeElement;
    const field = document.createElement('textarea');
    field.className = 'bv-sr';
    field.value = value;
    document.body.append(field);
    field.select();
    try { success = document.execCommand('copy'); }
    catch { success = false; }
    field.remove();
    previous?.focus({preventScroll:true});
  }
  const toast = one('.bv-toast');
  toast.textContent = success ? phrase('تم نسخ ','Copied ')+value : phrase('تعذّر النسخ.','Copy failed.');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {toast.textContent='';},2800);
}

function luminance(hex) {
  const [r,g,b] = hex.slice(1).match(/../g).map(pair => {
    const c = parseInt(pair,16)/255;
    return c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)**2.4;
  });
  return 0.2126*r + 0.7152*g + 0.0722*b;
}

function palette() {
  all('.bv-swatch').forEach(button => {button.onclick = () => copy(button.dataset.copy);});
  all('.bv-ratio button').forEach(segment => {
    const swatch = one('[data-copy="'+segment.dataset.match+'"]');
    function highlight() {
      swatch.classList.toggle('bv-highlight',segment.matches(':hover, :focus'));
    }
    ['focus','blur','pointerenter','pointerleave'].forEach(type => segment.addEventListener(type,highlight));
    segment.onclick = () => swatch.focus();
  });
  const checker = one('.bv-check');
  checker.onchange = () => {
    const [fore,back] = [...checker.querySelectorAll('input:checked')].map(el => el.value);
    const [dark,light] = [luminance(fore),luminance(back)].sort((a,b) => a-b);
    const ratio = (light+0.05)/(dark+0.05);
    Object.assign(one('.bv-checksample').style,{color:fore,backgroundColor:back});
    one('.bv-results strong').textContent = ratio.toFixed(2)+':1';
    const result = n => ratio >= n ? phrase('يجتاز','pass') : phrase('يخفق','fail');
    const lines = [[phrase('نص عادي','Normal text'),4.5,7],[phrase('نص كبير','Large text'),3,4.5]];
    one('.bv-results div').replaceChildren(...lines.map(([label,aa,aaa]) => {
      const row = document.createElement('p');
      row.textContent = label+' · AA '+result(aa)+' / AAA '+result(aaa);
      return row;
    }));
  };
  checker.onchange();
}

function typography() {
  const field = one('#bv-spec'), direction = one('#bv-direction'), weight = one('#bv-weight');
  const samples = {rtl:field.value,ltr:'Every space has potential.'};
  const weights = {rtl:700,ltr:600};
  direction.value = english ? 'ltr' : 'rtl';
  direction.onchange = () => {
    const dir = direction.value;
    field.dir = dir;
    field.lang = dir === 'rtl' ? 'ar' : 'en';
    field.value = samples[dir];
    const choices = dir === 'rtl' ? [400,500,700,800] : [500,600,700];
    weight.replaceChildren(...choices.map(n => new Option(n,n)));
    weight.value = weights[dir];
    weight.onchange();
  };
  weight.onchange = () => {
    weights[field.dir] = weight.value;
    field.style.fontWeight = weight.value;
  };
  field.oninput = () => {samples[field.dir] = field.value;};
  direction.onchange();
  slider('size','px',n => {field.style.fontSize = n+'px';});
}

function patterns() {
  const art = one('#bv-art'), tile = one('#bv-tile'), solo = one('#bv-solo');
  const symbol = variant => '../assets/brand/symbol_'+variant+'.svg';
  let active = 0;
  function draw() {
    const size = Math.max(48,Number(one('#bv-scale').value));
    const dark = [0,3,6].includes(active);
    art.style.backgroundColor = dark ? 'var(--navy)' : active === 2 ? 'var(--ice)' : 'white';
    art.style.color = dark ? 'var(--slate)' : 'var(--steel)';
    const height = size*110/160;
    const pitch = active === 2 ? size : size*1.45;
    const row = active === 2 ? height : height*1.6;
    tile.setAttribute('width',pitch);
    tile.setAttribute('height',active === 0 ? row*2 : row);
    tile.replaceChildren();
    solo.removeAttribute('href');
    function append(tag,attrs) {
      const el = document.createElementNS('http://www.w3.org/2000/svg',tag);
      Object.entries(attrs).forEach(([name,value]) => el.setAttribute(name,value));
      tile.append(el);
      return el;
    }
    const image = (x,y,variant) => append('image',{x,y,width:size,height,href:symbol(variant)});
    if (active === 0) {
      image(0,0,'dark');
      image(pitch/2,row,'dark');
      image(-pitch/2,row,'dark');
    } else if (active === 3 || active === 7) {
      if (active === 7) {
        tile.setAttribute('width',size/6);
        tile.setAttribute('height',size/6);
        append('circle',{cx:1,cy:1,r:1,fill:'var(--steel)',opacity:0.6});
      }
      const width = active === 3 ? size*12 : size*3;
      solo.setAttribute('href',symbol(dark ? 'dark' : 'mono_navy'));
      solo.setAttribute('width',width);
      solo.setAttribute('height',width*110/160);
      solo.setAttribute('x','50%');
      solo.setAttribute('y','50%');
      solo.style.transform = 'translate(-50%,-50%)';
      solo.style.opacity = dark ? 1 : 0.14;
    } else if (active === 4) {
      append('path',{d:'M4 6h'+size/2+'l'+size/5+' '+size/5+'v'+size/3,
        stroke:'var(--slate)',fill:'none','stroke-width':1.5});
    } else {
      const img = image(0,0,active === 2 ? 'light' : 'mono_navy');
      if (active === 1 || active === 6) img.setAttribute('filter','url(#bv-outline)');
      if (active === 5) img.setAttribute('opacity',0.16);
    }
  }
  tabs('patterns',index => {active=index; draw();});
  slider('scale','px',draw);
}

function icons() {
  const grid = one('.bv-icon-grid'), size = one('#bv-icon-size'), state = one('#bv-state');
  size.value = '24';
  size.onchange = () => grid.style.setProperty('--bv-icon-size',size.value+'px');
  state.onchange = () => {
    grid.dataset.state = state.value;
    grid.querySelectorAll('button').forEach(button => {button.disabled = state.value === 'disabled';});
  };
  grid.onclick = event => {
    const button = event.target.closest('button');
    if (button) copy(button.textContent.trim());
  };
  size.onchange();
}

function photography() {
  switches('#bv-photo-switch',index => {
    all('.bv-photolist').forEach((list,i) => {list.hidden = i !== index;});
  });
}

function voice() {
  switches('#bv-tones',(_,button) => {
    one('#bv-tone-example').textContent = phrase(button.dataset.arExample,button.dataset.enExample);
  });
  switches('#bv-word-switch',index => {
    all('.bv-word').forEach((p,i) => {p.hidden = i !== index;});
  });
  all('[data-copy-pair]').forEach(button => {
    button.onclick = () => copy([...button.parentElement.querySelectorAll('[lang='+document.documentElement.lang+']')].map(s => s.textContent).join('\n'));
  });
}

function applications() {
  const cards = all('.bv-gallery button'), dialog = one('.bv-dialog');
  const viewer = dialog.querySelector('img');
  let available = [], current, opener;
  tabs('gallery',index => {
    available = cards.filter(card => !index || Number(card.dataset.category) === index);
    cards.forEach(card => {card.hidden = !available.includes(card);});
  });
  function show(index) {
    current = (index+available.length)%available.length;
    const card = available[current], img = card.querySelector('img');
    for (const key of ['src','alt','width','height']) viewer.setAttribute(key,img.getAttribute(key));
    one('#bv-view-caption').textContent = [...card.querySelector('.bv-caption').children].map(el => el.textContent).join(' · ');
  }
  cards.forEach(card => {
    card.onclick = () => {opener=card; show(available.indexOf(card)); dialog.showModal();};
  });
  dialog.querySelector('[data-view="prev"]').onclick = () => show(current-1);
  dialog.querySelector('[data-view="next"]').onclick = () => show(current+1);
  dialog.querySelector('[data-view="close"]').onclick = () => dialog.close();
  dialog.onclose = () => opener?.focus({preventScroll:true});
}

if (one('.bv-body')) {
  if (english) all('.bv-body [data-alt-en]').forEach(img => {img.alt = img.dataset.altEn;});
  palette();
  typography();
  patterns();
  icons();
  photography();
  voice();
  applications();
}
