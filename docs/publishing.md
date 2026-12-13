# Publishing a new version to the Chrome Web Store

The workflow in [`.github/workflows/check-and-publish.yml`](../.github/workflows/check-and-publish.yml) checks every
pull request and every push to `main`. Every push to `main` that **changes the extension** is also released, as the
next minor version:

1. it picks the version: the newest release tag with its middle number raised by one (`v1.3.1` → `1.4.0`, then
   `1.5.0`, …);
2. packs the store's copy with that version (and with the Google client, so it has Sign in with Google);
3. uploads it with the [Chrome Web Store API](https://developer.chrome.com/docs/webstore/using-api) (v2) and submits
   it for review;
4. makes the GitHub release `v<version>`, listing the commits since the last release, with the zip for loading the
   extension by hand.

## Releasing a version (every time)

Push or merge to `main`. That is all: there is no version to raise.

Watch the **Actions** tab. When it is green, the version is uploaded and waiting for review, and the release is on
GitHub. Review usually takes a few days (the Developer Dashboard shows how it is going); the store's users get the
update once it passes.

**What counts as a change to the extension:** anything in `src/`, `build.mjs`, `scripts/manifest.mjs`,
`package.json`, `package-lock.json` or `extension.config.json` (the list is `EXTENSION_FILES` in
[`scripts/next-version.mjs`](../scripts/next-version.mjs)). A push that changes only docs, store pictures or tests is
checked but not released: users would download an update with nothing new in it, and the store would review it all
the same.

**While a version is in review,** the store takes no new upload. A push in the meantime is checked, and its run says
the version is waiting; nothing is lost. Once a day the workflow runs by itself and sends whatever is waiting as soon
as the review is over, as one version with every change since the last release. To send it sooner, press
**Run workflow** in the Actions tab once the review is done.

If a run fails after the upload (say, while making the GitHub release), press **Run workflow**: the script sees that
the store already has the version and goes straight on to the release.

### How versions are numbered

- **The release tags are the record.** The workflow does not commit anything back to `main`; it builds with the
  version it picked, and the release's tag (`v1.4.0`) says which commit that was. The extension's Help page shows the
  version of the copy you are running.
- **`src/manifest.json`'s version is a floor.** Builds on your own computer show it as it is. Change it only to jump:
  set it to `2.0.0`, push, and that release is 2.0.0; the next is 2.1.0. A version at or below the newest release
  is ignored. (`package.json`'s version is not used for releases.)
- **Patch numbers** (1.4.1) are never picked by the workflow, but a floor like `1.4.1` works when you want one.

## Setting it up (once)

### 1. A service account for the Chrome Web Store API

In the [Google Cloud console](https://console.cloud.google.com/), in a project of your own (the one with the Sign in
with Google client is fine):

1. **APIs & Services → Library:** search for **Chrome Web Store API** and enable it.
2. **IAM & Admin → Service accounts → Create service account.** Any name ("chrome-web-store-publisher"). It needs no
   roles or permissions in Google Cloud.
3. Open the new service account → **Keys → Add key → Create new key → JSON**. A file downloads: that is the key.
   Keep it private and delete your downloaded copy once it is in GitHub (step 3).

If your organization does not allow key files, see "Without a key file" below.

### 2. Let the service account publish

In the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/):

1. **Account:** add the service account's email (`…@….iam.gserviceaccount.com`). A publisher can have only one.
2. **Publisher → Settings:** copy the **publisher ID**.
3. The **item ID** is the 32 letters in the store's address. FB Group Intake's is
   `olcbjhbjkllgjpeiblicogkgphjdoank`.

The developer account needs 2-step verification switched on, as for publishing by hand.

### 3. Tell GitHub

Everything goes in one environment, locked to `main`. In the repository: **Settings → Environments**, open
**Production** (or make it with **New environment**).

1. Under **Deployment branches and tags**, choose **Selected branches and tags** and add the rule `main`.
2. Under **Environment secrets**, add `CWS_SERVICE_ACCOUNT_JSON`: the whole JSON key file from step 1. Paste it as
   one line (`jq -c . key.json` prints it so): GitHub hides each line of a secret in the logs, and a key file pasted
   as it is has lines that are just `{` and `}`, so every brace in the log turns into `***`.
3. Under **Environment variables**, add these (none of them is secret: the item ID is in the store's address, and
   the Google client is inside every copy of the extension):

| Name | Value |
| --- | --- |
| `CWS_PUBLISHER_ID` | The publisher ID from step 2. |
| `CWS_EXTENSION_ID` | The item ID: `olcbjhbjkllgjpeiblicogkgphjdoank`. |
| `GOOGLE_CLIENT_ID` | The Sign in with Google client id (`….apps.googleusercontent.com`), the same one in your `extension.config.local.json`. |
| `CWS_PUBLISH_TYPE` | Optional. `STAGED_PUBLISH` to press Publish yourself in the dashboard after review passes. Unset = live as soon as it passes. |

**Why an environment, and not repository secrets:** a repository secret reaches a workflow on any branch, and anyone
who can push a branch can change the workflow on it to send the key elsewhere. The environment's secret reaches only
the publish job, and with the `main` rule from step 1 only in runs for `main`, which GitHub checks itself, whatever a
branch's copy of the workflow says. Without that rule, any branch can still use the environment. Pull requests from
forks get no secrets at all.

Until the key, `CWS_PUBLISHER_ID` and `CWS_EXTENSION_ID` are all set, the workflow only checks and says it did not
publish, so forks are never broken by it. Once they are set, it refuses to publish without `GOOGLE_CLIENT_ID`: a
store build without it would take Sign in with Google away from everyone who updates. A copy that has no Google
client at all sets the variable `PUBLISH_WITHOUT_GOOGLE_SIGN_IN` to `true` instead.

**Pushing to `main` is the one way in.** Whoever can push to `main` can publish, and could change the workflow to
read the key. While you are the only one who can push, that is just you. Before giving others write access, add a
rule for `main` (**Settings → Rules → Rulesets**) that requires a pull request, with yourself allowed to bypass it,
so their changes reach `main` only after you have read them.

**Why no `MANIFEST_KEY`:** the key only pins the extension's id for copies loaded by hand (so the Google client
recognizes them). The store gives the item its own id, so the store's copy needs no key, and the workflow leaves it
out.

