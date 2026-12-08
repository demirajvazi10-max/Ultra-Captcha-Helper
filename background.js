/* Ultra Captcha Helper — background service worker.
 * 1. Renews the hCaptcha accessibility cookie with the user's own link, only when an hCaptcha needs it.
 * 2. Connects the page (the helper panel) with the CAPTCHA's frame, takes the picture of the challenge
 *    and asks the AI what each picture shows. */
importScripts('common.js', 'ai.js');

const U = globalThis.UCH;
const frames = new Map();           // tabId -> Map(frameId -> 'hcaptcha' | 'recaptcha')
let renew = null;                   // { tabId (the hCaptcha page), originTab, resolve, timer }

const AUTO_GAP = 15 * 60 * 1000;    // automatic renewals at most every 15 minutes (hCaptcha limits them)
const MANUAL_GAP = 60 * 1000;
const ASSUME_VALID = 20 * 3600 * 1000;

function tell(tabId, text) {
  if (tabId == null) return;
  chrome.tabs.sendMessage(tabId, { type: 'uch-say', text }, { frameId: 0 }).catch(() => { });
}

// ---------- hCaptcha accessibility cookie ----------
async function accessibilityCookie() {
  const all = await chrome.cookies.getAll({ domain: 'hcaptcha.com' });
  await chrome.storage.local.set({ seenCookieNames: all.map(c => c.name) });   // helps while testing
  return all.find(c => /accessib|hc_acc/i.test(c.name)) || null;
}

/** null = the cookie looks valid; otherwise a reason it needs renewing. */
async function cookieState() {
  const c = await accessibilityCookie();
  const now = Date.now();
  if (c) return (!c.expirationDate || c.expirationDate * 1000 > now + 60000) ? null : 'expired';
  const { lastRenewOk = 0 } = await chrome.storage.local.get('lastRenewOk');
  return now - lastRenewOk < ASSUME_VALID ? null : 'missing';
}

async function renewCookie(originTab, manual) {
  const s = await U.loadSettings();
  if (!s.verifyLink) { tell(originTab, U.t('cookie_no_link')); return { ok: false, reason: 'no_link' }; }
  if (renew) return { ok: false, reason: 'busy' };
  const { lastRenewTry = 0 } = await chrome.storage.local.get('lastRenewTry');
  if (Date.now() - lastRenewTry < (manual ? MANUAL_GAP : AUTO_GAP)) {
    if (manual) tell(originTab, U.t('cookie_wait'));
    return { ok: false, reason: 'wait' };
  }
  await chrome.storage.local.set({ lastRenewTry: Date.now() });
  tell(originTab, U.t('cookie_renewing'));

  const result = await new Promise(async (resolve) => {
    const tab = await chrome.tabs.create({ url: s.verifyLink, active: false });
    renew = { tabId: tab.id, originTab, resolve };
    renew.timer = setTimeout(() => resolve({ ok: false, reason: 'f_timeout' }), 30000);
  });
  clearTimeout(renew.timer);
  chrome.tabs.remove(renew.tabId).catch(() => { });
  renew = null;

  if (result.ok) {
    await chrome.storage.local.set({ lastRenewOk: Date.now() });
    tell(originTab, U.t('cookie_renewed'));
    if (originTab != null) {
      chrome.scripting.executeScript({ target: { tabId: originTab }, world: 'MAIN',
        func: () => { try { if (window.hcaptcha && window.hcaptcha.reset) window.hcaptcha.reset(); } catch (e) { } } }).catch(() => { });
    }
  } else {
    tell(originTab, U.t('cookie_failed', U.t(result.reason)));
  }
  return result;
}

// ---------- the picture of the challenge ----------
async function captureTiles(windowId, rects, dpr) {
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
  const shot = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const out = [];
  for (const r of rects) {
    const sx = Math.max(0, Math.round(r.x * dpr)), sy = Math.max(0, Math.round(r.y * dpr));
    const sw = Math.min(shot.width - sx, Math.round(r.w * dpr)), sh = Math.min(shot.height - sy, Math.round(r.h * dpr));
    const canvas = new OffscreenCanvas(Math.max(1, sw), Math.max(1, sh));
    canvas.getContext('2d').drawImage(shot, sx, sy, sw, sh, 0, 0, sw, sh);
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    out.push(btoa(bin));
  }
  return out;
}

/** Ask every CAPTCHA frame of the tab; the one with an open challenge (the most pictures) wins.
 *  The frames are found fresh each time, because the service worker may have been asleep. */
async function findChallenge(tabId) {
  let list = [];
  try {
    list = (await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: () => location.href }))
      .filter(r => /hcaptcha\.com|\/recaptcha\//.test(r.result || '')).map(r => r.frameId);
  } catch (e) { list = [...((frames.get(tabId) || new Map()).keys())]; }
  let best = null;
  for (const frameId of list) {
    const c = await chrome.tabs.sendMessage(tabId, { type: 'uch-get' }, { frameId }).catch(() => null);
    if (c && (!best || c.tiles.length > best.challenge.tiles.length)) best = { frameId, challenge: c };
  }
  if (best) await chrome.storage.session.set({ ['frame' + tabId]: best.frameId });
  return best;
}

