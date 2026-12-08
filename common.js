/* Ultra Captcha Helper — shared by every part of the extension: settings and the texts in English and Serbian. */
(function (g) {
  'use strict';
  if (g.UCH) return;

  const DEFAULTS = {
    uiLang: (() => { const n = ((g.navigator && g.navigator.language) || 'en').slice(0, 2).toLowerCase();
                     return ['sr', 'hr', 'bs'].includes(n) ? 'sr' : 'en'; })(),
    verifyLink: '',      // the personal link from hCaptcha's e-mail (accounts.hcaptcha.com/verify_email/…)
    autoRenew: true,     // renew the cookie by itself when an hCaptcha appears and the cookie is gone
    announce: true,      // say when a CAPTCHA appears on the page
    ai: 'gemini',        // 'gemini' or 'ollama'
    speed: 'fast',       // 'fast' (Gemini Flash-Lite) or 'accurate' (Gemini Flash)
    prefetch: true,      // start describing as soon as a picture challenge opens
    key: '',
    ollamaModel: ''
  };

  // [English, Serbian]
  const T = {
    app: ['Ultra Captcha Helper', 'Ultra Captcha Helper'],
    // announcements in the page
    seen_hcaptcha: ['This page has an hCaptcha.', 'Na ovoj stranici je hCaptcha.'],
    seen_recaptcha: ['This page has a Google reCAPTCHA.', 'Na ovoj stranici je Google reCAPTCHA.'],
    challenge_shown: ['Image challenge: {0}. Press Alt+Shift+H for help.', 'Slikovni zadatak: {0}. Pritisni Alt+Shift+H za pomoć.'],
    no_challenge: ['There is no open image challenge on this page. Check the CAPTCHA box first; if a picture task opens, press Alt+Shift+H again.', 'Na ovoj stranici nema otvorenog slikovnog zadatka. Prvo označi polje CAPTCHA-e; ako se otvori zadatak sa slikama, ponovo pritisni Alt+Shift+H.'],
    not_grid: ['This challenge is not a grid of pictures, so it cannot be done with the keyboard. Its picture: {0} Press R for a different challenge.', 'Ovaj zadatak nije mreža sličica, pa ne može da se uradi tastaturom. Slika: {0} Pritisni R za drugi zadatak.'],
    describing: ['Describing {0} pictures…', 'Opisujem sličice: {0}…'],
    described: ['{0} pictures described. Arrows move through them, Space marks one, Enter sends the answer.', 'Opisano sličica: {0}. Strelicama ideš kroz njih, Space označava, Enter šalje odgovor.'],
    tile: ['Picture {0}: {1}', 'Sličica {0}: {1}'],
    marked: ['marked', 'označeno'],
    not_marked: ['not marked', 'nije označeno'],
    sent: ['Answer sent.', 'Odgovor poslat.'],
    replaced: ['Picture {0} was replaced: {1}', 'Sličica {0} je zamenjena: {1}'],
    challenge_says: ['The challenge says: {0}', 'Zadatak kaže: {0}'],
    passed: ['The challenge is closed. If the box is checked, you can go on.', 'Zadatak je zatvoren. Ako je polje označeno, možeš dalje.'],
    new_round: ['A new round: {0}', 'Nova runda: {0}'],
    refreshing: ['Asking for a different challenge…', 'Tražim drugi zadatak…'],
    audio_switch: ['Switching to the audio challenge.', 'Prelazim na audio zadatak.'],
    no_audio: ['This challenge has no audio option.', 'Ovaj zadatak nema audio opciju.'],
    click_failed: ['The challenge did not react to the click.', 'Zadatak nije reagovao na klik.'],
    closed: ['Helper closed.', 'Pomoćnik zatvoren.'],
    nothing_to_repeat: ['Nothing to repeat yet.', 'Još nema šta da se ponovi.'],
    no_key: ['There is no Gemini key yet. Open the extension options to add one.', 'Još nema Gemini ključa. Otvori opcije dodatka i dodaj ga.'],
    ai_error: ['The AI did not answer: {0}', 'AI nije odgovorio: {0}'],
    ollama_missing: ['No vision model was found in Ollama, or Ollama is not running.', 'U Ollami nije pronađen model za slike, ili Ollama nije pokrenuta.'],
    capture_failed: ['The picture of the challenge could not be taken: {0}', 'Slika zadatka nije mogla da se uzme: {0}'],
    // letter CAPTCHAs
    text_reading: ['Reading the letters of the CAPTCHA picture…', 'Čitam slova sa CAPTCHA slike…'],
    text_result: ['The picture says: {0}. Letter by letter: {1}.', 'Na slici piše: {0}. Slovo po slovo: {1}.'],
    text_unsure: ['Not sure: {0}', 'Nije sigurno: {0}'],
    text_none: ['No letters could be read from the picture. Ask the page for a new picture and press Alt+Shift+H again.', 'Sa slike nije moglo da se pročita. Zatraži novu sliku na stranici i ponovo pritisni Alt+Shift+H.'],
    text_typed_where: ['The cursor is in the field for the code.', 'Kursor je u polju za kod.'],
    nothing_found: ['No CAPTCHA was found on this page.', 'Na ovoj stranici nije pronađena CAPTCHA.'],
    ch_capital: ['capital {0}', 'veliko {0}'],
    ch_small: ['small {0}', 'malo {0}'],
    ch_space: ['space', 'razmak'],
    // cookie
    cookie_renewing: ['Renewing the hCaptcha accessibility cookie…', 'Obnavljam hCaptcha kolačić za pristupačnost…'],
    cookie_renewed: ['The hCaptcha accessibility cookie is renewed. Check the hCaptcha box again.', 'hCaptcha kolačić za pristupačnost je obnovljen. Ponovo označi hCaptcha polje.'],
    cookie_ok: ['The hCaptcha accessibility cookie is still valid.', 'hCaptcha kolačić za pristupačnost još važi.'],
    cookie_no_link: ['The hCaptcha cookie cannot be renewed: your personal hCaptcha link is not saved yet. Add it in the extension options.', 'hCaptcha kolačić ne može da se obnovi: tvoj lični hCaptcha link još nije sačuvan. Dodaj ga u opcijama dodatka.'],
    cookie_failed: ['The hCaptcha cookie was not renewed: {0}', 'hCaptcha kolačić nije obnovljen: {0}'],
    cookie_blocked: ['hCaptcha set the cookie, but the browser does not keep it. Allow third-party cookies for hcaptcha.com in the browser settings.', 'hCaptcha je postavio kolačić, ali ga browser ne čuva. Dozvoli kolačiće trećih strana za hcaptcha.com u podešavanjima browsera.'],
    cookie_state_bad: ['The hCaptcha accessibility cookie needs renewing ({0}).', 'hCaptcha kolačić za pristupačnost treba obnoviti ({0}).'],
    cookie_missing: ['it is not in the browser', 'nema ga u browseru'],
    cookie_expired: ['it has expired', 'istekao je'],
    cookie_names: ['hCaptcha cookies in this browser: {0}.', 'hCaptcha kolačići u ovom browseru: {0}.'],
    cookie_wait: ['The cookie was renewed a few minutes ago; hCaptcha limits how often it can be done. Try again a little later.', 'Kolačić je obnovljen pre nekoliko minuta; hCaptcha ograničava koliko često sme. Probaj malo kasnije.'],
    f_timeout: ['the hCaptcha page did not answer in time (the link may have expired; open it from a new e-mail)', 'hCaptcha stranica nije odgovorila na vreme (link je možda istekao; otvori ga iz novog mejla)'],
    f_no_button: ['the Set Cookie button was not found on the hCaptcha page', 'na hCaptcha stranici nije pronađeno dugme Set Cookie'],
    // panel
    panel_title: ['CAPTCHA helper', 'Pomoćnik za CAPTCHA'],
    panel_help: ['Arrows: pictures. Space: mark. Enter: send. D: describe again. R: different challenge. A: audio challenge. L or Alt+Shift+L: repeat. Escape: close.', 'Strelice: sličice. Space: označi. Enter: pošalji. D: opiši ponovo. R: drugi zadatak. A: audio zadatak. L ili Alt+Shift+L: ponovi. Escape: zatvori.'],
    panel_list: ['Pictures', 'Sličice'],
    // options
    o_title: ['Ultra Captcha Helper — options', 'Ultra Captcha Helper — opcije'],
    o_ui: ['Language of the extension', 'Jezik dodatka'],
    o_sec_cookie: ['hCaptcha accessibility cookie', 'hCaptcha kolačić za pristupačnost'],
    o_link: ['Your personal hCaptcha link (from hCaptcha\'s e-mail)', 'Tvoj lični hCaptcha link (iz hCaptcha mejla)'],
    o_link_save: ['Save the link', 'Sačuvaj link'],
    o_link_saved: ['The link is saved.', 'Link je sačuvan.'],
    o_link_bad: ['This does not look like an hCaptcha link. It starts with https://accounts.hcaptcha.com/verify_email/', 'Ovo ne liči na hCaptcha link. On počinje sa https://accounts.hcaptcha.com/verify_email/'],
    o_link_how: ['How to get the link', 'Kako da dobiješ link'],
    o_link_steps: ['1. Choose "Open the hCaptcha sign-up page" below.\n2. Enter your e-mail address there and send it.\n3. hCaptcha sends you an e-mail. Copy the link from it (it starts with https://accounts.hcaptcha.com/verify_email/).\n4. Paste it in the field above and choose "Save the link".\nIf you already have an hCaptcha accessibility account, signing up again sends the same link.\nThe link works like a password: whoever has it can renew the cookie for your account. It stays only in this browser.', '1. Izaberi "Otvori hCaptcha stranicu za prijavu" ispod.\n2. Tamo upiši svoju mejl adresu i pošalji.\n3. hCaptcha ti pošalje mejl. Iz njega kopiraj link (počinje sa https://accounts.hcaptcha.com/verify_email/).\n4. Nalepi ga u polje iznad i izaberi "Sačuvaj link".\nAko već imaš hCaptcha nalog za pristupačnost, ponovna prijava šalje isti link.\nLink je kao lozinka: ko ga ima, može da obnavlja kolačić za tvoj nalog. Ostaje samo u ovom browseru.'],
    o_signup: ['Open the hCaptcha sign-up page', 'Otvori hCaptcha stranicu za prijavu'],
    o_auto: ['Renew the cookie by itself when an hCaptcha appears and the cookie is gone', 'Sam obnovi kolačić kad se pojavi hCaptcha, a kolačić je istekao'],
    o_renew_now: ['Renew the cookie now', 'Obnovi kolačić sada'],
    o_check: ['Check the cookie', 'Proveri kolačić'],
    o_announce: ['Say when a CAPTCHA appears on a page', 'Javi kad se na stranici pojavi CAPTCHA'],
    o_sec_ai: ['Describing pictures', 'Opisivanje sličica'],
    o_ai: ['Who describes the pictures', 'Ko opisuje sličice'],
    o_ai_gemini: ['Gemini (Google), with your own key', 'Gemini (Google), sa tvojim ključem'],
    o_ai_ollama: ['Ollama on this computer (nothing leaves it)', 'Ollama na ovom računaru (ništa ne izlazi napolje)'],
    o_key: ['Gemini key', 'Gemini ključ'],
    o_key_save: ['Save the key', 'Sačuvaj ključ'],
    o_key_saved: ['The key works and is saved.', 'Ključ radi i sačuvan je.'],
    o_key_bad: ['The key did not work: {0}', 'Ključ nije radio: {0}'],
    o_key_stored: ['The key is saved.', 'Ključ je sačuvan.'],
    o_key_testing: ['The key is saved. Checking it with Gemini…', 'Ključ je sačuvan. Proveravam ga sa Gemini-jem…'],
    o_key_saved_bad: ['The key is saved, but Gemini did not accept it: {0}', 'Ključ je sačuvan, ali ga Gemini nije prihvatio: {0}'],
    o_key_missing: ['The key field is empty. Paste the key and choose Save the key.', 'Polje za ključ je prazno. Nalepi ključ i izaberi Sačuvaj ključ.'],
    o_key_link: ['Open Google AI Studio to get a key', 'Otvori Google AI Studio da dobiješ ključ'],
    o_speed: ['Speed of the descriptions', 'Brzina opisa'],
    o_speed_fast: ['Faster (Gemini Flash-Lite)', 'Brže (Gemini Flash-Lite)'],
    o_speed_accurate: ['More accurate, slower (Gemini Flash)', 'Tačnije, sporije (Gemini Flash)'],
    o_prefetch: ['Start describing as soon as a picture challenge opens, so the descriptions are ready when you press Alt+Shift+H', 'Počni opisivanje čim se otvori slikovni zadatak, da opisi budu spremni kad pritisneš Alt+Shift+H'],
    o_ollama_model: ['Ollama model (empty = the first vision model found)', 'Ollama model (prazno = prvi pronađeni model za slike)'],
    o_saved: ['Saved.', 'Sačuvano.'],
    o_privacy: ['Privacy: nothing runs until a CAPTCHA appears. Your link and key stay in this browser. Only the pictures of a challenge you ask about are sent to Gemini with your key, or to Ollama on your computer.', 'Privatnost: ništa ne radi dok se ne pojavi CAPTCHA. Link i ključ ostaju u ovom browseru. Samo sličice zadatka za koji pitaš šalju se Geminiju sa tvojim ključem, ili Ollami na tvom računaru.'],
    o_about: ['Made by Demir Ajvazi. Part of the Ultra suite. GPL-3.0.', 'Napravio Demir Ajvazi. Deo Ultra paketa. GPL-3.0.'],
    o_sponsor: ['Support the project on GitHub Sponsors', 'Podrži projekat na GitHub Sponsors']
  };

  const UCH = {
    DEFAULTS, uiLang: DEFAULTS.uiLang,
    async loadSettings() {
      const s = Object.assign({}, DEFAULTS, await chrome.storage.local.get(Object.keys(DEFAULTS)));
      UCH.uiLang = s.uiLang;
      return s;
    },
    async save(patch) { await chrome.storage.local.set(patch); if (patch.uiLang) UCH.uiLang = patch.uiLang; },
    t(key, ...args) {
      const pair = T[key] || [key, key];
      let s = pair[UCH.uiLang === 'sr' ? 1 : 0];
      args.forEach((a, i) => { s = s.split('{' + i + '}').join(String(a)); });
      return s;
    }
  };
  g.UCH = UCH;
})(globalThis);
