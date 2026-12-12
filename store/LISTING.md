# Chrome Web Store listing

Everything to paste into the Chrome Web Store developer dashboard. The zip to upload is made by `npm run zip`.

## Store listing

**Name** (from the manifest): FB Group Intake

**Summary** (132 characters at most):

> Save Facebook group join answers to Google Sheets, Mailchimp, HubSpot, Slack and more, then approve. Free and open source.

**Category:** Workflow & Planning (under Productivity)

**Language:** English

**Description:**

```
When people ask to join your Facebook group, they answer your membership questions: their email address, what they need, where they live. FB Group Intake saves those answers for you, then approves the person.

Made for group admins and moderators who are tired of copying answers into a spreadsheet by hand.

WHERE THE ANSWERS GO
• Spreadsheets: Google Sheets, Airtable
• Email marketing: Mailchimp, MailerLite, Brevo, Kit, ActiveCampaign, GetResponse
• CRMs: HubSpot, HighLevel
• Automation: Zapier, Make, n8n, Pabbly Connect, or any web address
• Team chat: a message in Slack, Discord, Google Chat or Microsoft Teams
• Or several at once. API keys are your own, kept in your browser.

HOW IT WORKS
1. Open your group's Member requests page. Your questions show up in the settings by themselves.
2. Choose what to save and where, and press Test.
3. Press "Save & approve" on one person, or "Save & approve all".

WHAT IT PROMISES
• Saved first, approved second. A person is approved only if every destination took them. If one fails, approving stops and the page says why.
• No duplicates. Pick the column that tells people apart (usually the email address) and nobody is saved twice.
• Never overwrites. Rows already in your sheet stay as they are, and someone your email tool or CRM already has is never changed.
• Send again: a failed save can be retried from History, to just the destinations that didn't take the person.
• Approve by itself, on conditions you set, such as "Email is filled in". Optional.
• A practice run that saves without approving, so you can try your setup on real requests.

PRIVATE BY DESIGN
• Your setup and history stay in your browser. No account.
• Answers go only to the places you chose.
• No ads, no analytics, no tracking.

FREE AND OPEN SOURCE
There is no paid plan. The code is public under the MIT license, so anyone can check what it does or add an integration:
https://github.com/Legalfina/FB-Group-Intake

Made by Legalfina. Not affiliated with or endorsed by Meta. Facebook is a trademark of Meta Platforms, Inc.
```

**Images** (in this folder):

| Store field | File |
| --- | --- |
| Store icon, 128x128 | `../src/icons/icon-128.png` |
| Screenshots, 1280x800 | `screenshots/1-what-to-save.png` … `5-history.png` |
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
| Host permission `https://*.facebook.com/*` | The extension reads member requests on the user's group's Member requests page and presses Approve there. It acts on that page only. |
| `storage` | Keeps the user's setup (groups, columns, destinations, rules) and the history of saved people in the browser. |
| `identity` | Only for the optional "Sign in with Google" (Chrome's own sign-in for extensions), which lets the extension write to a Google Sheet it made in the user's Drive. Scopes: `drive.file` (only files it made) and `userinfo.email` (to show who is signed in). |
| Optional host permissions `https://*/*`, `http://localhost/*`, `http://127.0.0.1/*` | Nothing is granted at install. When the user adds a destination (their Google Apps Script, their CRM's webhook, a server on their own computer), the extension asks for that one site, at that moment, so it can send the row there. |

**Remote code:** No. All code is in the package. Nothing is minified.

**Data usage** (tick these, and nothing else):

- Personally identifiable information: yes (names and email addresses of people asking to join the user's group, read from the page and sent to the user's own destinations)
- Website content: yes (the member requests the user sees)

Certify all three statements: the data is not sold, is not used for purposes unrelated to the single purpose, and is not used for creditworthiness or lending.

**Privacy policy URL:** https://github.com/Legalfina/FB-Group-Intake/blob/main/PRIVACY.md

## After the first upload: switch on Sign in with Google

The package built from the repository has no Google client, so the first upload offers "Your own sheet" only.

1. The store gives the extension its id and public key (Package tab → View public key).
2. In Legalfina's Google Cloud project, make a client of type **Chrome Extension** for that id, with the Sheets API
   enabled and the scopes `drive.file` + `userinfo.email` on the consent screen ([docs/forking.md](../docs/forking.md)
   step 2).
3. On the machine that builds the store package, create the git-ignored `extension.config.local.json` with
   `googleClientId` and `manifestKey`, bump the version, `npm run zip`, and upload the new package.
4. Put the listing's address in Legalfina's `CHROME_WEB_STORE_URL`
   (`AngularApp/app/modules/tools/facebook-group-intake/group-intake-page.ts`): the tool page's button then reads
   "Add to Chrome".

## A note on the name and icon

"FB" and the icon's blue "f" both point at Facebook. The store's reviewers, and Meta's brand rules, sometimes object
to a product name or icon that uses another company's mark. If a review asks for a change, the usual accepted form
is "Group Intake for Facebook" with an icon without the "f": the name is in `src/manifest.json`, the options and
popup pages and their titles; the badge is the blue circle and white path in `src/images/mark.svg` (and the PNGs in
`src/icons/` made from it).
