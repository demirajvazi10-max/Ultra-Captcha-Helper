# Ultra Captcha Helper

*Creative tools that start with the keyboard, not the mouse.*

A browser extension for **Microsoft Edge** and **Google Chrome** that makes CAPTCHAs usable with a screen reader (JAWS, NVDA, Narrator) and the keyboard. It does three things:

1. **Renews the hCaptcha accessibility cookie by itself.** hCaptcha lets people who cannot do picture puzzles pass with an accessibility cookie, but the cookie runs out and getting it again means signing up, waiting for an e-mail and clicking a link every time. You save your personal hCaptcha link in the extension once; when an hCaptcha appears and the cookie is gone, the extension renews it in the background and tells you.
2. **Describes image challenges picture by picture.** When a "select all images with…" challenge opens (hCaptcha or Google reCAPTCHA), press `Alt+Shift+H`. The extension reads the instruction, takes a picture of each tile and asks the AI what each one shows. You go through the list with the arrows, mark pictures with Space and send with Enter. **You decide what to mark** — the AI only tells you what is in the pictures, the way a sighted friend would.
3. **Reads letter CAPTCHAs aloud.** For the old kind — a picture of twisted letters and a field to type them, often with no audio option — press `Alt+Shift+H`. You hear what the picture says, then letter by letter with capitals and small letters named ("capital K, 7, small r"), and the cursor goes to the field so you can type.