### Without a key file

Some Google Cloud organizations do not allow service account keys. The script also takes a ready access token in
`CWS_ACCESS_TOKEN`. Set up [Workload Identity Federation](https://github.com/google-github-actions/auth)
for the repository, add a `google-github-actions/auth` step before the upload with `workload_identity_provider`,
`service_account`, `token_format: access_token` and
`access_token_scopes: https://www.googleapis.com/auth/chromewebstore`, and pass its `access_token` output to the
upload step as `CWS_ACCESS_TOKEN`. The service account still has to be added in the Developer Dashboard (step 2).

## Good to know

- **Visibility changed by hand:** the API always publishes with the item's current visibility. After you change it
  (public, unlisted, private) in the dashboard, publish once by hand with the new visibility before the API can
  publish again.
- **A version still in review, or staged:** the workflow does not upload while the store is reviewing an earlier
  version, or holding one for you to press Publish (`STAGED_PUBLISH`). Changes made meanwhile go out in the next
  version once that is over (the daily run, or **Run workflow**). To replace the version in review with the newer
  code instead, cancel its submission in the dashboard, then press **Run workflow**.
- **Trying the scripts by hand:** `node scripts/next-version.mjs` prints the version the next release would get.
  `EXTENSION_VERSION=1.4.0 npm run zip`, then `node scripts/publish-to-store.mjs fb-group-intake-1.4.0.zip 1.4.0`
  with the same values set as environment variables, uploads it. It prints each step and never prints the key or the
  token.
- **A fork publishing its own copy** sets its own item and publisher IDs, and changes the release title in the
  workflow ("FB Group Intake …") along with its name and icon ([forking.md](forking.md)).
