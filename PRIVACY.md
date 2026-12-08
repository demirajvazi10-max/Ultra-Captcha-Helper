# Ultra Captcha Helper — privacy

- The extension collects nothing and has no server of its own.
- **Stored in your browser only:** your settings, your personal hCaptcha link and your Gemini key (`chrome.storage.local`).
- **Your hCaptcha link** is opened only on hCaptcha's own site (`accounts.hcaptcha.com`, `dashboard.hcaptcha.com`), to renew your accessibility cookie, and only when an hCaptcha is on the page or you ask for it.
- **Pictures:** only when a picture challenge opens (if "describing ahead of time" is on, the default) or when you press `Alt+Shift+H`, pictures of that challenge's tiles (and its instruction text), or the picture of a letter CAPTCHA, are sent to Google Gemini with your own key, or to Ollama running on your own computer. Nothing else from the page is sent.
- **Cookies:** the extension reads only the names and expiry of hCaptcha's cookies (`hcaptcha.com`), to know when the accessibility cookie needs renewing.
- The extension sees pages only to notice CAPTCHAs; it does not read, keep or send what you type.

Questions: demir.ajvazi10@gmail.com
