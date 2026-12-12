// One group's whole setup, as three numbered steps down the page.
import type { JSX } from 'preact';
import { isReadyToSave } from '../destinations/readiness';
import type { GroupSetup, Settings } from '../shared/types';
import { AutomationSection } from './automation-section';
import { ColumnsSection } from './columns-section';
import { Pill, Step, Switch, TextBox } from './controls';
import { DestinationsSection } from './destinations-section';
import { memberRequestsAddress } from './links';
import { changeGroup, removeGroup } from './use-settings';

export function GroupPage({ group, settings }: { group: GroupSetup; settings: Settings }): JSX.Element {
  const isReady = isReadyToSave(group);

  const remove = (): void => {
    const isSure = window.confirm(`Forget the setup for "${group.groupName}"? Saved people and your Facebook group are not touched.`);
    if (isSure) {
      void removeGroup(group.groupKey);
    }
  };

  return (
    <div class="page">
      <header class="page-head">
        <div class="page-title">
          <TextBox value={group.groupName} label="Group name" isWide onChange={groupName => void changeGroup(group.groupKey, stored => (stored.groupName = groupName.trim() || stored.groupName))} />
          {!group.isOn ? <Pill tone="plain">Off</Pill> : isReady ? <Pill tone="good">Ready</Pill> : <Pill tone="plain">Needs a destination</Pill>}
        </div>
        <div class="page-actions">
          <Switch isOn={group.isOn} label="Use on this group" onChange={isOn => void changeGroup(group.groupKey, stored => (stored.isOn = isOn))} />
          <a class="button is-primary" href={memberRequestsAddress(group.groupKey)} target="_blank" rel="noreferrer">
            Open member requests
          </a>
        </div>
      </header>

      <Step number={1} title="What to save" lead="One column per value. Switch off what you do not need and rename the rest however your sheet or list calls them.">
        <ColumnsSection group={group} />
      </Step>

      <Step number={2} title="Where to save it" lead="Each person goes to every destination that is on. If any of them fails, the person is not approved.">
        <DestinationsSection group={group} settings={settings} />
      </Step>

      <Step number={3} title="Approving" lead="You press Save & approve yourself, one person or everyone at once. Or let it run by itself.">
        <AutomationSection group={group} />
      </Step>

      <footer class="page-foot">
        <button type="button" class="link-button is-danger" onClick={remove}>
          Forget this group's setup
        </button>
      </footer>
    </div>
  );
}
