# Privacy policy: FB Group Intake

Last updated: December 13, 2026 (version 1.3)

FB Group Intake is a Chrome extension made by Legalfina. It helps the admins of a Facebook group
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

On a Facebook group's other pages, it looks only at the page's address and title, to tell which group it is, so
its window can open there and offer to add the group. It keeps nothing from them unless you add the group: then
it keeps the group's name and address with your setup.

## Where that information goes

**To the destinations you set up, when you approve a person, and nowhere else:**

- **A Google Sheet through "Your own sheet":** straight from your browser to the script in your own sheet.
- **A Google Sheet through "Sign in with Google":** straight from your browser to Google, with your own sign-in,
  which Chrome itself handles.
- **An email tool, CRM or Airtable** (Mailchimp, MailerLite, Brevo, Kit, ActiveCampaign, GetResponse, HubSpot,
  HighLevel, Airtable): straight from your browser to that tool, with the API key you made in your own account.
- **A team chat** (Slack, Discord, Google Chat, Microsoft Teams): a message straight from your browser to the
  channel's webhook address you pasted.
- **Any web address** (including Zapier, Make, Task Plumber, n8n and Pabbly Connect): straight from your browser to
  the address you typed.

Legalfina never receives a person's answers through the extension.

## What is kept in your browser

- Your setup: your groups, columns, destinations and rules. API keys, webhook addresses and any headers you enter are
  stored in this browser only, and each is sent only to the tool it belongs to.
- A history of the people you saved, so the History page and the duplicate check work. You can switch the history
  off (only the value the duplicate check needs is then kept), clear it, or export it, at any time.
- If you use "Sign in with Google": Chrome keeps the sign-in, as it does for any extension using it.

Removing the extension deletes all of it.

## Sign in with Google

Sign in with Google uses Chrome's own sign-in for extensions: Chrome signs you in with your browser's Google account
and keeps the sign-in fresh. No server of Legalfina's (or anyone else's) is involved. The extension asks Google for
the narrowest permission that can write a sheet: it can see and edit only the spreadsheets it made itself, and your
email address, to show who is signed in. "Sign out" on the settings page withdraws the permission at Google.

## Your responsibilities as a group admin

The people asking to join your group gave their answers to you. Saving them, and emailing those people, is your
decision and your responsibility: tell people in your membership questions what you will do with their answers,
and follow the email and privacy laws that apply to you.

## Permissions the extension asks for

| Permission | Why |
| --- | --- |
| facebook.com | To read member requests and press Approve on your group's Member requests page, and to tell which group a Facebook tab shows, so the extension's window can offer to add it. |
| Storage | To keep your setup and history in this browser. |
| Identity | Only for "Sign in with Google" (Chrome's own sign-in for extensions). |
| Other sites, one at a time | Asked only when you add a destination, and only for that destination's site. |

## Changes and contact

Changes to this policy are published in this file, with the date above updated. Questions:
[support@legalfina.com](mailto:support@legalfina.com), or [open an issue](https://github.com/Legalfina/FB-Group-Intake/issues).
