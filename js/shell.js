import { initNav } from './nav.js';
if (!document.body.matches('[data-no-shell], [data-page="editor"]')) {
  await Promise.all([...document.querySelectorAll('[data-part]')].map(async slot => {
    const response = await fetch(new URL('../parts/' + slot.dataset.part + '.html',import.meta.url));
    if (response.ok) slot.outerHTML = await response.text();
  }));
  initNav();
}