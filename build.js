// Bundles css/*.css (resolving @import) into css/bundle.css so the page makes one render-blocking request.
import { readFile, writeFile } from 'node:fs/promises';
const order = ['fonts','base','sections','studio','hero3d','understand','lab','loader','nav','story','scan','system','pages','cases','editor','editor-context','auth','about','contact','brand','brand-visual','env'];
const seen = new Set();
const inline = async (name) => {
  if (seen.has(name)) return '';
  seen.add(name);
  let css = (await readFile(`css/${name}.css`, 'utf8').catch(()=>'')).replace(/^﻿/, '');
  const re = /@import\s+url\(['"]?\.\/([\w-]+)\.css['"]?\);?/g;
  let out = '', last = 0, m;
  while ((m = re.exec(css))) { out += css.slice(last, m.index) + await inline(m[1]); last = re.lastIndex; }
  return out + css.slice(last) + '\n';
};
let bundle = '';
for (const n of order) bundle += await inline(n);
await writeFile('css/bundle.css', bundle);
console.log('css/bundle.css', bundle.length, 'bytes');

