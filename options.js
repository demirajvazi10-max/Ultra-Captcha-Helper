/* Options: every change is saved at once and confirmed through the status line (read by the screen reader). */
(async function () {
  'use strict';
  const U = globalThis.UCH;
  const $ = (id) => document.getElementById(id);
  let S = await U.loadSettings();
  const status = (text) => { $('status').textContent = ''; setTimeout(() => { $('status').textContent = text; }, 50); };

  function texts() {
    document.documentElement.lang = U.uiLang;
    document.title = $('title').textContent = U.t('o_title');
    const set = { uiLangLabel: 'o_ui', announceLabel: 'o_announce', secCookie: 'o_sec_cookie', linkLabel: 'o_link', linkSave: 'o_link_save',
      autoLabel: 'o_auto', renewNow: 'o_renew_now', check: 'o_check', linkHowLabel: 'o_link_how', signup: 'o_signup', secAi: 'o_sec_ai',
      aiLabel: 'o_ai', keyLabel: 'o_key', keySave: 'o_key_save', keyLink: 'o_key_link', ollamaModelLabel: 'o_ollama_model', speedLabel: 'o_speed', prefetchLabel: 'o_prefetch',
      privacy: 'o_privacy', about: 'o_about', sponsor: 'o_sponsor' };
    for (const [id, k] of Object.entries(set)) $(id).textContent = U.t(k);
    $('linkSteps').value = U.t('o_link_steps');
    const sp = $('speed').options; sp[0].textContent = U.t('o_speed_fast'); sp[1].textContent = U.t('o_speed_accurate');
    const ai = $('ai').options; ai[0].textContent = U.t('o_ai_gemini'); ai[1].textContent = U.t('o_ai_ollama');
  }

  function fill() {
    $('uiLang').value = S.uiLang;
    $('announce').checked = S.announce;
    $('verifyLink').value = S.verifyLink;
    $('autoRenew').checked = S.autoRenew;
    $('ai').value = S.ai;
    $('speed').value = S.speed;
    $('prefetch').checked = S.prefetch;
    $('key').value = S.key;
    $('ollamaModel').value = S.ollamaModel;
    $('geminiBox').hidden = S.ai !== 'gemini';
    $('ollamaBox').hidden = S.ai !== 'ollama';
  }

  async function save(patch) { await U.save(patch); S = await U.loadSettings(); }

  $('uiLang').addEventListener('change', async () => { await save({ uiLang: $('uiLang').value }); texts(); status(U.t('o_saved')); });
  $('announce').addEventListener('change', async () => { await save({ announce: $('announce').checked }); status(U.t('o_saved')); });
  $('autoRenew').addEventListener('change', async () => { await save({ autoRenew: $('autoRenew').checked }); status(U.t('o_saved')); });
  $('ai').addEventListener('change', async () => { await save({ ai: $('ai').value }); fill(); status(U.t('o_saved')); });
  $('speed').addEventListener('change', async () => { await save({ speed: $('speed').value }); status(U.t('o_saved')); });
  $('prefetch').addEventListener('change', async () => { await save({ prefetch: $('prefetch').checked }); status(U.t('o_saved')); });
  $('ollamaModel').addEventListener('change', async () => { await save({ ollamaModel: $('ollamaModel').value.trim() }); status(U.t('o_saved')); });

  $('verifyLink').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('linkSave').click(); } });
  $('linkSave').addEventListener('click', async () => {
    const link = $('verifyLink').value.trim();
    if (link && !/^https:\/\/accounts\.hcaptcha\.com\/verify_email\/[\w-]+\/?$/.test(link)) { status(U.t('o_link_bad')); return; }
    await save({ verifyLink: link });
    status(U.t('o_link_saved'));
  });

  $('renewNow').addEventListener('click', async () => {
    status(U.t('cookie_renewing'));
    const r = await chrome.runtime.sendMessage({ type: 'uch-renew-now' });
    if (r.ok) status(U.t('cookie_renewed'));
    else if (r.reason === 'no_link') status(U.t('cookie_no_link'));
    else if (r.reason === 'wait') status(U.t('cookie_wait'));
    else status(U.t('cookie_failed', U.t(r.reason)));
  });

  $('check').addEventListener('click', async () => {
    const r = await chrome.runtime.sendMessage({ type: 'uch-cookie-state' });
    const { seenCookieNames = [] } = await chrome.storage.local.get('seenCookieNames');
    status((r.state ? U.t('cookie_state_bad', U.t('cookie_' + r.state)) : U.t('cookie_ok')) + ' ' + U.t('cookie_names', seenCookieNames.join(', ') || '—'));
  });

  $('signup').addEventListener('click', () => chrome.tabs.create({ url: 'https://dashboard.hcaptcha.com/signup?type=accessibility' }));
  $('keyLink').addEventListener('click', () => chrome.tabs.create({ url: 'https://aistudio.google.com/apikey' }));
  $('sponsor').addEventListener('click', () => chrome.tabs.create({ url: 'https://github.com/sponsors/demirajvazi10-max' }));

  // The key is saved first, always; the test only says whether Gemini accepts it.
  async function saveKey(test) {
    const key = $('key').value.trim();
    await save({ key });
    const stored = (await chrome.storage.local.get('key')).key || '';
    if (!key || stored !== key) { status(U.t('o_key_missing')); return; }
    if (!test) { status(U.t('o_key_stored')); return; }
    status(U.t('o_key_testing'));
    const r = await chrome.runtime.sendMessage({ type: 'uch-test-key', key });
    status(r && !r.err ? U.t('o_key_saved') : U.t('o_key_saved_bad', (r && r.err) || '?'));
  }
  $('keySave').addEventListener('click', () => saveKey(true));
  $('key').addEventListener('change', () => saveKey(false));
  $('key').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveKey(true); } });

  texts();
  fill();
})();
