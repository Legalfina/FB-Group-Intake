# Adding a destination (an integration)

A destination is somewhere a person's row is saved: a CRM, an email tool, a database. Each one is a single file
in `src/destinations/` that fills in the `Destination` shape from [`destination.ts`](../src/destinations/destination.ts).

Before you start: many tools already work through **Any web address** (a webhook) with no code at all. A new
destination is worth writing when the tool needs more than one request, a sign-in, or a real "is this person
already there?" answer.

## A tool with an API key (the quick way)

Most email tools and CRMs are a single file. Copy `src/destinations/services/hubspot.ts` (the shortest) into a new
file and fill in its `Service`:

- `credentialFields`, `keyHelp` (where the owner makes the key, step by step) and `credentialProblem`;
- `listTargets` (its lists, audiences or forms; `[]` when it has none) and `listFields` (what values can go where);
- `addPerson`: look the person up first, and if the tool has them, **change nothing** about them (at most add them to
  the chosen list) and answer `alreadyThere`; otherwise create them and answer `added`. Throw `ServiceProblem` for
  anything the owner should see; `refusal()` turns the tool's error answer into words.

Then add its id to `ServiceId` (`src/shared/types.ts`), to `SERVICES` (`src/destinations/services/index.ts`), its
tile to `SERVICE_BRANDS` (`src/options/brands.ts`) and its one-line description to `SERVICE_LEADS`
(`src/options/destination-options.ts`). The settings card, the picker, Test and History come for free. Add its cases
to `test/services/services.test.ts`: a new person, someone already there (no write may change them), a refusal.

## Anything else: the five steps

1. **Describe its setup** in `src/shared/types.ts`: add an interface with `kind`, `id`, `isOn` and whatever the
   owner must enter (an API key, a list id), and add it to the `DestinationSetup` union.
2. **Write the destination** in `src/destinations/<name>.ts`:
   - `nameOf` – the name shown in messages and history.
   - `whatIsMissing` – what the owner still has to fill in, or `null`.
   - `sitesNeeded` – the site patterns it talks to (`https://api.example.com/*`). The browser asks the owner to
     allow them when they press Test. The extension has no blanket access to other sites.
   - `save` – save one person. It must be **safe to repeat** (answer `alreadyThere`, never write a second copy) and
     must **never throw**: return `failed('what the owner can do about it')`.
   - `test` – check the setup works. If the tool cannot be checked without writing, send the made-up `sample`
     person, never a real one.
3. **List it** in `src/destinations/index.ts`.
4. **Give it a page** in the options: a `<Name>Fields` component beside `web-address-fields.tsx`, drawn by
   `place-page.tsx`; an entry in `destination-options.ts` (the "Add a place" list) with its tile in `brands.ts`; and
   its connection details in `connectionDetails` (`destination-health.ts`), so a changed key or address shows as
   "not tested" again.
5. **Test it** in `test/destinations/`: what it sends, how it reads "already there", and that a refusal comes
   back as a failure with a useful message.

`web-address.ts` is the shortest complete example; `google-sheet.ts` shows a destination with two ways of reaching
it and a real duplicate answer (`alreadyThere`).

## Rules every destination follows

- **No secrets in the code.** Keys are typed by the owner and kept in their browser.
- **Keys go in headers, never in the address** (addresses end up in logs).
- **A failure is a failure.** If you are not sure the person was saved, return `failed`. The page then stops and
  approves nobody, which is what owners are promised.
- **Text the owner reads is plain.** Say what happened and what to do next.
