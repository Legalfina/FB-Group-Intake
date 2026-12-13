# Connecting a Google Sheet

There are two ways. Both write one row per person under headings named after your columns, and both promise the
same about your sheet:

- a person is always a **new row** after the last one; no row already there is ever written over;
- your own headings, column order, formulas and formatting are left alone; a heading the sheet lacks is added after
  your last one (only a brand-new, empty tab gets its heading row made bold and frozen);
- nobody whose email (or the column you chose for duplicates) is already in the sheet is added again;
- text people typed is saved as text, never run as a formula.

| | Your own sheet | Sign in with Google |
| --- | --- | --- |
| Which sheet | Any sheet you own | A new sheet the extension makes |
| Setup | About 3 minutes, once per sheet | One click |
| Browsers | Any (Chrome, Edge, Brave…) | Google Chrome only |
| Who handles the rows | Your browser talks to the script in your own sheet | Your browser talks to Google directly |
| Sheet sharing | Stays private | Stays private |

## Your own sheet (Apps Script)

1. Open your sheet, then **Extensions → Apps Script**.
2. Delete what is there and paste the script. The settings page has a **Copy the script** button; the file is
   [`google-apps-script/Code.gs`](../google-apps-script/Code.gs).
3. Press **Deploy → New deployment**. Choose the type **Web app**. Set **Execute as** to **Me** and **Who has
   access** to **Anyone**. Press **Deploy**.
4. Google asks you to allow the script to edit your spreadsheets. It warns that the app is not verified, because
   it is your own script: choose **Advanced**, then **Go to (your project)**, then **Allow**.
5. Copy the **Web app** address (it ends in `/exec`), paste it into the extension and press **Test**.

"Anyone" means anyone who has the web app address can add a row, and nothing else. Keep the address to yourself.
If you change the script later, deploy a **new version** (Deploy → Manage deployments → edit) for it to take effect.

## Sign in with Google

1. In the extension's settings, choose **Sign in with Google** on the Google Sheet card and sign in. Chrome uses the
   Google account the browser is signed in with.
2. Press **Make a new sheet**.

It uses Chrome's own sign-in for extensions, which Edge, Brave and other Chromium browsers don't have: there, use
"Your own sheet". A copy of the extension you built yourself needs its own Google client first
([forking.md](forking.md)).

### Why only a sheet the extension makes?

Google sorts what an app may ask for into tiers. "See and edit only the files this app made" (`drive.file`) is open
to any app. "See and edit all your spreadsheets" is a sensitive permission: an app may only ask the public for it
after Google has reviewed and verified it, and until then Google shows everyone a warning and caps it at 100 people.
The extension asks for the narrow one, so it works for everyone today and can never see the rest of your Drive.

To use a sheet you already have, choose **Your own sheet** instead.

## Don't rename headings in the sheet

The extension finds its columns by their headings. If you rename one in the sheet, the next person gets a new
column under the old name. Rename the column in the extension instead (the group's "Answers to save" page); the sheet then
gets a new column under the new name, and the earlier rows stay under the old heading.
