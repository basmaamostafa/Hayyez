import { copyFile, mkdir, writeFile } from 'node:fs/promises';

await mkdir('vendor', {recursive:true});
await mkdir('assets/fonts', {recursive:true});
for (const name of ['gsap', 'ScrollTrigger']) {
  await copyFile('node_modules/gsap/dist/' + name + '.min.js', 'vendor/' + name + '.min.js');
}
let styles = '';
for (const [family, subset, weights] of [['Tajawal','arabic',[400,500,700,800]], ['Manrope','latin',[500,600,700]]]) {
  for (const weight of weights) {
    const file = family.toLowerCase() + '-' + subset + '-' + weight + '-normal.woff2';
    await copyFile('node_modules/@fontsource/' + family.toLowerCase() + '/files/' + file, 'assets/fonts/' + file);
    styles += `@font-face{font-family:${family};font-weight:${weight};font-display:swap;src:url('../assets/fonts/${file}') format('woff2')}\n`;
  }
  await copyFile('node_modules/@fontsource/' + family.toLowerCase() + '/LICENSE','assets/fonts/' + family + '-LICENSE');
}
await writeFile('css/fonts.css', styles);
