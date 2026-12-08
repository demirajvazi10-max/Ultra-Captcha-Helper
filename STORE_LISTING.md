# Store listing texts — Microsoft Edge Add-ons and Chrome Web Store

## Name
Ultra Captcha Helper

## Short description (up to 132 characters)
CAPTCHAs with a screen reader: renews the hCaptcha accessibility cookie, describes picture tasks, reads letter CAPTCHAs.

## Category
Accessibility

## Description — English

CAPTCHAs stop many blind and visually impaired people at the door. Ultra Captcha Helper makes them usable with a screen reader (JAWS, NVDA, Narrator) and the keyboard.

• hCaptcha accessibility cookie, renewed for you. hCaptcha lets people who cannot do picture puzzles pass with an accessibility cookie, but it runs out and getting it again means an e-mail and a link every time. Save your personal hCaptcha link once; when an hCaptcha appears and the cookie is gone, the extension renews it in the background and tells you.

• Picture challenges, described tile by tile. When a "select all images with…" challenge opens (hCaptcha or Google reCAPTCHA), press Alt+Shift+H. You hear the instruction and a list of the pictures with what each one shows. Move with the arrows, mark with Space, send with Enter. You decide what to mark; the AI only tells you what is in the pictures.

• Letter CAPTCHAs, read aloud. For the old kind with twisted letters and no audio, Alt+Shift+H reads the characters, then letter by letter with capitals named, and puts the cursor in the field.

• Your choice of AI: Google Gemini with your own free key, or Ollama on your own computer so nothing leaves it.

• English and Serbian.

Nothing runs until a CAPTCHA appears. Your link and key stay in your browser. Free and open source (GPL-3.0), part of the Ultra suite by Demir Ajvazi.

## Opis — srpski

CAPTCHA mnoge slepe i slabovide ljude zaustavi na samom ulazu. Ultra Captcha Helper ih čini upotrebljivim sa čitačem ekrana (JAWS, NVDA, Narator) i tastaturom.

• hCaptcha kolačić za pristupačnost, obnovljen umesto tebe. hCaptcha pušta ljude koji ne mogu da rešavaju slikovne zadatke uz kolačić za pristupačnost, ali on ističe, a ponovno dobijanje znači mejl i link svaki put. Svoj lični hCaptcha link sačuvaš jednom; kad se pojavi hCaptcha, a kolačić je istekao, dodatak ga obnovi u pozadini i javi ti.

• Slikovni zadaci, opisani sličicu po sličicu. Kad se otvori zadatak "izaberi sve slike sa…" (hCaptcha ili Google reCAPTCHA), pritisneš Alt+Shift+H. Čuješ uputstvo i listu sličica sa opisom svake. Strelicama ideš, Space označava, Enter šalje. Ti odlučuješ šta označavaš; AI ti samo kaže šta je na slikama.

• CAPTCHA sa slovima, pročitana naglas. Za stari tip sa izobličenim slovima i bez audio opcije, Alt+Shift+H pročita znakove, pa slovo po slovo sa naznačenim velikim slovima, i stavi kursor u polje.

• Biraš AI: Google Gemini sa tvojim besplatnim ključem, ili Ollama na tvom računaru, pa ništa ne izlazi napolje.

• Na engleskom i srpskom.

Ništa ne radi dok se ne pojavi CAPTCHA. Link i ključ ostaju u tvom browseru. Besplatno i otvorenog koda (GPL-3.0), deo Ultra paketa, autor Demir Ajvazi.

## Single purpose (Chrome Web Store)
Helping people who use a screen reader get through CAPTCHAs: renewing the hCaptcha accessibility cookie and describing CAPTCHA pictures so the user can answer with the keyboard.

## Permission justifications

- **host permissions (all sites):** CAPTCHAs appear on any site. The extension must notice an hCaptcha or reCAPTCHA on the page, run inside the CAPTCHA's own frames to read the challenge and click the pictures the user chooses, and take a picture of the visible tab (only the challenge area is used) when the user presses Alt+Shift+H.
- **cookies:** reads only the names and expiry of hcaptcha.com cookies, to know when the hCaptcha accessibility cookie needs renewing.
- **tabs:** opens the user's own hCaptcha link in a background tab to renew the cookie, closes it afterwards, and takes a picture of the visible tab for the description.
- **scripting:** finds the CAPTCHA frames on the page and resets the hCaptcha widget after the cookie is renewed.
- **storage:** keeps the settings, the user's hCaptcha link and Gemini key in the browser.
- **Remote code:** none. All code is in the package.

## Data usage
- Collects: nothing is collected by the developer.
- Sent to third parties only at the user's request: pictures of a CAPTCHA challenge (and its instruction text) to Google Gemini with the user's own key, or to Ollama on the user's computer. The user's hCaptcha link is opened only on hcaptcha.com.
- Privacy policy: https://github.com/demirajvazi10-max/Ultra-Captcha-Helper/blob/main/PRIVACY.md

## Test instructions for reviewers
1. Open the options (they open after installing). Add a Gemini key (https://aistudio.google.com/apikey).
2. Open https://www.google.com/recaptcha/api2/demo, check the box. When a picture challenge opens, press Alt+Shift+H: a panel lists the pictures with descriptions; arrows move, Space marks, Enter verifies.
3. Letter CAPTCHAs: https://demirajvazi10-max.github.io/Ultra-Captcha-Helper/letters.html — press Alt+Shift+H in a form.
4. The hCaptcha cookie renewal needs a personal hCaptcha accessibility account (https://dashboard.hcaptcha.com/signup?type=accessibility).
