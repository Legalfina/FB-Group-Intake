# Privacy policy: Facebook Group Intake Tool

Last updated: December 12, 2026

The Facebook Group Intake Tool is a Chrome extension made by Legalfina. It helps the admins of a Facebook group
save the answers people give when they ask to join. This page says exactly what it does with that information.

## The short version

- The extension reads a member request **only on your group's Member requests page**, and only to save it where
  **you** told it to.
- Your setup and your history stay **in your browser**.
- It has **no ads, no analytics and no tracking**, and it sells nothing to anyone.

## What the extension reads

On a Facebook group's Member requests page (and on no other page), it reads what Facebook shows you there about
each person asking to join: their name, their profile link, their answers to your membership questions and the
short facts on their card. It does not read your messages, your feed, your friends, your password or anything on
any other site.

## Where that information goes

**To the destinations you set up, when you approve a person, and nowhere else:**

- **A Google Sheet through "Your own script" or "Sign in with Google":** straight from your browser to Google.
  Legalfina never sees it.
- **A Google Sheet through "Share a link":** Google only lets a signed-in account write to a sheet, so each row
  passes through a helper on Legalfina's servers on its way to your sheet. The helper writes the row and keeps
  nothing: no copy, no log of its contents.
- **A Legalfina Email Marketing list:** the person is added to the list you chose, in your Legalfina account,
  under [Legalfina's privacy policy](https://www.legalfina.com/en/privacy-policy).
- **Any web address:** straight from your browser to the address you typed.

## What is kept in your browser

- Your setup: your groups, columns, destinations and rules. Connection keys and web addresses you enter are stored
  in this browser only.
- A history of the people you saved, so the History page and the duplicate check work. You can switch the history
  off (only the value the duplicate check needs is then kept), clear it, or export it, at any time.
- If you use "Sign in with Google": the Google sign-in tokens, so you stay signed in. The permission is the
  narrowest that can write a sheet: the extension can only see and edit spreadsheets it made itself.

Removing the extension deletes all of it.

## Sign in with Google

Google's sign-in needs a secret that cannot live inside an open source extension, so the sign-in itself is
completed by a helper on Legalfina's servers, which passes the sign-in tokens to your browser and stores nothing.
After that, the extension talks to Google directly.

## Your responsibilities as a group admin

The people asking to join your group gave their answers to you. Saving them, and emailing those people, is your
decision and your responsibility: tell people in your membership questions what you will do with their answers,
and follow the email and privacy laws that apply to you.

## Permissions the extension asks for

| Permission | Why |
| --- | --- |
| facebook.com | To read member requests and press Approve on your group's Member requests page. |
| Storage | To keep your setup and history in this browser. |
| Identity | Only for "Sign in with Google". |
| Other sites, one at a time | Asked only when you add a destination, and only for that destination's site. |

## Changes and contact

Changes to this policy are published in this file, with the date above updated. Questions:
[support@legalfina.com](mailto:support@legalfina.com), or [open an issue](https://github.com/Legalfina/FB-Group-Intake/issues).
