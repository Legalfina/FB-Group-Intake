// Step 3 of a group's setup: how approving goes. The pace, a practice run, and approving (or declining) by itself.
import type { JSX } from 'preact';
import type { Condition, ConditionTest, GroupSetup } from '../shared/types';
import { Field, Switch, TextBox } from './controls';
import { changeGroup, newId } from './use-settings';

const TESTS: { value: ConditionTest; label: string; needsText: boolean }[] = [
  { value: 'isFilledIn', label: 'is filled in', needsText: false },
  { value: 'isEmpty', label: 'is empty', needsText: false },
  { value: 'contains', label: 'contains', needsText: true },
  { value: 'doesNotContain', label: 'does not contain', needsText: true },
  { value: 'is', label: 'is exactly', needsText: true },
  { value: 'isNot', label: 'is not', needsText: true }
];

type ConditionList = 'approveWhenAll' | 'declineWhenAny';

function ConditionRows(props: { group: GroupSetup; list: ConditionList; joinWord: string }): JSX.Element {
  const { group, list } = props;
  const conditions = group.automation[list];

  const changeCondition = (conditionId: string, edit: (condition: Condition) => void): void =>
    void changeGroup(group.groupKey, stored => {
      const condition = stored.automation[list].find(candidate => candidate.id === conditionId);
      if (condition) {
        edit(condition);
      }
    });

  const addCondition = (): void =>
    void changeGroup(group.groupKey, stored => {
      const firstColumn = stored.columns.find(column => column.source.kind === 'email') ?? stored.columns[0];
      stored.automation[list].push({ id: newId('condition'), columnId: firstColumn?.id ?? '', test: 'isFilledIn', text: '' });
    });

  const removeCondition = (conditionId: string): void =>
    void changeGroup(group.groupKey, stored => {
      stored.automation[list] = stored.automation[list].filter(candidate => candidate.id !== conditionId);
    });

  return (
    <div class="conditions">
      {conditions.map((condition, position) => {
        const needsText = TESTS.find(test => test.value === condition.test)?.needsText ?? false;
        return (
          <div key={condition.id} class="condition">
            <span class="condition-join">{position === 0 ? 'When' : props.joinWord}</span>
            <select
              class="select"
              aria-label="Column"
              value={condition.columnId}
              onChange={event => {
                const columnId = event.currentTarget.value;
                changeCondition(condition.id, stored => (stored.columnId = columnId));
              }}
            >
              {group.columns.map(column => (
                <option key={column.id} value={column.id}>
                  {column.name}
                </option>
              ))}
            </select>
            <select
              class="select"
              aria-label="Test"
              value={condition.test}
              onChange={event => {
                const test = event.currentTarget.value as ConditionTest;
                changeCondition(condition.id, stored => (stored.test = test));
              }}
            >
              {TESTS.map(test => (
                <option key={test.value} value={test.value}>
                  {test.label}
                </option>
              ))}
            </select>
            {needsText ? (
              <TextBox value={condition.text} label="Text" placeholder="text" onChange={text => changeCondition(condition.id, stored => (stored.text = text))} />
            ) : null}
            <button type="button" class="icon-button" title="Remove this condition" aria-label="Remove this condition" onClick={() => removeCondition(condition.id)}>
              ×
            </button>
          </div>
        );
      })}
      <button type="button" class="button is-quiet" onClick={addCondition}>
        Add a condition
      </button>
    </div>
  );
}

export function AutomationSection({ group }: { group: GroupSetup }): JSX.Element {
  const { automation } = group;
  const changeAutomation = (edit: (stored: GroupSetup) => void): void => void changeGroup(group.groupKey, edit);

  return (
    <div class="section-body">
      <Switch
        isOn={group.isPracticeRun}
        label="Practice run"
        hint="People are saved, but Approve is never pressed. Use it to try your setup on real requests, then switch it off."
        onChange={isOn => changeAutomation(stored => (stored.isPracticeRun = isOn))}
      />

      <Field label="Pause between people (seconds)" hint="A few seconds between approvals looks like a person working, which is kinder to your Facebook account.">
        <TextBox
          value={String(group.pauseSeconds)}
          kind="number"
          onChange={text => {
            const seconds = Math.min(60, Math.max(1, Number(text) || 3));
            changeAutomation(stored => (stored.pauseSeconds = seconds));
          }}
        />
      </Field>

      <h3>Approve by itself</h3>
      <Switch
        isOn={automation.approvesByItself}
        label="Save and approve people without a click"
        hint="Works while this group's member requests page is open in a tab. Each person is still saved first and approved only if that worked."
        onChange={isOn => changeAutomation(stored => (stored.automation.approvesByItself = isOn))}
      />
      {automation.approvesByItself ? (
        <>
          <p class="hint">
            {automation.approveWhenAll.length === 0
              ? 'With no conditions, everyone who can be saved is approved.'
              : 'Only people who pass every condition are approved. The rest are left for you.'}
          </p>
          <ConditionRows group={group} list="approveWhenAll" joinWord="and" />
          <Field label="Check for new requests every (minutes)" hint="The page is reloaded this often while it has nothing to do. 0 = never reload.">
            <TextBox
              value={String(automation.checkEveryMinutes)}
              kind="number"
              onChange={text => {
                const minutes = Math.min(720, Math.max(0, Math.round(Number(text) || 0)));
                changeAutomation(stored => (stored.automation.checkEveryMinutes = minutes));
              }}
            />
          </Field>
        </>
      ) : null}

      <h3>Decline by itself</h3>
      <Switch
        isOn={automation.declinesByItself}
        label="Decline people who match a condition"
        hint="Checked before approving. A declined person is not saved. Nobody is declined until you add at least one condition."
        onChange={isOn => changeAutomation(stored => (stored.automation.declinesByItself = isOn))}
      />
      {automation.declinesByItself ? <ConditionRows group={group} list="declineWhenAny" joinWord="or" /> : null}
    </div>
  );
}
