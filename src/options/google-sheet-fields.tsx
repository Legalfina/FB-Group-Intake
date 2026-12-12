// The Google Sheet card: the owner picks one of two ways to reach their sheet, and the card walks them through it.
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import appsScriptCode from '../../google-apps-script/Code.gs';
import { googleSignInSites, loadGoogleAccount, signInWithGoogle, signOutOfGoogle, type GoogleAccount } from '../destinations/google-sheet/google-account';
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
  { value: 'appsScript', title: 'Your own sheet', tag: 'Any sheet', lead: 'Paste a small script into a sheet you already have. Nothing passes through anyone else.' },
  { value: 'signIn', title: 'Sign in with Google', tag: 'One click', lead: 'The extension makes a new, private sheet in your Google Drive.' }
];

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
    const isAllowed = await chrome.permissions.request({ origins: googleSignInSites(settings) }).catch(() => false);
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

      {setup.method === 'signIn' ? <SignInSteps {...props} /> : null}
      {setup.method === 'appsScript' ? <AppsScriptSteps {...props} /> : null}

      <Field label="Tab (optional)" hint="The name of the tab inside the spreadsheet. Empty means the first tab.">
        <TextBox value={setup.tabName} placeholder="Sheet1" onChange={tabName => change(stored => (stored.tabName = tabName.trim()))} />
      </Field>
      <p class="hint">
        Each person is a new row below the last one: rows, headings and formulas already in the sheet are never changed. A person whose
        duplicate check value is already in the sheet is not added again.
      </p>
    </>
  );
}
