# Contributing

Thank you for helping. Three kinds of help are especially welcome:

1. **Facebook changed its page.** See [docs/reading-facebook.md](docs/reading-facebook.md).
2. **A new integration.** See [docs/adding-a-destination.md](docs/adding-a-destination.md).
3. **Facebook in your language.** Add the words on the Approve and Decline buttons to
   [`src/facebook/action-words.ts`](src/facebook/action-words.ts). One line each.

## Before you open a pull request

```sh
npm install
npm run check   # types, tests and a build: all three must pass
```

- **Never commit real people.** No page saved from Facebook, no screenshot with real names, no real email address,
  in code, tests, issues or pull requests. Test pages use made-up people (`test/fixtures/README.md`).
- **Never commit a secret.** No API key, token, password or private key. The project needs none. Keep
  `extension.config.json` empty: your own Google client id goes in the git-ignored `extension.config.local.json`.
- **Write code a newcomer can read.** Plain names, small functions, a comment where the reason is not obvious.
  Text the user sees is written in plain words too.
- **Add a test** for what you change. The promise users rely on is "nobody is approved unless they were saved
  everywhere": anything near it needs one.

## What will not be merged

Features that message, add as friends, scrape members who did not ask to join, or hide the extension from
Facebook. This tool does one honest thing: it saves the answers people gave an admin, then approves them.
