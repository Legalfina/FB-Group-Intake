# Running your own copy

Everything in FB Group Intake works in your own copy with nothing from Legalfina: reading Facebook's page,
approving, rules, history, "Your own sheet" (the Apps Script) and "Any web address" all run in the browser and talk
only to the places you set up.

The one thing your copy needs before it can offer **Sign in with Google** is a Google sign-in client of its own,
because Google ties each client to one extension. Without one, your copy still builds, loads and works; the Google
Sheet card just says Sign in with Google isn't set up in this copy, and points people to "Your own sheet".

Sign in with Google uses Chrome's own sign-in for extensions (`chrome.identity`), so it works in **Google Chrome
only**. In Edge, Brave and other Chromium browsers, people use "Your own sheet", which works everywhere.

## 1. Know your extension's id

Google's client is made for one extension id, so the id must stay the same wherever your copy runs.

- **Published in the Chrome Web Store:** upload your first package (it can stay a draft). The store gives it its id
  (32 letters, in the item's address) and its public key (Package tab, "View public key").
- **Only loaded unpacked:** make a key of your own, once:

  ```sh
  openssl genrsa 2048 | openssl pkcs8 -topk8 -nocrypt -out key.pem
  openssl rsa -in key.pem -pubout -outform DER | base64 | tr -d '\n'
  ```

  The second command prints the public key. Keep `key.pem` private (it is git-ignored); only the public key is used.

Put the public key in `manifestKey` (step 3): every copy built with it gets the same id. Load it once in
`chrome://extensions` to read the id.

## 2. Make the Google client

In the [Google Cloud console](https://console.cloud.google.com/), in a project of your own:

1. **APIs & Services → Library:** enable the **Google Sheets API**.
2. **Google Auth Platform → Branding / Audience:** set up the consent screen (External), with your app's name and a
   support email. Under **Data access**, add the scopes
   `https://www.googleapis.com/auth/drive.file` and `https://www.googleapis.com/auth/userinfo.email`.
   Both are non-sensitive, so Google does not need to review your app for them.
3. **Clients → Create client:** application type **Chrome Extension**, and your extension's id from step 1.
4. Copy the client id (`….apps.googleusercontent.com`). There is no secret: a Chrome extension client has none.

## 3. Build with it

Put both values in a file of your own, `extension.config.local.json`, next to `extension.config.json`:

```json
{
  "googleClientId": "1234-abc.apps.googleusercontent.com",
  "manifestKey": "MIIBIjANBgkqh…"
}
```

It is git-ignored, so your values never end up in a pull request, and the shared `extension.config.json` stays empty
as everyone's starting point. A build server can set `GOOGLE_CLIENT_ID` and `MANIFEST_KEY` instead.

Then `npm run build` (or `npm run zip`). The build says which it made:
"Manifest written with Sign in with Google" or "…without Sign in with Google".

Neither value is a secret: a client id and a public key are both meant to be seen. They are kept out of the shared
file only so that a copy built from the repository never carries someone else's client.

## 4. Your own name and icon

If you publish your copy anywhere, give it **your own name and icon**. "FB Group Intake", "Legalfina" and the
Legalfina logo are not part of the MIT license (see [LICENSE](../LICENSE)), and people must be able to tell your
extension from ours. Change:

- the name in `src/manifest.json`, `src/options/options.html`, `src/popup/popup.html`, and the logo in
  `src/options/wordmark.tsx` (its blue "FB" box and font are the `.wordmark` rules in `src/options/options.css`);
- the icon: `src/images/mark.svg` and the PNGs in `src/icons/`;
- the links to Legalfina's pages in `src/options/links.ts`;
- the store texts in `store/`.

Facebook's name and logo belong to Meta. Say what your extension works with, but don't make it look like Meta's own.
