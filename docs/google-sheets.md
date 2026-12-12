# Connecting a Google Sheet

There are three ways. All of them write one row per person under headings named after your columns, never move
or delete your own columns, and never add a person whose duplicate check value is already in the sheet.

| | Share a link | Sign in with Google | Your own script |
| --- | --- | --- | --- |
| Setup | Share the sheet, paste its link | One click | About 3 minutes |
| Which sheet | Any sheet you can share | A new sheet the extension makes | Any sheet you own |
| Who handles the rows | A helper on Legalfina's servers passes each row to Google and keeps nothing | Your browser talks to Google directly | Your browser talks to your own script |
| Sheet sharing | Anyone with the link can edit (or share it only with the helper's Google address, shown in the settings) | Stays private | Stays private |

## Share a link

1. Open your sheet and press **Share**.
2. Under **General access** choose **Anyone with the link** and set the role to **Editor**. (Or keep it restricted
   and add the helper's Google address, shown in the extension's settings, as an Editor.)
3. Copy the link, paste it into the extension and press **Test**.

Anyone who has an "anyone with the link can edit" link can change the sheet, so keep the link to yourself.

## Sign in with Google

1. In the extension's settings, choose **Sign in with Google** on the Google Sheet card and sign in.
2. Press **Make a new sheet**.

The permission asked of Google only covers spreadsheets the extension made itself. It cannot see the rest of your
Drive, which is also why it cannot write to a sheet you made by hand: use one of the other two ways for that.

## Your own script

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
