// The Google Sheet card: the owner picks one of three ways to reach their sheet, and the card walks them through it.
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import appsScriptCode from '../../google-apps-script/Code.gs';
import { googleSignInSites, loadGoogleAccount, signInWithGoogle, signOutOfGoogle, type GoogleAccount } from '../destinations/google-sheet/google-account';
import { helperGoogleAddress, shareLinkSites } from '../destinations/google-sheet/share-link';
import { makeNewSheet } from '../destinations/google-sheet/signed-in';
import { onStorageChange } from '../shared/storage';
import type { GoogleSheetMethod, GoogleSheetSetup, GroupSetup, Settings } from '../shared/types';
import { BusyButton, Field, TextBox } from './controls';
import type { ChangeDestination } from './destinations-section';
import { SHEETS_GUIDE_ADDRESS } from './links';

interface FieldsProps {
  group: GroupSetup;
  settings: Settings;
  setup: GoogleSheetSetup;
  change: ChangeDestination<GoogleSheetSetup>;
}

const METHODS: { value: GoogleSheetMethod; title: string; tag: string; lead: string }[] = [
  { value: 'shareLink', title: 'Share a link', tag: 'Quickest', lead: 'Share your sheet as an editor link and paste it here.' },
  { value: 'signIn', title: 'Sign in with Google', tag: 'One click', lead: 'We make a new, private sheet in your Google Drive.' },
  { value: 'appsScript', title: 'Your own script', tag: 'Most private', lead: 'Paste a small script into your sheet. Nothing passes through anyone else.' }
];

function SheetLinkField({ setup, change }: Pick<FieldsProps, 'setup' | 'change'>): JSX.Element {
  return (
    <Field label="Your sheet's link">
      <TextBox
        value={setup.sheetAddress}
        kind="url"
        isWide
        placeholder="https://docs.google.com/spreadsheets/d/…"
        onChange={sheetAddress => change(stored => (stored.sheetAddress = sheetAddress.trim()))}
      />
    </Field>
  );
}

function ShareLinkSteps({ settings, setup, change }: FieldsProps): JSX.Element {
  const [shareWith, setShareWith] = useState('');

  // The helper's own Google address, for owners who would rather share with it than with everyone holding the link.
  // It can only be asked once the browser may reach the helper, which the first Test grants.
  useEffect(() => {
    const ask = async (): Promise<void> => {
      const mayReachHelper = await chrome.permissions.contains({ origins: shareLinkSites(settings) });
      if (mayReachHelper) {
        setShareWith(await helperGoogleAddress(settings));
      }
    };
    void ask();
  }, [settings.helperSiteAddress]);

  return (
    <>
      <ol class="steps">
        <li>
          Open your Google Sheet and press <strong>Share</strong>.
        </li>
        <li>
          Under General access choose <strong>Anyone with the link</strong> and set it to <strong>Editor</strong>
          {shareWith ? (
            <>
              . Or keep it restricted and add <code>{shareWith}</code> as an Editor
            </>
          ) : null}
          .
        </li>
        <li>Copy the link, paste it below and press Test.</li>
      </ol>
      <SheetLinkField setup={setup} change={change} />
      <p class="hint">
        Google only lets a signed-in account write to a sheet, so each row is passed to your sheet by a small helper on Legalfina's site,
        which keeps nothing. If you would rather nothing passes through us, use "Your own script".
      </p>
    </>
  );
}

