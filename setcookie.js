/* Ultra Captcha Helper — on hCaptcha's accessibility page, only in the tab the extension itself opened to renew the cookie:
 * presses "Set Cookie" and reports whether hCaptcha confirmed it. Pages you open yourself are left alone. */
(async function () {
  'use strict';
  if (window !== window.top) return;
  let mine = false;
  try { mine = (await chrome.runtime.sendMessage({ type: 'uch-is-renew-tab' })) === true; } catch (e) { return; }
  if (!mine) return;

  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const findButton = () => [...document.querySelectorAll('button, [role="button"]')].find(b =>
    /accessibility cookie/i.test(b.getAttribute('aria-label') || '') || /^\s*set cookie\s*$/i.test(b.textContent || ''));
  const confirmed = () => /cookie set/i.test(document.body.innerText || '');

  let button = null;
  for (let i = 0; i < 40 && !button; i++) { button = findButton(); if (!button) await wait(250); }
  if (!button) { chrome.runtime.sendMessage({ type: 'uch-renew-result', ok: false, reason: 'f_no_button' }); return; }

  button.click();
  for (let i = 0; i < 40; i++) {
    if (confirmed()) { chrome.runtime.sendMessage({ type: 'uch-renew-result', ok: true }); return; }
    await wait(250);
  }
  chrome.runtime.sendMessage({ type: 'uch-renew-result', ok: false, reason: 'f_timeout' });
})();
