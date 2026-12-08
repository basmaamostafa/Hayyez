import { phrase } from '../nav.js';

﻿export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function element(tag, id) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement(tag);
    el.id = id;
    document.body.append(el);
  }
  return el;
}

let timer;
export function toast(message, {tone='info', duration=4200}={}) {
  const notice = element('div', 'toast');
  notice.setAttribute('role', 'status');
  notice.setAttribute('aria-live', 'polite');
  notice.dataset.tone = tone;
  notice.classList.remove('is-shown');
  notice.textContent = message;
  void notice.offsetWidth;
  notice.classList.add('is-shown');
  clearTimeout(timer);
  timer = setTimeout(() => { notice.classList.remove('is-shown'); setTimeout(() => { if (!notice.classList.contains('is-shown')) notice.textContent = ''; }, 300); }, duration);
}
/* features that are not part of this MVP yet: one calm, consistent message instead of a dialog */
export const soon = what => toast(what ? what + ' — نعمل على إتاحتها قريبًا.' : 'نعمل على إتاحة هذه الميزة قريبًا.', {tone:'soon'});

export function closeDialog() {
  document.getElementById('action-dialog')?.close();
}

export function openDialog({ title, html = '', submitLabel, onSubmit, wide = false }) {
  const dialog = element('dialog', 'action-dialog');
  const trigger = document.activeElement;
  if (dialog.open) dialog.close();
  dialog.className = 'journey-dialog' + (wide ? ' journey-dialog-wide' : '');
  dialog.setAttribute('aria-labelledby', 'action-title');
  dialog.innerHTML = `<form><header><h2 id="action-title">${escapeHTML(title)}</h2>
    <button type="button" data-dismiss class="dialog-close" aria-label="${phrase('إغلاق', 'Close')}"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
    <div class="dialog-content">${html}</div><p class="dialog-error" role="alert"></p>
    ${submitLabel ? `<footer><button class="btn main" type="submit">${escapeHTML(submitLabel)}</button><button class="btn" type="button" data-dismiss>${phrase('إلغاء', 'Cancel')}</button></footer>` : ''}</form>`;
  dialog.querySelectorAll('[data-dismiss]').forEach(btn => btn.onclick = closeDialog);
  dialog.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!onSubmit) return;
    const button = form.querySelector('[type=submit]');
    if (button) button.disabled = true;
    try {
      const result = await onSubmit(new FormData(form), dialog);
      if (result !== false && dialog.contains(form)) closeDialog();
    } catch {
      form.querySelector('.dialog-error').textContent = phrase('تعذّر حفظ التغيير. تحقّق من مساحة التخزين ثم أعد المحاولة.', 'Could not save the change. Check your available storage and try again.');
    } finally { if (button) button.disabled = false; }
  };
  dialog.addEventListener('close', () => {
    if (!dialog.open && trigger?.isConnected) trigger.focus({ preventScroll:true });
  }, {once:true});
  dialog.showModal();
  const focus = dialog.querySelector('input, textarea, [autofocus]') || dialog.querySelector('[data-dismiss]');
  focus?.focus();
  if (focus?.type === 'text') focus.select();
  return dialog;
}

export function nameDialog(title, value, onName) {
  return openDialog({ title, submitLabel:phrase('حفظ', 'Save'), html:`<label class="field">${phrase('الاسم', 'Name')}<input type="text" name="name" aria-required="true" maxlength="80" value="${escapeHTML(value)}"></label>`,
    onSubmit(data, dialog) {
      const name = String(data.get('name')).trim();
      if (!name) {
        dialog.querySelector('.dialog-error').textContent = phrase('أدخل اسمًا للمتابعة.', 'Enter a name to continue.');
        dialog.querySelector('input').focus();
        return false;
      }
      return onName(name);
    }
  });
}

export function confirmDialog(title, message, onConfirm) {
  return openDialog({ title, html:'<p>' + escapeHTML(message) + '</p>', submitLabel:phrase('تأكيد الحذف', 'Confirm deletion'), onSubmit:onConfirm });
}
