// The Google Sheet card: the owner picks one of two ways to reach their sheet, and the card walks them through it.
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import appsScriptCode from '../../google-apps-script/Code.gs';
import { GOOGLE_SIGN_IN_SITES, signedInEmail, signInAvailability, signInWithGoogle, signOutOfGoogle, whySignInIsMissing } from '../destinations/google-sheet/google-account';
import { makeNewSheet } from '../destinations/google-sheet/signed-in';
import type { GoogleSheetMethod, GoogleSheetSetup, GroupSetup, Settings } from '../shared/types';
import { Copy, CopyCheck, ExternalLink, FileCode, LogIn } from 'lucide-preact';
import { BusyButton, Field, Footnote, HowTo, TextBox } from './controls';
import type { ChangeDestination } from './place-page';
import { SHEETS_GUIDE_ADDRESS } from './links';

interface FieldsProps {
  group: GroupSetup;
  settings: Settings;
  setup: GoogleSheetSetup;
  change: ChangeDestination<GoogleSheetSetup>;
}

const METHODS: { value: GoogleSheetMethod; title: string; tag: string; lead: string; icon: typeof FileCode }[] = [
  { value: 'appsScript', title: 'Your own sheet', tag: 'Any sheet', lead: 'Paste a small script into a sheet you have.', icon: FileCode },
  { value: 'signIn', title: 'Sign in with Google', tag: 'Chrome only', lead: 'Makes a new, private sheet in your Drive.', icon: LogIn }
];

function SignInSteps({ group, setup, change }: FieldsProps): JSX.Element {
  const availability = signInAvailability();
  // undefined = still asking Chrome; null = nobody signed in.
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (availability === 'ready') {
      void signedInEmail().then(setEmail);
    }
  }, [availability]);

  if (availability !== 'ready') {
    return <p class="notice">{whySignInIsMissing(availability)}</p>;
  }

  const signIn = async (): Promise<void> => {
    setProblem('');
    // Asked first, straight from the click: the browser only shows its permission prompt in answer to one.
    const isAllowed = await chrome.permissions.request({ origins: GOOGLE_SIGN_IN_SITES }).catch(() => false);
    if (!isAllowed) {
      setProblem('The browser was not allowed to reach Google Sheets. Press the button again and choose Allow.');
      return;
    }
    try {
      setEmail(await signInWithGoogle());
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };

  const signOut = async (): Promise<void> => {
    await signOutOfGoogle();
    setEmail(null);
  };

  const makeSheet = async (): Promise<void> => {
    setProblem('');
    const made = await makeNewSheet(`${group.groupName}: member requests`);
    if ('problem' in made) {
      setProblem(made.problem);
      return;
    }
    change(stored => (stored.sheetAddress = made.sheetAddress));
  };

  if (email === undefined) {
    return <p class="hint">Checking whether you are signed in…</p>;
  }

  if (email === null) {
    return (
      <>
        <p class="hint">
          It can only see the sheets it makes itself, never the rest of your Drive. Chrome uses the Google account this browser is signed in
          with.
        </p>
        <BusyButton label="Sign in with Google" busyLabel="Waiting for Google…" look="primary" onClick={signIn} />
        {problem ? <p class="test-result is-bad">{problem}</p> : null}
      </>
    );
  }

  return (
    <>
      <p>
        Signed in as <strong>{email}</strong>.{' '}
        <button type="button" class="link-button" onClick={() => void signOut()}>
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

  const hasAddress = setup.scriptAddress.trim().length > 0;
  return (
    <>
      <HowTo title="How to connect your sheet (2 minutes)" isOpenAtFirst={!hasAddress}>
      <ol class="steps">
        <li>
          Open your Google Sheet, then <strong>Extensions → Apps Script</strong>.
        </li>
        <li>
          Delete what is there and paste our script:{' '}
          <button type="button" class="button is-quiet is-small" onClick={() => void copyScript()}>
            {wasCopied ? <CopyCheck size={15} strokeWidth={2.25} aria-hidden="true" /> : <Copy size={15} strokeWidth={2.25} aria-hidden="true" />}
            {wasCopied ? 'Copied' : 'Copy the script'}
          </button>
        </li>
        <li>
          Press <strong>Deploy → New deployment</strong>, choose <strong>Web app</strong>, set "Execute as" to <strong>Me</strong> and "Who
          has access" to <strong>Anyone</strong>, then Deploy and allow it.
        </li>
        <li>Copy the web app address it shows, paste it below and press Test.</li>
      </ol>
      <a class="link-button with-icon" href={SHEETS_GUIDE_ADDRESS} target="_blank" rel="noreferrer">
        Steps with pictures
        <ExternalLink size={14} strokeWidth={2.25} aria-hidden="true" />
      </a>
      </HowTo>
      <Field label="Web app address" hint="Ends with /exec. Keep it to yourself: it lets its holder add rows to this sheet.">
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
            <method.icon size={20} strokeWidth={2} class="method-icon" aria-hidden="true" />
            <span class="method-words">
              <span class="method-title">
                {method.title} <span class="method-tag">{method.tag}</span>
              </span>
              <span class="hint">{method.lead}</span>
            </span>
          </label>
        ))}
      </div>

      {setup.method === 'signIn' ? <SignInSteps {...props} /> : null}
      {setup.method === 'appsScript' ? <AppsScriptSteps {...props} /> : null}

      <Field label="Tab (optional)" hint="Empty means the first tab.">
        <TextBox value={setup.tabName} placeholder="Sheet1" onChange={tabName => change(stored => (stored.tabName = tabName.trim()))} />
      </Field>
      <Footnote>
        Each person is a new row below the last. Rows, headings and formulas already there are never changed, and nobody is added twice.
      </Footnote>
    </>
  );
}
