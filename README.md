# FB Group Intake

A free, open source Chrome extension by [Legalfina](https://www.legalfina.com).

**[Add it to Chrome from the Chrome Web Store →](https://chromewebstore.google.com/detail/fb-group-intake/olcbjhbjkllgjpeiblicogkgphjdoank)**

**[See it on Legalfina: what it does, how it works, and where to suggest an integration →](https://www.legalfina.com/en/tools/facebook-group-intake)**

When people ask to join your Facebook group, they answer your membership questions: their email address, what
they need, where they live. Copying those answers out by hand, one request at a time, does not last.
This extension saves them first, then approves the person, to any of these (or several at once):

| | Where | What it needs | Someone already there |
| --- | --- | --- | --- |
| Spreadsheets | **Google Sheets**, **Airtable** | Nothing (a small script in your sheet) / your own token | Not added again; rows never overwritten |
| Email marketing | **Mailchimp**, **MailerLite**, **Brevo**, **Kit**, **ActiveCampaign**, **GetResponse** | Your own API key | Never changed; at most added to the list you chose |
| CRMs | **HubSpot**, **HighLevel** | Your own token | Never changed; HighLevel adds your tags |
| Automation | **Zapier**, **Make**, **Task Plumber**, **n8n**, **Pabbly Connect**, **any web address** | Nothing (the webhook address) | Up to the receiving side |
| Team chat | **Slack**, **Discord**, **Google Chat**, **Microsoft Teams** | Nothing (the channel's webhook) | A message per person saved |

API keys are made in your own account, kept in your browser only, and sent only to that tool. Nothing of ours is
needed: no Legalfina account, no key from us.

A person is approved **only if every destination took them**. If anything fails, approving stops and the page says
why. Nobody is saved twice: you choose the column that tells people apart (the email address, unless you say
otherwise), and a sheet never gets a second row for the same address.

It is not affiliated with or endorsed by Meta. Facebook is a trademark of Meta Platforms, Inc.

## Using it

1. Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/fb-group-intake/olcbjhbjkllgjpeiblicogkgphjdoank), or load it yourself (see "Install it without the store"
   below).
2. Open your group on Facebook. The extension's window opens by itself and offers **Add this group** (or, once the
   group is added, **View Group Intake settings**). Opening the group's **Member requests** page adds it too, and
   lists its membership questions in the settings.
3. In the settings, choose what to save and where, and press **Test** on each destination.
4. Back on Facebook, press **Save & approve** on one person or **Save & approve all** in the banner at the bottom.

Optional: **Approve by itself** (with conditions such as "Email is filled in"), **Decline by itself**, and a
**practice run** that saves without approving so you can try a setup on real requests. If a save fails, the History
page has **Send again**, which retries only the destinations that didn't take the person.

## What it promises about your data

- **Nothing is overwritten.** In a sheet, a person is always a new row below the last one, and your own headings,
  column order, formulas and formatting stay as they are (a heading the sheet lacks is added after your last one).
  In an email tool or CRM, someone it already has is never changed: at most they are added to the list, group, form
  or tags you chose. Nobody who unsubscribed is signed up again.
- **Nobody is added twice.** The extension remembers who it saved, and every destination that can check is checked
  too, by email (or the column you chose).
- **Text people typed stays text.** An answer starting with `=` is never run as a formula.

Google Sheets can be reached two ways, compared in [docs/google-sheets.md](docs/google-sheets.md): "Your own
sheet" (a small script, any sheet, any browser) and "Sign in with Google" (one click, a new sheet, Google Chrome only).

## Sending people to your own server

The "Any web address" destination sends each person as a JSON object (or form fields) named after your columns:

```json
{ "Name": "Jordan Sample", "Email": "jordan@example.com", "Case type": "Child custody" }
```

Any answer in the 200s counts as saved; anything else stops the approving and shows your answer's `error` (or
`message`) to the person using the extension. The **Test** button sends one made-up person (`test@example.com`)
with the header `X-FB-Group-Intake-Test: 1`: if your server sees it, check everything and save nothing. Extra
headers (an `Authorization` key) are typed into the extension and kept in that browser only.

## Install it without the store

It takes about two minutes and no coding.

1. Download the newest `fb-group-intake-….zip` from the
   [Releases page](https://github.com/Legalfina/FB-Group-Intake/releases/latest) and unzip it.
2. In Chrome (or Edge, or Brave) open `chrome://extensions` and switch on **Developer mode** (top right).
3. Press **Load unpacked** and pick the unzipped folder.

Keep that folder where it is: the browser loads the extension from it. To update, download the new zip, replace the
folder's files and press the reload arrow on the extension's card.

A copy loaded this way has no **Sign in with Google**: Google's sign-in is tied to the store's copy. For Google Sheets
it offers "Your own sheet" instead, which works in any browser.

## Forking it, or running your own copy

Everything works in your own copy with nothing from Legalfina. The one exception is **Sign in with Google**, which
needs a Google sign-in client made for your copy's extension id: ten minutes in Google's console, free, no review.
Without one your copy still works, and offers "Your own sheet" instead. [docs/forking.md](docs/forking.md) walks
through it.

**Your own name and icon.** If you publish a copy (in the Chrome Web Store or anywhere else), give it your own name
and icon. "FB Group Intake", "Legalfina" and the Legalfina logo are not part of the MIT license, so a copy may not
use them, or look as if it were ours. [docs/forking.md](docs/forking.md) lists the files to change.

## Privacy

Your setup and the history of saved people stay in your browser. Answers go only to the destinations you set up;
nothing is ever sent to Legalfina. There are no ads, analytics or tracking. The full policy: [PRIVACY.md](PRIVACY.md).

## Run it from source

You need Node 20 or newer.

```sh
npm install
npm run build        # writes dist/
```

Then open `chrome://extensions`, switch on **Developer mode**, press **Load unpacked** and pick the `dist` folder.

```sh
npm run watch        # rebuild on every change (reload the extension to see it)
npm test             # unit tests
npm run check        # types + tests + build, what a pull request must pass
npm run zip          # the zip the Chrome Web Store takes
```

## Publishing a new version

Push to `main`. When the push changes the extension, a GitHub Actions workflow runs the checks, gives it the next
minor version (1.3.1 → 1.4.0 → 1.5.0), uploads it to the Chrome Web Store, submits it for review and makes the GitHub
release; there is no version to raise by hand. Pushes that change only docs are checked, not released. The one-time
setup (a Google Cloud service account, and its key in a GitHub environment only `main` can use) is in
[docs/publishing.md](docs/publishing.md).

## How it is built

| Folder | What lives there |
| --- | --- |
| `src/facebook/` | Reading Facebook's page: finding request cards, their answers and their buttons. No class names, no styles: see [docs/reading-facebook.md](docs/reading-facebook.md). |
| `src/destinations/` | One file per destination. Adding one is a small, self-contained job: [docs/adding-a-destination.md](docs/adding-a-destination.md). |
| `src/background/` | The background worker. Saves one person at a time to every destination and stops at the first failure. |
| `src/content/` | The script on Facebook: the banner, each card's button, the approving. |
| `src/options/`, `src/popup/` | The settings page and the toolbar popup. |
| `src/shared/` | The words everything shares (`types.ts`), columns, rules, storage. |
| `google-apps-script/` | The script for the "Your own sheet" way of reaching a Google Sheet. |
| `test/` | Tests, and made-up copies of Facebook's markup (`test/fixtures`). |

No secret of any kind lives in this repository, and none is needed to build or run it. A publisher's own (public)
Google client id and extension key go in a git-ignored `extension.config.local.json` ([docs/forking.md](docs/forking.md)).

## Facebook changed its page and it stopped working

That is the one thing this project expects to happen. Please [open an issue](https://github.com/Legalfina/FB-Group-Intake/issues/new/choose)
saying what you see. If you can code, [docs/reading-facebook.md](docs/reading-facebook.md) shows where to look and
how to add the new layout to the tests **without committing anyone's real name or email address**.

## Want another integration?

[Suggest it](https://www.legalfina.com/en/tools/facebook-group-intake#suggest), or build it:
[docs/adding-a-destination.md](docs/adding-a-destination.md). Pull requests are welcome, see
[CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). The names "FB Group Intake" and "Legalfina" and the Legalfina logo are Legalfina's and are not
covered by the license: a copy you publish needs its own name and icon.

Made by [Legalfina](https://www.legalfina.com/en/tools/facebook-group-intake).
