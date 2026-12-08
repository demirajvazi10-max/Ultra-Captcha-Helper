/* Ultra Captcha Helper — runs in every page (top frame only).
 * Notices CAPTCHAs, speaks through the screen reader (a live region), and opens the helper:
 * a list of the challenge's pictures with what each shows, used with the keyboard. */
(function () {
  'use strict';
  if (window !== window.top || window.__uchTop) return;
  window.__uchTop = true;
  const U = globalThis.UCH;
  let S = null;
  U.loadSettings().then(s => { S = s; });
  chrome.storage.onChanged.addListener(() => U.loadSettings().then(s => { S = s; }));

  const send = (msg) => chrome.runtime.sendMessage(msg).catch(() => null);
  const wait = (ms) => new Promise(r => setTimeout(r, ms));

  // ---------- speaking (the screen reader reads the live region; also braille) ----------
  // The live region exists from the start: screen readers often miss a region that is created and filled at once.
  let live = null;
  function liveRegion() {
    if (live && document.contains(live)) return live;
    live = document.createElement('div');
    live.setAttribute('aria-live', 'assertive');
    live.setAttribute('aria-atomic', 'true');
    live.style.cssText = 'position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;white-space:nowrap!important;';
    (document.body || document.documentElement).appendChild(live);
    return live;
  }
  // What was said last (short answers like "marked" are not kept), for Alt+Shift+L.
  let lastSaid = '';
  const SHORT = () => [U.t('marked'), U.t('not_marked'), U.t('sent'), U.t('refreshing'), U.t('text_reading'), U.t('nothing_to_repeat')];
  function say(text) {
    if (!text) return;
    if (!SHORT().includes(text) && !/…$/.test(text)) lastSaid = text;
    const region = liveRegion();
    region.textContent = '';
    setTimeout(() => { region.textContent = text; }, 150);
  }
  liveRegion();

  // ---------- noticing CAPTCHAs ----------
  const seen = { hcaptcha: false, recaptcha: false };
  function scan() {
    for (const f of document.querySelectorAll('iframe')) {
      const src = f.src || '';
      const kind = /hcaptcha\.com/.test(src) ? 'hcaptcha' : /\/recaptcha\/(api2|enterprise)\/anchor/.test(src) ? 'recaptcha' : null;
      if (!kind || seen[kind]) continue;
      seen[kind] = true;
      if (S && S.announce) say(U.t(kind === 'hcaptcha' ? 'seen_hcaptcha' : 'seen_recaptcha'));
      if (kind === 'hcaptcha') send({ type: 'uch-hcaptcha-seen' });
    }
  }
  new MutationObserver(() => { clearTimeout(scan.t); scan.t = setTimeout(scan, 500); })
    .observe(document.documentElement, { subtree: true, childList: true });
  setTimeout(scan, 700);

  // ---------- the challenge's frame inside this page ----------
  function challengeIframe(c) {
    const pattern = c.kind === 'hcaptcha' ? /hcaptcha\.com/ : /\/recaptcha\//;
    const list = [...document.querySelectorAll('iframe')].filter(f => pattern.test(f.src || '')).filter(f => {
      const r = f.getBoundingClientRect();
      return r.width > 50 && r.height > 50 && getComputedStyle(f).visibility !== 'hidden';
    });
    const exact = list.find(f => Math.abs(f.clientWidth - c.frame.w) < 3 && Math.abs(f.clientHeight - c.frame.h) < 3);
    return exact || list.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] || null;
  }

  function toPage(iframe, r) {
    const f = iframe.getBoundingClientRect();
    return { x: f.left + iframe.clientLeft + r.x, y: f.top + iframe.clientTop + r.y, w: r.w, h: r.h };
  }

  /** Pictures of parts of the page. The helper panel is hidden for that moment, so it is never in the picture. */
  async function capture(rects) {
    const host = panel && panel.host;
    if (host) { host.style.opacity = '0'; await wait(120); }   // opacity, not visibility: the focus stays in the list
    let res;
    try { res = await send({ type: 'uch-capture', rects, dpr: window.devicePixelRatio || 1 }); }
    finally { if (host) host.style.opacity = ''; }
    if (!res || res.error) throw new Error((res && res.error) || 'capture');
    return res.images;
  }

  // ---------- the helper panel ----------
  let panel = null;   // { host, root, list, items[], challenge, descriptions[], returnFocus }

  function buildPanel() {
    const host = document.createElement('div');
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;right:16px;bottom:16px;';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
        .box { font: 15px/1.4 system-ui, "Segoe UI", sans-serif; background: #fff; color: #111; border: 2px solid #111;
               border-radius: 8px; padding: 12px 14px; width: 380px; max-height: 70vh; overflow: auto; box-shadow: 0 4px 18px rgba(0,0,0,.35); }
        @media (prefers-color-scheme: dark) { .box { background: #1e1e1e; color: #fff; border-color: #fff; } }
        h2 { font-size: 16px; margin: 0 0 6px; } p { margin: 4px 0 8px; font-size: 13px; }
        ul { list-style: none; margin: 0; padding: 0; outline: none; }
        li { padding: 6px 8px; border: 1px solid transparent; border-radius: 4px; margin: 2px 0; }
        li[aria-selected="true"] { font-weight: 700; background: rgba(0,107,46,.15); }
        li.current { border-color: currentColor; }
        ul:focus-visible li.current { outline: 3px solid #0a7d3b; }
      </style>
      <div class="box" role="dialog" aria-modal="false" aria-labelledby="t">
        <h2 id="t"></h2>
        <p id="help"></p>
        <ul id="list" role="listbox" tabindex="0" aria-multiselectable="true"></ul>
      </div>`;
    document.documentElement.appendChild(host);
    const list = root.getElementById('list');
    list.addEventListener('keydown', onKey);
    return { host, root, list, items: [], current: 0 };
  }

  function closePanel(quiet) {
    if (!panel) return;
    const back = panel.returnFocus;
    panel.host.remove();
    panel = null;
    if (back && back.focus) try { back.focus(); } catch (e) { }
    if (!quiet) say(U.t('closed'));
  }

  function itemText(i) {
    const d = panel.descriptions[i] || '…';
    return U.t('tile', i + 1, d) + ', ' + U.t(panel.challenge.tiles[i].marked ? 'marked' : 'not_marked');
  }

  function render() {
    const { root, list, challenge } = panel;
    root.getElementById('t').textContent = U.t('panel_title') + ': ' + (challenge.prompt || '');
    root.getElementById('help').textContent = U.t('panel_help');
    list.setAttribute('aria-label', U.t('panel_list'));
    list.innerHTML = '';
    panel.items = challenge.tiles.map((t, i) => {
      const li = document.createElement('li');
      li.id = 'uch-tile-' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', t.marked ? 'true' : 'false');
      li.textContent = itemText(i);
      li.addEventListener('click', () => { setCurrent(i); toggle(); });
      list.appendChild(li);
      return li;
    });
    setCurrent(Math.min(panel.current, panel.items.length - 1));
  }

  function setCurrent(i) {
    if (!panel || !panel.items.length) return;
    panel.current = Math.max(0, Math.min(i, panel.items.length - 1));
    panel.items.forEach((li, k) => li.classList.toggle('current', k === panel.current));
    panel.list.setAttribute('aria-activedescendant', panel.items[panel.current].id);
    panel.items[panel.current].scrollIntoView({ block: 'nearest' });
  }

  function updateItem(i) {
    const li = panel.items[i];
    li.setAttribute('aria-selected', panel.challenge.tiles[i].marked ? 'true' : 'false');
    li.textContent = itemText(i);
  }

  async function onKey(e) {
    if (!panel) return;
    const k = e.key;
    const cols = Math.max(1, gridColumns(panel.challenge.tiles));
    let handled = true;
    if (k === 'ArrowDown') setCurrent(panel.current + 1);
    else if (k === 'ArrowUp') setCurrent(panel.current - 1);
    else if (k === 'ArrowRight') setCurrent(panel.current + 1);
    else if (k === 'ArrowLeft') setCurrent(panel.current - 1);
    else if (k === 'PageDown') setCurrent(panel.current + cols);
    else if (k === 'PageUp') setCurrent(panel.current - cols);
    else if (k === 'Home') setCurrent(0);
    else if (k === 'End') setCurrent(panel.items.length - 1);
    else if (/^[1-9]$/.test(k)) setCurrent(+k - 1);
    else if (k === ' ' || k === 'Spacebar') toggle();
    else if (k === 'Enter') submit();
    else if (k === 'Escape') closePanel(false);
    else if (/^[dD]$/.test(k)) open(true, true);
    else if (/^[rR]$/.test(k)) refresh();
    else if (/^[aA]$/.test(k)) audio();
    else if (/^[lL]$/.test(k)) repeat();
    else handled = false;
    if (handled) { e.preventDefault(); e.stopPropagation(); }
  }

  function gridColumns(tiles) {
    if (!tiles.length) return 1;
    const top = tiles[0].y;
    return tiles.filter(t => Math.abs(t.y - top) < 4).length;
  }

  async function toggle() {
    const i = panel.current;
    const res = await send({ type: 'uch-action', action: 'toggle', index: i });
    if (!panel) return;
    if (!res || !res.ok) { say(U.t('click_failed')); return; }
    panel.challenge.tiles[i].marked = res.marked;
    updateItem(i);
    say(U.t(res.marked ? 'marked' : 'not_marked'));
    // Google sometimes replaces a marked picture with a new one: describe the new one
    if (panel.challenge.kind === 'recaptcha' && res.marked) setTimeout(() => checkReplaced(i), 4500);
  }

  async function checkReplaced(i) {
    if (!panel) return;
    const got = await send({ type: 'uch-get' });
    if (!panel || !got || !got.challenge || !got.challenge.tiles[i] || got.challenge.tiles[i].marked) return;
    const iframe = challengeIframe(got.challenge);
    if (!iframe) return;
    try {
      const [img] = await capture([toPage(iframe, got.challenge.tiles[i])]);
      const res = await send({ type: 'uch-describe', instruction: got.challenge.prompt, images: [img] });
      if (!panel || !res || res.error) return;
      panel.challenge = got.challenge;
      panel.descriptions[i] = res.descriptions[0];
      updateItem(i);
      say(U.t('replaced', i + 1, res.descriptions[0]));
    } catch (e) { }
  }

  async function submit() {
    const before = panel.challenge.prompt + '|' + panel.challenge.tiles.length;
    await send({ type: 'uch-action', action: 'submit' });
    say(U.t('sent'));
    await wait(1800);
    if (!panel) return;
    const got = await send({ type: 'uch-get' });
    if (!got || !got.challenge || !got.challenge.tiles.length) { closePanel(true); say(U.t('passed')); return; }
    const c = got.challenge;
    if (c.error) say(U.t('challenge_says', c.error));
    const now = c.prompt + '|' + c.tiles.length;
    await wait(c.error ? 2500 : 0);
    if (now !== before || !c.error) say(U.t('new_round', c.prompt));
    open(true);
  }

  async function refresh() {
    say(U.t('refreshing'));
    await send({ type: 'uch-action', action: 'refresh' });
    await wait(2000);
    open(true);
  }

  async function audio() {
    const res = await send({ type: 'uch-action', action: 'audio' });
    if (res && res.ok) { say(U.t('audio_switch')); closePanel(true); }
    else say(U.t('no_audio'));
  }

  // ---------- describing, and describing ahead of time ----------
  const challengeKey = (c) => c.prompt + '|' + c.tiles.length + '|' + (c.sig || '') + '|' +
    c.tiles.map(t => Math.round(t.x) + ',' + Math.round(t.y)).join(';');
  let early = null;   // { key, time, result: Promise<{descriptions}|{error}> }

  function describe(c, iframe) {
    return capture(c.tiles.map(t => toPage(iframe, t)))
      .then(images => send({ type: 'uch-describe', instruction: c.prompt, images }))
      .then(res => res || { error: 'error' }, e => ({ error: e.message }));
  }

  /** When a picture challenge opens, its pictures are described right away, so they are ready when asked for. */
  async function describeEarly() {
    if (!S || !S.prefetch || panel) return;
    await wait(1300);                       // the pictures fade in
    const got = await send({ type: 'uch-get' });
    if (!got || !got.challenge || !got.challenge.grid) return;
    const c = got.challenge, iframe = challengeIframe(c);
    if (!iframe) return;
    const r = iframe.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) return;   // not fully on the screen: wait until asked
    const key = challengeKey(c);
    if (early && early.key === key) return;
    early = { key, time: Date.now(), result: describe(c, iframe) };
  }

  /** Opens the helper (or describes again): reads the challenge, takes its pictures, asks the AI. */
  async function open(again, fresh) {
    const got = await send({ type: 'uch-get' });
    if (!got || !got.challenge || (!got.challenge.tiles.length && !got.challenge.prompt)) {
      if (panel) closePanel(true);
      if (await readLetters()) return;
      say(U.t(seen.hcaptcha || seen.recaptcha ? 'no_challenge' : 'nothing_found'));
      return;
    }
    const c = got.challenge;
    const iframe = challengeIframe(c);
    if (!iframe) { say(U.t('no_challenge')); return; }
    const fr = iframe.getBoundingClientRect();
    if (fr.top < 0 || fr.bottom > innerHeight || fr.left < 0 || fr.right > innerWidth) {
      iframe.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      await wait(400);
    }

    if (!c.grid) {
      try {
        const [img] = await capture([toPage(iframe, c.area)]);
        const res = await send({ type: 'uch-describe', whole: true, instruction: c.prompt, images: [img] });
        say(res && !res.error ? U.t('not_grid', res.text) : (res && res.error));
      } catch (e) { say(e.message); }
      return;
    }

    if (!panel) { panel = buildPanel(); panel.returnFocus = document.activeElement; }
    panel.challenge = c;
    panel.descriptions = c.tiles.map(() => '');
    if (!again) panel.current = 0;
    render();
    panel.list.focus();
    say((c.prompt ? c.prompt + '. ' : '') + U.t('describing', c.tiles.length));

    try {
      const key = challengeKey(c);
      const ready = !fresh && early && early.key === key && Date.now() - early.time < 120000;
      const res = await (ready ? early.result : describe(c, iframe));
      if (!ready) early = null;
      if (!panel) return;
      if (!res || res.error) { if (ready) early = null; say((res && res.error) || 'error'); return; }
      panel.descriptions = res.descriptions;
      c.tiles.forEach((_, i) => updateItem(i));
      say((again && c.prompt ? c.prompt + '. ' : '') + U.t('described', c.tiles.length) + ' ' + itemText(panel.current));
    } catch (e) { say(e.message); }
  }

  // ---------- letter CAPTCHAs (a picture with letters and a field to type them) ----------
  const WORDS = /captcha|captch|security.?code|verification.?code|verify.?code|anti.?bot|human|kod.?sa.?slike|sigurnosni.?kod|kontrolni.?kod|prepi[sš]i/i;

  function describes(el) {
    if (!el) return '';
    const parts = [el.id, el.name, el.className && String(el.className), el.getAttribute('alt'), el.getAttribute('title'),
      el.getAttribute('placeholder'), el.getAttribute('aria-label'), el.getAttribute('src')];
    if (el.labels) for (const l of el.labels) parts.push(l.textContent);
    return parts.filter(Boolean).join(' ');
  }

  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };

  function nearest(anchor, pool, max) {
    const ar = anchor.getBoundingClientRect();
    const cx = ar.left + ar.width / 2, cy = ar.top + ar.height / 2;
    const dist = (el) => { const r = el.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy); };
    const best = pool.filter(el => el !== anchor).sort((x, y) => dist(x) - dist(y))[0];
    return best && dist(best) <= max ? best : null;
  }

  const textFields = () => [...document.querySelectorAll('input:not([type]), input[type=text], input[type=search], input[type=tel], input[type=number], textarea')].filter(shown);

  /** The field where the code is typed: a CAPTCHA-like field near the picture, or simply the nearest field. */
  function codeField(pic) {
    const fields = textFields();
    const named = fields.filter(f => WORDS.test(describes(f)));
    return nearest(pic, named, 500) || nearest(pic, fields, 300);
  }

  /** The picture with the letters: the one next to the field you are in, a picture named like a CAPTCHA, or the picture next to a CAPTCHA field. */
  function letterPicture() {
    const pics = [...document.querySelectorAll('img, canvas, [style*="background-image"]')].filter(el => {
      if (!shown(el)) return false;
      const r = el.getBoundingClientRect();
      return r.width >= 50 && r.width <= 600 && r.height >= 18 && r.height <= 250;
    });
    if (!pics.length) return null;
    const focused = document.activeElement;
    if (focused && pics.includes(focused)) return focused;
    if (focused && focused.matches && focused.matches('input, textarea')) {
      const p = nearest(focused, pics, 400);
      if (p) return p;
    }
    const inView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    const named = pics.filter(p => WORDS.test(describes(p))).sort((x, y) => inView(y) - inView(x));
    if (named.length) return named[0];
    const fields = textFields().filter(f => WORDS.test(describes(f))).sort((x, y) => inView(y) - inView(x));
    for (const f of fields) { const p = nearest(f, pics, 400); if (p) return p; }
    return null;
  }

  function spell(text) {
    return [...text].map(ch => {
      if (ch === ' ') return U.t('ch_space');
      if (/\p{Lu}/u.test(ch)) return U.t('ch_capital', ch);
      if (/\p{Ll}/u.test(ch)) return U.t('ch_small', ch);
      return ch;
    }).join(', ');
  }

  /** Reads a letter CAPTCHA aloud; false when the page has none. */
  async function readLetters() {
    const pic = letterPicture();
    if (!pic) return false;
    const field = codeField(pic);
    say(U.t('text_reading'));
    pic.scrollIntoView({ block: 'center', inline: 'nearest' });
    await wait(400);
    try {
      const r = pic.getBoundingClientRect();
      const [img] = await capture([{ x: r.left, y: r.top, w: r.width, h: r.height }]);
      const res = await send({ type: 'uch-describe', text: true, images: [img] });
      if (!res || res.error) { say((res && res.error) || 'error'); return true; }
      if (!res.text) { say(U.t('text_none')); return true; }
      let line = U.t('text_result', res.text, spell(res.text));
      if (res.unsure) line += ' ' + U.t('text_unsure', res.unsure);
      if (field) { try { field.focus(); line += ' ' + U.t('text_typed_where'); } catch (e) { } }
      say(line);
    } catch (e) { say(e.message); }
    return true;
  }

  function repeat() {
    if (panel && panel.items.length) { say((panel.challenge.prompt ? panel.challenge.prompt + '. ' : '') + itemText(panel.current)); return; }
    say(lastSaid || U.t('nothing_to_repeat'));
  }

  // ---------- messages from the extension ----------
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'uch-say') say(msg.text);
    else if (msg.type === 'uch-repeat') repeat();
    else if (msg.type === 'uch-open') { if (panel) panel.list.focus(); else open(false); }
    else if (msg.type === 'uch-challenge-shown') {
      if (!panel && S && S.announce) say(U.t('challenge_shown', msg.prompt || ''));
      describeEarly();
    }
    return false;
  });
})();