It is part of the [Ultra suite](https://github.com/demirajvazi10-max) of accessible software.

## Contents

- [Installing](#installing)
- [The hCaptcha accessibility cookie](#the-hcaptcha-accessibility-cookie)
- [Image challenges](#image-challenges)
- [Letter CAPTCHAs](#letter-captchas)
- [Keyboard](#keyboard)
- [The AI: Gemini or Ollama](#the-ai-gemini-or-ollama)
- [Privacy](#privacy)
- [Limitations](#limitations)
- [Testing](#testing)
- [Author and license](#author-and-license)

## Installing

While the extension is being tested it is loaded from its folder:

1. Unpack the zip into a folder you keep.
2. Open `edge://extensions` (or `chrome://extensions`) and turn on **Developer mode**.
3. Choose **Load unpacked** and select the folder.
4. The options open by themselves. Add your hCaptcha link and a Gemini key there (the steps are on the page).

## The hCaptcha accessibility cookie

1. In the options choose **Open the hCaptcha sign-up page**, enter your e-mail and send it.
2. hCaptcha sends an e-mail with a link that starts with `https://accounts.hcaptcha.com/verify_email/`. If you already have an accessibility account, signing up again sends the same link.
3. Paste the link in the options and choose **Save the link**.

From then on, when a page shows an hCaptcha and your cookie is missing or expired, the extension opens your link in a background tab, presses **Set Cookie** on hCaptcha's page, closes the tab, resets the hCaptcha on your page and says "The hCaptcha accessibility cookie is renewed". Check the hCaptcha box again and it passes.

- `Alt+Shift+K` renews the cookie at any moment; the options also have **Renew the cookie now** and **Check the cookie**.
- hCaptcha limits how often the cookie may be renewed, so the extension renews it by itself at most every 15 minutes, and only when an hCaptcha is on the page.
- The link works like a password for your hCaptcha accessibility account. It is kept only in this browser and is sent nowhere except to hCaptcha itself.
- The browser must allow hCaptcha's cookie on other sites (third-party cookies for `hcaptcha.com`).

## Image challenges

When a picture challenge is open, press `Alt+Shift+H`. A small panel opens with the instruction and a list of the pictures, for example:

> Picture 4: the front of a bus at a stop, not marked

Marking a picture clicks it in the challenge. After **Enter** the extension listens for the result: if a new round starts it describes the new pictures; if Google replaces a marked picture with a new one, the new picture is described too. If a challenge is not a grid (for example "click on the object"), the extension describes the picture and suggests asking for a different challenge with **R**. With Google reCAPTCHA, **A** switches to the audio challenge.

The extension also says when a page has an hCaptcha or a reCAPTCHA, and when a picture challenge opens (this can be turned off in the options).

## Letter CAPTCHAs

When there is no picture challenge open, `Alt+Shift+H` looks for a letter CAPTCHA: a picture named like a CAPTCHA, or the picture next to a field for the code ("captcha", "security code", "verification code", "kod sa slike" and similar). The extension takes a picture of it and the AI reads the characters. You hear, for example:

> The picture says: K7Mr4. Letter by letter: capital K, 7, capital M, small r, 4. Not sure: 3: M or N. The cursor is in the field for the code.

You type the code yourself; `Alt+Shift+L` says it again if you missed it. Twisted letters are hard for the AI too, so sometimes it takes a second picture: ask the page for a new picture (most pages have a "new code" link) and press `Alt+Shift+H` again.

## Keyboard

| Keys | Action |
|---|---|
| `Alt+Shift+H` | Open the helper for the picture challenge on this page (or return to it); read a letter CAPTCHA |
| `Alt+Shift+K` | Renew the hCaptcha accessibility cookie now |
| `Alt+Shift+L` | Repeat what the helper said last (the letters of a CAPTCHA, a message); in the picture list, the instruction and the current picture |
| Arrows | Move through the pictures (`Page Up` / `Page Down` move a row, `1`–`9` jump to a picture) |
| `Space` | Mark or unmark the picture |
| `Enter` | Send the answer (Verify / Next) |
| `D` | Describe the pictures again |
| `R` | Ask for a different challenge |
| `A` | Switch to the audio challenge (reCAPTCHA) |
| `L` | Repeat (same as `Alt+Shift+L`) |
| `Escape` | Close the helper |

The `Alt+Shift` shortcuts can be changed at `edge://extensions/shortcuts` or `chrome://extensions/shortcuts`.

## The AI: Gemini or Ollama

- **Gemini** with your own free key from [Google AI Studio](https://aistudio.google.com/apikey). The same key as in Ultra Audio Description works.
  - **Speed:** *Faster* (the default) uses Gemini Flash-Lite with almost no "thinking"; *More accurate* uses Gemini Flash. Pictures are sent at low detail, which is enough for CAPTCHA tiles and much quicker.
  - **Describing ahead of time:** as soon as a picture challenge opens, the extension starts describing it in the background, so the descriptions are usually ready the moment you press `Alt+Shift+H`. A new round is described the same way. This can be turned off in the options (then pictures are sent only when you ask).
- **Ollama** on your own computer with a vision model (for example `qwen2.5vl`), so nothing leaves the computer.

The extension is in English and Serbian (options → Language of the extension); the descriptions are in the same language.

## Privacy

Nothing runs until a CAPTCHA appears. Settings, your hCaptcha link and your key stay in the browser. Only the pictures of a challenge you ask about are sent to Gemini with your key, or to Ollama on your computer. See [PRIVACY.md](PRIVACY.md).

## Limitations

- The extension clicks pictures with the browser's own events. If a CAPTCHA ignores those clicks, the helper says "The challenge did not react to the click".
- CAPTCHA providers change their pages often; when that happens the helper may stop finding the pictures until it is updated.
- Challenges inside a frame of another site (a CAPTCHA inside an embedded form) are not handled yet.
- A letter CAPTCHA is found by its name or by the field next to it; a page that names neither is not recognized yet.

## Testing

The [`docs`](docs) folder has test pages (published with GitHub Pages): an hCaptcha page that always shows a picture challenge, and a page with letter CAPTCHAs.

- Google reCAPTCHA: https://www.google.com/recaptcha/api2/demo
- hCaptcha: https://accounts.hcaptcha.com/demo — to see picture challenges, use a browser profile without the accessibility cookie (with the cookie, hCaptcha lets you pass without one).

## Author and license

Made by [Demir Ajvazi](https://github.com/demirajvazi10-max). Support the project on [GitHub Sponsors](https://github.com/sponsors/demirajvazi10-max).

GPL-3.0, like the rest of the Ultra suite.
