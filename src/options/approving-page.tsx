// How approving goes: a practice run, the pace, and approving (or declining) by itself.
import type { JSX } from 'preact';
import { Ban, FlaskConical, Plus, RefreshCw, Timer, UserCheck, X, Zap } from 'lucide-preact';
import type { Condition, ConditionTest, GroupSetup } from '../shared/types';
import { Card, PageHeader, SettingRow, Switch, TextBox } from './controls';
import { IconTile } from './icons';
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

function ConditionRows(props: { group: GroupSetup; list: ConditionList; joinWord: string; emptyWords: string }): JSX.Element {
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
      {conditions.length === 0 ? <p class="hint">{props.emptyWords}</p> : null}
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
              <X size={16} strokeWidth={2} />
            </button>
          </div>
        );
      })}
      <button type="button" class="link-button with-icon" onClick={addCondition}>
        <Plus size={15} strokeWidth={2.25} aria-hidden="true" />
        Add a condition
      </button>
    </div>
  );
}

/** A small number box with its unit after it ("3 sec"). Out-of-range numbers are brought back into range. */
function NumberBox(props: { value: number; unit: string; label: string; onChange(text: string): void }): JSX.Element {
  return (
    <span class="number-box">
      <TextBox value={String(props.value)} kind="number" label={props.label} onChange={props.onChange} />
      <span class="number-unit">{props.unit}</span>
    </span>
  );
}

export function ApprovingPage({ group }: { group: GroupSetup }): JSX.Element {
  const { automation } = group;
  const changeAutomation = (edit: (stored: GroupSetup) => void): void => void changeGroup(group.groupKey, edit);

  return (
    <div class="page">
      <PageHeader
        picture={<IconTile icon={UserCheck} size={48} />}
        title="Approving"
        lead="Each person is saved first, and approved only if every place took them."
      />

      <Card className="is-tight">
        <SettingRow
          icon={FlaskConical}
          title="Practice run"
          hint="Save people, but never press Approve. Try your setup on real requests."
          control={<Switch isOn={group.isPracticeRun} label="" ariaLabel="Practice run" onChange={isOn => changeAutomation(stored => (stored.isPracticeRun = isOn))} />}
        />
        <SettingRow
          icon={Timer}
          title="Pause between people"
          hint="A human pace is kinder to your Facebook account."
          control={
            <NumberBox
              value={group.pauseSeconds}
              unit="sec"
              label="Pause between people, in seconds"
              onChange={text => {
                const seconds = Math.min(60, Math.max(1, Number(text) || 3));
                changeAutomation(stored => (stored.pauseSeconds = seconds));
              }}
            />
          }
        />
      </Card>

      <Card className="is-tight">
        <SettingRow
          icon={Zap}
          title="Approve by itself"
          hint="Without a click, while the group's member requests tab is open."
          control={<Switch isOn={automation.approvesByItself} label="" ariaLabel="Approve by itself" onChange={isOn => changeAutomation(stored => (stored.automation.approvesByItself = isOn))} />}
        >
          {automation.approvesByItself ? (
            <>
              <ConditionRows group={group} list="approveWhenAll" joinWord="and" emptyWords="No conditions: everyone who can be saved is approved. Add one to approve only some people." />
              <div class="inline-row">
                <RefreshCw size={16} strokeWidth={2} class="inline-icon" aria-hidden="true" />
                <span>Look for new requests every</span>
                <NumberBox
                  value={automation.checkEveryMinutes}
                  unit="min"
                  label="Look for new requests every, in minutes"
                  onChange={text => {
                    const minutes = Math.min(720, Math.max(0, Math.round(Number(text) || 0)));
                    changeAutomation(stored => (stored.automation.checkEveryMinutes = minutes));
                  }}
                />
                <span class="hint">0 = never reload the page.</span>
              </div>
            </>
          ) : null}
        </SettingRow>

        <SettingRow
          icon={Ban}
          title="Decline by itself"
          hint="People who match a condition. Checked first; they are not saved."
          control={<Switch isOn={automation.declinesByItself} label="" ariaLabel="Decline by itself" onChange={isOn => changeAutomation(stored => (stored.automation.declinesByItself = isOn))} />}
        >
          {automation.declinesByItself ? (
            <ConditionRows group={group} list="declineWhenAny" joinWord="or" emptyWords="Nobody is declined until you add a condition." />
          ) : null}
        </SettingRow>
      </Card>
    </div>
  );
}