function SignInSteps({ group, settings, setup, change }: FieldsProps): JSX.Element {
  const [account, setAccount] = useState<GoogleAccount | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    const read = async (): Promise<void> => setAccount(await loadGoogleAccount());
    void read();
    return onStorageChange(() => void read());
  }, []);

  const signIn = async (): Promise<void> => {
    setProblem('');
    // Asked first, straight from the click: the browser only shows its permission prompt in answer to one.
    const isAllowed = await chrome.permissions.request({ origins: googleSignInSites(settings) });
    if (!isAllowed) {
      setProblem('The browser was not allowed to reach Google Sheets. Press the button again and choose Allow.');
      return;
    }
    try {
      setAccount(await signInWithGoogle(settings));
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };

  const makeSheet = async (): Promise<void> => {
    setProblem('');
    const made = await makeNewSheet(`${group.groupName}: member requests`, settings);
    if ('problem' in made) {
      setProblem(made.problem);
      return;
    }
    change(stored => (stored.sheetAddress = made.sheetAddress));
  };

  if (!account) {
    return (
      <>
        <p>
          Sign in and the extension makes a new sheet in your Google Drive. It can only see and edit the sheets it made itself, never the
          rest of your Drive.
        </p>
        <BusyButton label="Sign in with Google" busyLabel="Waiting for Google…" look="primary" onClick={signIn} />
        {problem ? <p class="test-result is-bad">{problem}</p> : null}
      </>
    );
  }

  return (
    <>
      <p>
        Signed in as <strong>{account.email || 'your Google account'}</strong>.{' '}
        <button type="button" class="link-button" onClick={() => void signOutOfGoogle()}>
          Sign out
        </button>
      </p>
      {setup.sheetAddress ? (
        <p>
          People are saved to{' '}
          <a href={setup.sheetAddress} target="_blank" rel="noreferrer">
            your sheet
          </a>
          . <BusyButton label="Make another new sheet" busyLabel="Making it…" onClick={makeSheet} />
        </p>
      ) : (
        <BusyButton label="Make a new sheet" busyLabel="Making it…" look="primary" onClick={makeSheet} />
      )}
      {problem ? <p class="test-result is-bad">{problem}</p> : null}
    </>
  );
}

function AppsScriptSteps({ setup, change }: FieldsProps): JSX.Element {
  const [wasCopied, setWasCopied] = useState(false);

  const copyScript = async (): Promise<void> => {
    await navigator.clipboard.writeText(appsScriptCode);
    setWasCopied(true);
  };

  return (
    <>
      <ol class="steps">
        <li>
          Open your Google Sheet, then <strong>Extensions → Apps Script</strong>.
        </li>
        <li>
          Delete what is there and paste our script:{' '}
          <button type="button" class="button is-quiet" onClick={() => void copyScript()}>
            {wasCopied ? 'Copied' : 'Copy the script'}
          </button>
        </li>
        <li>
          Press <strong>Deploy → New deployment</strong>, choose <strong>Web app</strong>, set "Execute as" to <strong>Me</strong> and "Who
          has access" to <strong>Anyone</strong>, then Deploy and allow it.
        </li>
        <li>Copy the web app address it shows, paste it below and press Test.</li>
      </ol>
      <Field
        label="Web app address"
        hint={
          <>
            It starts with https://script.google.com/macros/s/ and ends with /exec. Keep it to yourself: it lets its holder add rows to this
            sheet.{' '}
            <a href={SHEETS_GUIDE_ADDRESS} target="_blank" rel="noreferrer">
              Steps with pictures
            </a>
          </>
        }
      >
        <TextBox
          value={setup.scriptAddress}
          kind="url"
          isWide
          placeholder="https://script.google.com/macros/s/…/exec"
          onChange={scriptAddress => change(stored => (stored.scriptAddress = scriptAddress.trim()))}
        />
      </Field>
    </>
  );
}

export function GoogleSheetFields(props: FieldsProps): JSX.Element {
  const { setup, change } = props;
  return (
    <>
      <div class="method-grid" role="radiogroup" aria-label="How to reach your sheet">
        {METHODS.map(method => (
          <label key={method.value} class={setup.method === method.value ? 'method is-chosen' : 'method'}>
            <input
              type="radio"
              name={`method-${setup.id}`}
              checked={setup.method === method.value}
              onChange={() => change(stored => (stored.method = method.value))}
            />
            <span class="method-title">
              {method.title} <span class="method-tag">{method.tag}</span>
            </span>
            <span class="hint">{method.lead}</span>
          </label>
        ))}
      </div>

      {setup.method === 'shareLink' ? <ShareLinkSteps {...props} /> : null}
      {setup.method === 'signIn' ? <SignInSteps {...props} /> : null}
      {setup.method === 'appsScript' ? <AppsScriptSteps {...props} /> : null}

      <Field label="Tab (optional)" hint="The name of the tab inside the spreadsheet. Empty means the first tab.">
        <TextBox value={setup.tabName} placeholder="Sheet1" onChange={tabName => change(stored => (stored.tabName = tabName.trim()))} />
      </Field>
      <p class="hint">
        The first row holds the column names. Columns you add or move in the sheet are left alone; a person whose duplicate check value is
        already in the sheet is not added again.
      </p>
    </>
  );
}