function errorText(e, ai) {
  const m = (e && e.message) || String(e);
  if (m === 'no_key') return U.t('no_key');
  if (m === 'no_ollama_model' || (ai === 'ollama' && /Failed to fetch/i.test(m))) return U.t('ollama_missing');
  return U.t('ai_error', m);
}

// ---------- messages ----------
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const tabId = sender.tab && sender.tab.id;
  switch (msg.type) {
    case 'uch-hello':
      if (!frames.has(tabId)) frames.set(tabId, new Map());
      frames.get(tabId).set(sender.frameId, msg.kind);
      return false;

    case 'uch-challenge':
      chrome.tabs.sendMessage(tabId, { type: 'uch-challenge-shown', prompt: msg.prompt, kind: msg.kind }, { frameId: 0 }).catch(() => { });
      return false;

    case 'uch-hcaptcha-seen':
      (async () => {
        const s = await U.loadSettings();
        if (!s.autoRenew || !s.verifyLink) return;
        if (await cookieState()) renewCookie(tabId, false);
      })();
      return false;

    case 'uch-is-renew-tab':
      reply(!!(renew && renew.tabId === tabId));
      return false;

    case 'uch-renew-result':
      if (renew && renew.tabId === tabId) renew.resolve(msg);
      return false;

    case 'uch-get':
      findChallenge(tabId).then(reply);
      return true;

    case 'uch-capture':
      captureTiles(sender.tab.windowId, msg.rects, msg.dpr)
        .then(images => reply({ images }), e => reply({ error: U.t('capture_failed', e.message || e) }));
      return true;

    case 'uch-describe':
      (async () => {
        const s = await U.loadSettings();
        UCHAI.setSpeed(s.speed);
        try {
          if (msg.text) reply(await UCHAI.readText(s, msg.images[0]));
          else if (msg.whole) reply({ text: await UCHAI.describeWhole(s, msg.instruction, msg.images[0]) });
          else reply({ descriptions: await UCHAI.describeTiles(s, msg.instruction, msg.images) });
        } catch (e) { reply({ error: errorText(e, s.ai) }); }
      })();
      return true;

    case 'uch-action':
      (async () => {
        const frameId = (await chrome.storage.session.get('frame' + tabId))['frame' + tabId];
        if (frameId == null) return reply({ ok: false });
        chrome.tabs.sendMessage(tabId, { type: 'uch-' + msg.action, index: msg.index }, { frameId })
          .then(r => reply(r || { ok: false }), () => reply({ ok: false }));
      })();
      return true;

    // from the options page
    case 'uch-renew-now':
      renewCookie(null, true).then(reply);
      return true;
    case 'uch-cookie-state':
      cookieState().then(state => reply({ state }));
      return true;
    case 'uch-test-key':
      UCHAI.testKey(msg.key).then(err => reply({ err }));
      return true;
  }
  return false;
});

/** Opens the helper in a tab. A page that was open before the extension was installed (or updated) has no
 *  helper in it yet, so it is added first; the CAPTCHA frames get theirs too. */
async function openHelper(tab) {
  if (!tab || tab.id == null) return;
  try { await chrome.tabs.sendMessage(tab.id, { type: 'uch-open' }, { frameId: 0 }); return; } catch (e) { /* not in the page yet */ }
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['common.js', 'top.js'] });
    await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: () => location.href })
      .then(async (frames) => {
        const ids = frames.filter(f => /hcaptcha\.com|\/recaptcha\//.test(f.result || '')).map(f => f.frameId);
        if (ids.length) await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: ids }, files: ['frame.js'] });
      });
    await new Promise(r => setTimeout(r, 300));
    await chrome.tabs.sendMessage(tab.id, { type: 'uch-open' }, { frameId: 0 });
  } catch (e) {
    // a browser page (edge://, the store…) where extensions cannot run
    chrome.notifications && chrome.notifications.create({ type: 'basic', iconUrl: 'icons/icon128.png', title: 'Ultra Captcha Helper', message: String(e.message || e) });
  }
}

chrome.action.onClicked.addListener(openHelper);

chrome.commands.onCommand.addListener(async (command, tab) => {
  const t = tab || (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  if (command === 'open-helper') openHelper(t);
  else if (command === 'repeat-last') chrome.tabs.sendMessage(t.id, { type: 'uch-repeat' }, { frameId: 0 }).catch(() => { });
  else if (command === 'renew-cookie') await renewCookie(t && t.id, true);
});

chrome.tabs.onRemoved.addListener((tabId) => { frames.delete(tabId); chrome.storage.session.remove('frame' + tabId); });

chrome.runtime.onInstalled.addListener(async (d) => {
  if (d.reason === 'install') chrome.runtime.openOptionsPage();
});
