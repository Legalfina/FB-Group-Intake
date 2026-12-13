# Chrome Web Store listing

Everything to paste into the Chrome Web Store developer dashboard. The zip to upload is made by `npm run zip`.

## Store listing

**Name** (from the manifest): FB Group Intake

**Summary** (132 characters at most):

> Save the answers people give when they ask to join your Facebook group to a sheet, email list or CRM, then approve them. Free.

**Category:** Workflow & Planning (under Productivity)

**Language:** English

**Description:** no lists of other companies' product names here or in the summary: the store rejected 1.3.0's
("Keyword Spam": a line naming six email tools). Say what kind of tool; the names live on the project page.

```
When people ask to join your Facebook group, they answer your membership questions: their email address, what they need, where they live. FB Group Intake saves those answers for you, then approves the person.

Made for group admins and moderators who are tired of copying answers into a spreadsheet by hand.

Where the answers can go
• A Google Sheet or another spreadsheet
• Your email marketing tool or CRM, with your own API key
• An automation service, through a webhook
• A message in your team's chat channel
• Any web address you choose, or several of these at once

How it works
1. Open your group's Member requests page. Your questions show up in the settings by themselves.
2. Choose what to save and where, and press Test.
3. Press "Save & approve" on one person, or "Save & approve all".

What it promises
• Saved first, approved second. A person is approved only if every destination took them. If one fails, approving stops and the page says why.
• No duplicates. Pick the column that tells people apart (usually the email address) and nobody is saved twice.
• Never overwrites. Rows already in your sheet stay as they are, and contacts your email tool or CRM already has are never changed.
• Send again: a failed save can be retried from History, to just the destinations that didn't take the person.
• Approve by itself, on conditions you set, such as "Email is filled in". Optional.
• A practice run that saves without approving, so you can try your setup on real requests.

Private by design
• Your setup and history stay in your browser. No account.
• Answers go only to the places you chose.
• No ads, no analytics, no tracking.

Free and open source
There is no paid plan. The code is public under the MIT license, so anyone can check what it does or add an integration. The tools it works with are listed on the project page:
https://github.com/Legalfina/FB-Group-Intake

Made by Legalfina. Not affiliated with or endorsed by Meta. Facebook is a trademark of Meta Platforms, Inc.
```

**Images** (in this folder):

| Store field | File |
| --- | --- |
| Store icon, 128x128 | `../src/icons/icon-128.png` |
| Screenshots, 1280x800 | `screenshots/1-overview.png` … `5-on-the-member-requests-page.png` |
| Small promo tile, 440x280 | `promo-small-440x280.png` |
| Marquee promo tile, 1400x560 | `promo-marquee-1400x560.png` |

The screenshots show made-up people only.

**Official URL / Homepage URL:** https://www.legalfina.com/en/tools/facebook-group-intake

**Support URL:** https://github.com/Legalfina/FB-Group-Intake/issues

## Privacy practices tab

**Single purpose:**

> Saves the answers people give when they ask to join a Facebook group the user administers, to destinations the user sets up, and approves those people.

**Permission justifications:**

| Permission | Justification |
| --- | --- |
| Host permission `https://*.facebook.com/*` | The extension reads member requests on the user's group's Member requests page and presses Approve there. On a group's other pages it reads only the address and the tab's title, to open its popup offering to add that group (or to open its settings). It reads and changes nothing else on Facebook. |
| `storage` | Keeps the user's setup (groups, columns, destinations, rules) and the history of saved people in the browser. |
| `identity` (only in a package built with a Google client; without one the build leaves it out) | Only for the optional "Sign in with Google" (Chrome's own sign-in for extensions), which lets the extension write to a Google Sheet it made in the user's Drive. Scopes: `drive.file` (only files it made) and `userinfo.email` (to show who is signed in). |
| Optional host permissions `https://*/*`, `http://localhost/*`, `http://127.0.0.1/*` | Nothing is granted at install. When the user adds a destination (their Google Apps Script, their CRM's webhook, a server on their own computer), the extension asks for that one site, at that moment, so it can send the row there. |

**Remote code:** No. All code is in the package. Nothing is minified.

**Data usage** (tick these, and nothing else):

- Personally identifiable information: yes (names and email addresses of people asking to join the user's group, read from the page and sent to the user's own destinations)
- Authentication information: yes (the API keys and webhook addresses the user enters for their own tools, kept in the browser and sent only to the tool each belongs to)
- Website content: yes (the member requests the user sees)

Certify all three statements: the data is not sold, is not used for purposes unrelated to the single purpose, and is not used for creditworthiness or lending.

**Privacy policy URL:** https://github.com/Legalfina/FB-Group-Intake/blob/main/PRIVACY.md

## Published, and releasing an update

Live since 1.3.1: https://chromewebstore.google.com/detail/fb-group-intake/olcbjhbjkllgjpeiblicogkgphjdoank
(item id `olcbjhbjkllgjpeiblicogkgphjdoank`, the extension's for good). 1.3.0 was rejected for "Keyword Spam" (see
the description note above).

Sign in with Google uses a **Chrome Extension** client in its own Google Cloud project, "FB Group Intake", made for
that item id (Sheets API on, scopes `drive.file` + `userinfo.email`, no logo so Google never reviews it). Its id is in
the git-ignored `extension.config.local.json` on the machine that builds the store package, never in the repository.

To release an update: push to `main`. The workflow ([docs/publishing.md](../docs/publishing.md)) gives it the next
minor version, builds the store's copy with that client (`GOOGLE_CLIENT_ID` in the repository's Production
environment), uploads it, submits it for review and makes the GitHub release, whose zip is built without the client
(a copy loaded unpacked has another id, so Google would refuse it; without one it offers "Your own sheet" instead).

If the store refuses the submission, the dashboard says why. A permission the store has no justification for yet (it
first asked for `identity`'s with 1.4.0) needs its text from the table above on the Privacy practices tab; then press
Submit for review there and re-run the failed job, which goes on to the GitHub release.

## A note on the name and icon

"FB", the logo's Facebook-blue "FB" box and the icon's blue "f" all point at Facebook. The store's reviewers, and
Meta's brand rules, sometimes object to a product name or icon that uses another company's mark. If a review asks for
a change, the usual accepted form is "Group Intake for Facebook" with an icon without the "f", and a logo without the
blue box: the name is in `src/manifest.json` and the options and popup pages' titles; the logo (the name in its box,
font Bricolage Grotesque from `src/fonts/`) is `src/options/wordmark.tsx` and the `.wordmark` rules in
`src/options/options.css`, and the promo tiles show it too; the badge is the blue circle and white path in
`src/images/mark.svg` (and the PNGs in `src/icons/` made from it).
