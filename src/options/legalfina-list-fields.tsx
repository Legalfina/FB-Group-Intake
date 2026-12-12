import type { JSX } from 'preact';
import type { LegalfinaListSetup } from '../shared/types';
import { Field, TextBox } from './controls';
import type { ChangeDestination } from './destinations-section';
import { LEGALFINA_LISTS_GUIDE_ADDRESS } from './links';

export function LegalfinaListFields(props: { setup: LegalfinaListSetup; change: ChangeDestination<LegalfinaListSetup> }): JSX.Element {
  const { setup, change } = props;
  return (
    <>
      <ol class="steps">
        <li>In Legalfina, open Email Marketing → Lists and open the list people should join.</li>
        <li>Press "Connect an app", then copy the connection key it gives you.</li>
        <li>Paste the key below and press Test.</li>
      </ol>
      <Field
        label="Connection key"
        hint={
          <>
            The key names one list and can only add people to it.{' '}
            <a href={LEGALFINA_LISTS_GUIDE_ADDRESS} target="_blank" rel="noreferrer">
              Where do I find it?
            </a>
          </>
        }
      >
        <TextBox
          value={setup.connectionKey}
          kind="password"
          isWide
          placeholder="Paste the key here"
          onChange={connectionKey =>
            change(stored => {
              stored.connectionKey = connectionKey.trim();
              // A new key may belong to another list: the old list's name is forgotten until the next test.
              stored.listName = undefined;
            })
          }
        />
      </Field>
      <Field label="Your Legalfina site" hint="Leave this as it is unless your firm has its own Legalfina address (yourfirm.legalfina.com).">
        <TextBox value={setup.siteAddress} kind="url" isWide onChange={siteAddress => change(stored => (stored.siteAddress = siteAddress.trim()))} />
      </Field>
      <p class="hint">
        Each person is on the list once: somebody already there is not added again (their answers are filled in, and nobody who
        unsubscribed is ever subscribed again). Columns are matched to the list's columns by name, and a column the list does not have yet
        is added to it.
      </p>
    </>
  );
}
