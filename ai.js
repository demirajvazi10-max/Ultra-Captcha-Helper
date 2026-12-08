/* Ultra Captcha Helper — describing the pictures of a challenge (used by the background service worker).
 * Gemini with the user's own key, or a local vision model in Ollama.
 * The AI only says what each picture shows; the user decides what to mark. */
(function (g) {
  'use strict';

  const BASE = 'https://generativelanguage.googleapis.com/v1beta/';
  const BUSY = new Set([429, 500, 502, 503, 504]);
  const LANG = { en: 'English', sr: 'Serbian (ekavian), written in the Latin alphabet' };

  // speed: 'fast' = Flash-Lite with almost no thinking; 'accurate' = Flash with a little thinking
  let speed = 'fast';
  const cache = {};
  async function model(key) {
    const id = key + '|' + speed;
    if (cache[id]) return cache[id];
    let chosen = speed === 'fast' ? 'gemini-flash-lite-latest' : 'gemini-flash-latest';
    try {
      const r = await fetch(BASE + 'models?pageSize=200', { headers: { 'x-goog-api-key': key } });
      if (r.ok) {
        const names = ((await r.json()).models || [])
          .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
          .map(m => (m.name || '').replace('models/', ''));
        const pick = (re) => names.filter(n => re.test(n)).sort((x, y) => parseFloat(y.split('-')[1]) - parseFloat(x.split('-')[1]))[0];
        const lite = pick(/^gemini-[\d.]+-flash-lite(-\d+)?$/), flash = pick(/^gemini-[\d.]+-flash(-\d+)?$/);
        chosen = (speed === 'fast' ? lite || flash : flash || lite) || chosen;
      }
    } catch (e) { /* the aliases work too */ }
    return cache[id] = chosen;
  }

  /** The newer models think before answering. A CAPTCHA needs little or none of it, and
   *  without a limit the thinking can use up the whole answer. */
  function thinkingFor(m) {
    const newer = /^gemini-[3-9]/.test(m || '') || /latest/.test(m || '');
    if (speed === 'fast') return newer ? { thinkingLevel: 'minimal' } : { thinkingBudget: 0 };
    return newer ? { thinkingLevel: 'low' } : { thinkingBudget: 512 };
  }

  async function generate(key, parts, config, raw) {
    if (!key) throw new Error('no_key');
    let m = await model(key);
    config = Object.assign({ mediaResolution: 'MEDIA_RESOLUTION_LOW' }, config, { thinkingConfig: thinkingFor(m) });
    for (let attempt = 0; ; attempt++) {
      const r = await fetch(`${BASE}models/${m}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ parts }], generationConfig: config })
      });
      const body = await r.text();
      if (BUSY.has(r.status) && attempt < 2) { await new Promise(res => setTimeout(res, 4000 * (attempt + 1))); continue; }
      if (r.status === 404 && attempt === 0 && m !== 'gemini-flash-latest') { m = 'gemini-flash-latest'; cache[key + '|' + speed] = m; config.thinkingConfig = thinkingFor(m); continue; }
      if (!r.ok) {
        let msg = String(r.status);
        try { msg = JSON.parse(body).error.message || msg; } catch (e) { }
        if (r.status === 400 && config.thinkingConfig && attempt < 4) {
          // this model takes the other form of the thinking setting, or none
          const t = config.thinkingConfig;
          config.thinkingConfig = t.thinkingLevel === 'minimal' ? { thinkingLevel: 'low' } : t.thinkingLevel ? { thinkingBudget: 512 } : undefined;
          if (!config.thinkingConfig) delete config.thinkingConfig;
          continue;
        }
        throw new Error(msg);
      }
      if (raw) return body;
      const p = ((((JSON.parse(body).candidates || [])[0] || {}).content || {}).parts) || [];
      return p.filter(x => !x.thought).map(x => x.text || '').join('').trim();
    }
  }

  function tilesPrompt(instruction, count, lang) {
    return [
      'A blind person is solving an image CAPTCHA with a screen reader and needs to know what each picture shows.',
      `The task's own instruction is: "${instruction || 'unknown'}".`,
      `Below are ${count} pictures, numbered 1 to ${count} in reading order (left to right, top to bottom).`,
      'For each picture, say in a few plain words what it shows. Name the main objects. If something from the instruction is visible, even only a small part of it, say so clearly (for example "part of a bus, its back wheel"). If it is unclear, say it is unclear.',
      `Write in ${LANG[lang] || LANG.en}.`,
      `Answer ONLY with ${count} lines, one per picture, in this form:`,
      'N | description'
    ].join('\n');
  }

  function parseLines(answer, count) {
    const out = new Array(count).fill('');
    for (const line of (answer || '').split(/\r?\n/)) {
      const m = /^\s*\**\s*(\d{1,2})\s*[|:.)\-–]\s*(.+)$/.exec(line);
      if (m && +m[1] >= 1 && +m[1] <= count) out[+m[1] - 1] = m[2].replace(/\*+/g, '').trim();
    }
    return out;
  }

  async function ollamaName(name) {
    if (name) return name;
    const tags = await (await fetch('http://localhost:11434/api/tags')).json();
    const names = (tags.models || []).map(m => m.name);
    for (const pref of ['qwen3-vl', 'qwen2.5vl', 'qwen2.5-vl', 'llava', 'minicpm-v', 'gemma3', 'moondream']) {
      const n = names.find(x => x.toLowerCase().startsWith(pref));
      if (n) return n;
    }
    throw new Error('no_ollama_model');
  }

  async function ollama(name, prompt, images) {
    const r = await fetch('http://localhost:11434/api/generate', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: name, prompt, images, stream: false, keep_alive: '30m', options: { temperature: 0.1 } })
    });
    if (!r.ok) throw new Error('Ollama ' + r.status);
    return ((await r.json()).response || '').trim();
  }

  /** What each picture shows: one short text per picture (JPEG, base64). */
  async function describeTiles(settings, instruction, images) {
    const lang = settings.uiLang;
    if (settings.ai === 'ollama') {
      const name = await ollamaName(settings.ollamaModel);
      const out = [];
      for (const img of images) {
        const t = await ollama(name, `This is one picture from an image CAPTCHA whose instruction is "${instruction}". In a few plain words, in ${LANG[lang] || LANG.en}, say what it shows. If something from the instruction is visible, even partly, say so.`, [img]);
        out.push(t.replace(/\s+/g, ' '));
      }
      return out;
    }
    const parts = [{ text: tilesPrompt(instruction, images.length, lang) }];
    images.forEach((img, i) => { parts.push({ text: `Picture ${i + 1}:` }); parts.push({ inline_data: { mime_type: 'image/jpeg', data: img } }); });
    const answer = await generate(settings.key, parts, { temperature: 0.1, maxOutputTokens: 8192 });
    return parseLines(answer, images.length);
  }

  /** A challenge that is not a grid: one description of its whole picture. */
  async function describeWhole(settings, instruction, image) {
    const lang = settings.uiLang;
    const prompt = `This is an image CAPTCHA with the instruction "${instruction}". Describe in two or three plain sentences, in ${LANG[lang] || LANG.en}, what the picture shows.`;
    if (settings.ai === 'ollama') return ollama(await ollamaName(settings.ollamaModel), prompt, [image]);
    return generate(settings.key, [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: image } }], { temperature: 0.2, maxOutputTokens: 4096 });
  }

  const TEXT_PROMPT = [
    'A blind person cannot see this CAPTCHA picture and must type its characters. Read the characters in the picture exactly, in order, keeping upper and lower case.',
    'Ignore lines, dots and background noise. Do not add or explain anything.',
    'Answer ONLY in this form:',
    'TEXT: <the characters, without spaces unless the picture has a real gap>',
    'UNSURE: <for each doubtful character: its position and the possible readings, for example "3: O or 0"; or "none">'
  ].join('\n');

  function parseText(answer) {
    const t = /TEXT:\s*(.*)/i.exec(answer || '');
    const u = /UNSURE:\s*(.*)/i.exec(answer || '');
    const text = t ? t[1].trim().replace(/^["'`]+|["'`]+$/g, '') : '';
    const unsure = u ? u[1].trim() : '';
    return { text, unsure: /^(none|nema|-)?\.?$/i.test(unsure) ? '' : unsure };
  }

  /** The characters of a letter CAPTCHA (JPEG, base64). */
  async function readText(settings, image) {
    if (settings.ai === 'ollama') return parseText(await ollama(await ollamaName(settings.ollamaModel), TEXT_PROMPT, [image]));
    return parseText(await generate(settings.key, [{ text: TEXT_PROMPT }, { inline_data: { mime_type: 'image/jpeg', data: image } }],
      { temperature: 0, maxOutputTokens: 4096 }));
  }

  /** A key works when Gemini answers the request at all (the text of the answer does not matter). */
  async function testKey(key) {
    try { await generate(key, [{ text: 'Reply with the single word: OK' }], { temperature: 0, maxOutputTokens: 1024 }, true); return null; }
    catch (e) { return e.message === 'no_key' ? 'no key' : e.message; }
  }

  g.UCHAI = { setSpeed: (v) => { speed = v === 'accurate' ? 'accurate' : 'fast'; }, describeTiles, describeWhole, readText, parseText, testKey, parseLines };
})(globalThis);
