/* Ultra Captcha Helper — runs inside the CAPTCHA's own frames (hCaptcha, Google reCAPTCHA).
 * It reads the challenge (the instruction, where each picture is, which are marked) and clicks for the user:
 * a picture, Verify/Next, a new challenge, the audio challenge. It never decides what to click. */
(function () {
  'use strict';
  if (window.__uchFrame) return;
  window.__uchFrame = true;
  if (window === window.top) return;   // only inside a CAPTCHA frame

  const isRecaptcha = /recaptcha/.test(location.href);
  const kind = isRecaptcha ? 'recaptcha' : 'hcaptcha';

  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return false;
    if (r.bottom <= 0 || r.right <= 0 || r.top >= window.innerHeight || r.left >= window.innerWidth) return false;   // outside the frame's view
    const st = getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none' && parseFloat(st.opacity || '1') > 0.05;
  };
  const text = (el) => (el && (el.innerText || el.textContent || '') || '').replace(/\s+/g, ' ').trim();
  const first = (sels) => { for (const s of sels) { const el = [...document.querySelectorAll(s)].find(visible); if (el) return el; } return null; };

  // ---- reading the challenge ----
  function promptText() {
    if (isRecaptcha) {
      const w = first(['.rc-imageselect-desc-wrapper', '.rc-imageselect-desc', '.rc-imageselect-desc-no-canonical', '.rc-imageselect-instructions']);
      return text(w);
    }
    const p = first(['.prompt-text', '[class*="prompt-text"]', '.challenge-prompt', 'h2']);
    return text(p);
  }

  function tileElements() {
    let tiles;
    if (isRecaptcha) {
      tiles = [...document.querySelectorAll('td.rc-imageselect-tile')];
    } else {
      tiles = [...document.querySelectorAll('.task-image, .task, [class*="task-image"]')];
      if (!tiles.length) tiles = [...document.querySelectorAll('[role="button"][aria-label], [tabindex][aria-label]')]
        .filter(el => /(image|picture|slika)\s*\d+/i.test(el.getAttribute('aria-label') || ''));
      // keep the outermost element of each tile
      tiles = tiles.filter(t => !tiles.some(o => o !== t && o.contains(t)));
    }
    return tiles.filter(visible);
  }

  function isMarked(el) {
    if (isRecaptcha) return el.classList.contains('rc-imageselect-tileselected');
    const attr = el.getAttribute('aria-pressed') || el.getAttribute('aria-checked') || el.getAttribute('aria-selected');
    if (attr != null) return attr === 'true';
    if (/selected|active/i.test(el.className || '')) return true;
    const check = el.querySelector('.check, [class*="check"]');
    return !!(check && visible(check));
  }

  /** What picture a tile shows (its image address), so a new round with the same instruction is noticed. */
  function tileSig(el) {
    const img = el.querySelector('img');
    if (img && img.src) return img.src.slice(-40);
    for (const e of [el, ...el.querySelectorAll('*')]) {
      const bg = getComputedStyle(e).backgroundImage;
      if (bg && bg !== 'none') return bg.slice(-40);
    }
    return '';
  }

  function verifyButton() {
    return isRecaptcha ? first(['#recaptcha-verify-button'])
                       : first(['.button-submit', '[class*="button-submit"]', 'button[type="submit"]']);
  }

  function challenge() {
    const tiles = tileElements();
    const prompt = promptText();
    if (!prompt && !tiles.length) return null;
    const vb = verifyButton();
    return {
      kind, prompt,
      grid: tiles.length >= 4,
      dpr: window.devicePixelRatio || 1,
      frame: { w: window.innerWidth, h: window.innerHeight },
      area: areaRect(),
      tiles: tiles.map((el, i) => {
        const r = el.getBoundingClientRect();
        return { index: i, x: r.left, y: r.top, w: r.width, h: r.height, marked: isMarked(el) };
      }),
      sig: tiles.map(tileSig).join('|'),
      button: vb ? text(vb) : '',
      error: errorText()
    };
  }

  /** A message the challenge shows after a wrong or incomplete answer ("Please select all matching images"). */
  function errorText() {
    const sels = isRecaptcha
      ? ['.rc-imageselect-incorrect-response', '.rc-imageselect-error-select-more', '.rc-imageselect-error-dynamic-more', '.rc-imageselect-error-select-something']
      : ['.error-text', '[class*="error"]'];
    return [...document.querySelectorAll(sels.join(','))].filter(visible).map(text).filter(Boolean).join(' ');
  }

  /** The part of the frame that holds the challenge (for a picture of the whole task). */
  function areaRect() {
    const el = isRecaptcha ? first(['.rc-imageselect-challenge', '#rc-imageselect', '.rc-imageselect'])
                           : first(['.challenge-container', '.challenge', '.task-grid', 'canvas']);
    const r = (el || document.body).getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }

  // ---- clicking for the user ----
  function press(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const opts = { bubbles: true, cancelable: true, view: window, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 };
    try { el.dispatchEvent(new PointerEvent('pointerdown', opts)); } catch (e) { }
    el.dispatchEvent(new MouseEvent('mousedown', opts));
    try { el.dispatchEvent(new PointerEvent('pointerup', opts)); } catch (e) { }
    el.dispatchEvent(new MouseEvent('mouseup', opts));
    el.click();
    return true;
  }

  const wait = (ms) => new Promise(r => setTimeout(r, ms));

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    (async () => {
      switch (msg.type) {
        case 'uch-get': {
          const c = challenge();
          reply(c && (c.tiles.length || c.prompt) && document.visibilityState !== 'hidden' ? c : null);
          return;
        }
        case 'uch-toggle': {
          const el = tileElements()[msg.index];
          if (!el) return reply({ ok: false });
          const before = isMarked(el);
          press(el);
          await wait(350);
          const now = isMarked(tileElements()[msg.index] || el);
          reply({ ok: now !== before, marked: now });
          return;
        }
        case 'uch-submit': {
          const ok = press(verifyButton());
          reply({ ok });
          return;
        }
        case 'uch-refresh': {
          const el = isRecaptcha ? first(['#recaptcha-reload-button']) : first(['.refresh', '[class*="refresh"]', '[aria-label*="refresh" i]', '[title*="refresh" i]']);
          reply({ ok: press(el) });
          return;
        }
        case 'uch-audio': {
          const el = isRecaptcha ? first(['#recaptcha-audio-button']) : null;
          reply({ ok: press(el) });
          return;
        }
        default: return;   // not for this frame
      }
    })();
    return ['uch-get', 'uch-toggle', 'uch-submit', 'uch-refresh', 'uch-audio'].includes(msg.type);
  });

  // ---- tell the extension this frame exists, and when a challenge opens or a new round starts ----
  chrome.runtime.sendMessage({ type: 'uch-hello', kind }).catch(() => { });
  let lastKey = '';
  const report = () => {
    const c = challenge();
    const key = c && c.tiles.length ? c.prompt + '|' + c.tiles.length + '|' + c.sig : '';
    if (key === lastKey) return;
    lastKey = key;
    if (key) chrome.runtime.sendMessage({ type: 'uch-challenge', kind, prompt: c.prompt }).catch(() => { });
  };
  new MutationObserver(() => { clearTimeout(report.t); report.t = setTimeout(report, 600); })
    .observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] });
  setTimeout(report, 800);
})();
