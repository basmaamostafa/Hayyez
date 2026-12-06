import {analyze, furniture, layouts, rect} from './plan-state.js';
import {drawOblique, planView} from './plan-view.js';

const minimum = 70;
const reports = Object.fromEntries(Object.entries(layouts).map(([key, layout]) => [key, analyze(layout)]));
const scale = Math.max(minimum, ...Object.values(reports).map(report => report.metrics.walkway));

function verdict({metrics}) {
  if (!metrics.access) return 'السرير يحجب الخزانة';
  return metrics.walkway < minimum ? 'الخزانة متاحة والممر ضيّق' : 'ممر واسع وخزانة متاحة';
}

function status(ok, yes, no) {
  return '<span aria-hidden="true">' + (ok ? '✓' : '✕') + '</span> ' + (ok ? yes : no);
}

function fillTable(table) {
  const rows = [
    ['عرض ممر الدخول<small>الحد الأدنى 70 سم</small>', ({metrics}) =>
      metrics.walkway + ' سم<i class="aisle-bar" aria-hidden="true" style="--fill:' + metrics.walkway / scale + '"><b></b></i>'],
    ['التعارضات', ({metrics}) => '<span aria-hidden="true">' + (metrics.conflicts ? '⚠' : '✓') + '</span> ' + metrics.conflicts],
    ['الوصول للخزانة', ({metrics}) => status(metrics.access, 'متاح', 'محجوب')],
    ['مساحة سحب الكرسي', ({conflicts}) => status(!conflicts.some(c => c.type === 'chair'), 'كافية', 'ضيّقة')]
  ];
  table.style.setProperty('--marker', (100 * minimum / scale) + '%');
  table.tBodies[0].innerHTML = rows.map(([label, value]) =>
    '<tr><th scope="row">' + label + '</th>' + Object.values(reports).map(report =>
      '<td>' + value(report) + '</td>').join('') + '</tr>').join('');
}

function center(id, pose) {
  const {x, y, w, h} = rect(id, pose);
  return {x: x + w / 2, y: y + h / 2};
}

// Saved thumbnail geometry stays stable even if a second switch interrupts a glide.
function paintTrails(layer, thumbnail, previous, current) {
  layer.replaceChildren();
  for (const id of Object.keys(furniture)) {
    const start = center(id, previous[id]);
    const end = center(id, current[id]);
    const distance = Math.round(Math.hypot(end.x - start.x, end.y - start.y));
    if (!distance && previous[id].r === current[id].r) continue;
    const ghost = thumbnail.querySelector('[data-piece="' + id + '"]').cloneNode(true);
    ghost.removeAttribute('data-piece');
    ghost.setAttribute('class', 'old-pose');
    layer.append(ghost);
    layer.insertAdjacentHTML('beforeend', `<line x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}"/>
      <text direction="ltr" text-anchor="middle" x="${(start.x + end.x) / 2}" y="${(start.y + end.y) / 2 - 5}">+${distance} cm</text>`);
  }
}

export function setupCompare() {
  const section = document.querySelector('#compare');
  const inputs = [...section.querySelectorAll('[name=layout]')];
  const stage = section.querySelector('#compare-plan');
  const draw = planView(stage);
  const table = section.querySelector('#metrics');
  const toggle = section.querySelector('#show-trails');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElementNS(stage.namespaceURI, 'g');
  layer.setAttribute('class', 'compare-trails');
  layer.setAttribute('aria-hidden', 'true');
  stage.append(layer);
  let selected;
  let fade;

  function showTrails(transient = false) {
    fade?.kill();
    layer.style.opacity = toggle.checked || (transient && !media.matches) ? '1' : '0';
    if (transient && !media.matches && !toggle.checked) {
      fade = gsap.timeline().to(layer, {opacity: 0, duration: .25}, .95);
    }
  }

  function select(input) {
    const key = input.value;
    const name = input.labels[0].querySelector('strong').textContent;
    if (selected) {
      paintTrails(layer, selected.labels[0].querySelector('svg'), layouts[selected.value], layouts[key]);
    }
    draw(layouts[key], {animate: Boolean(selected), conflicts: reports[key].conflicts});
    showTrails(Boolean(selected));
    toggle.disabled = !selected;
    section.querySelector('#layout-name').textContent = name;
    section.querySelector('#compare-verdict').textContent = verdict(reports[key]);
    stage.setAttribute('aria-label', 'مخطط ' + name);
    const column = inputs.indexOf(input) + 1;
    for (const row of table.rows) {
      [...row.cells].forEach((cell, index) => cell.classList.toggle('current-column', index === column));
    }
    table.querySelector('[aria-current]')?.removeAttribute('aria-current');
    table.rows[0].cells[column].setAttribute('aria-current', 'true');
    section.querySelectorAll('.compare-frame > *').forEach(panel => {
      panel.setAttribute('aria-hidden', String(panel.dataset.layout !== key));
    });
    section.querySelector('.compare-photo figcaption').textContent =
      key === 'C' ? 'تمثيل بالمخطط' : 'الصورة للأجواء، والمخطط هو المرجع';
    if (selected) {
      const card = input.labels[0];
      const row = card.parentElement;
      if (row.scrollWidth > row.clientWidth) {
        const offset = card.getBoundingClientRect().left - row.getBoundingClientRect().left;
        row.scrollBy({left: offset - (row.clientWidth - card.offsetWidth) / 2, behavior: 'instant'});
      }
    }
    selected = input;
  }

  fillTable(table);
  drawOblique(section.querySelector('[data-layout="C"]'), layouts.C);
  inputs.forEach((input, index) => {
    const label = input.labels[0];
    const report = reports[input.value];
    planView(label.querySelector('svg'))(layouts[input.value], {conflicts: report.conflicts});
    label.querySelector('small').textContent = verdict(report);
    input.addEventListener('change', () => select(input));
    input.addEventListener('keydown', event => {
      const offsets = {ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1};
      if (!(event.key in offsets)) return;
      event.preventDefault();
      const next = inputs[(index + offsets[event.key] + inputs.length) % inputs.length];
      next.focus();
      next.click();
    });
  });
  toggle.addEventListener('change', () => showTrails());
  media.addEventListener('change', () => {
    draw(layouts[selected.value], {conflicts: reports[selected.value].conflicts});
    showTrails();
  });
  select(inputs.find(input => input.checked));
}
