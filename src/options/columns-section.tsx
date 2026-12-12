// Step 1 of a group's setup: which values are saved for each person, what each is called, and which one tells two
// people apart.
import type { JSX } from 'preact';
import { isNameTaken } from '../shared/columns';
import type { Column, ColumnSource, GroupSetup, WhenMissing } from '../shared/types';
import { Switch, TextBox } from './controls';
import { changeGroup, newId } from './use-settings';

/** In the owner's words: where a column's value comes from. */
function sourceWords(source: ColumnSource): string {
  switch (source.kind) {
    case 'name':
      return 'Their name on Facebook';
    case 'firstName':
      return 'The first word of their name';
    case 'lastName':
      return 'The rest of their name';
    case 'email':
      return source.question ? `The email address in their answer to "${source.question}"` : 'The email address found in any of their answers';
    case 'answer':
      return `Their answer to "${source.question}"`;
    case 'profileUrl':
      return 'The link to their Facebook profile';
    case 'userId':
      return 'Their Facebook ID number';
    case 'details':
      return 'The other facts on their card (where they live, how many groups…)';
    case 'requestedAgo':
      return 'When they asked to join, in Facebook\'s words ("3 weeks ago")';
    case 'groupName':
      return 'This group\'s name';
    case 'savedAt':
      return 'The date and time they were saved';
    case 'fixedText':
      return 'The same text for everyone';
  }
}

/** The columns an owner can add by hand. Question columns add themselves when the page script first sees them. */
const COLUMNS_TO_ADD: { label: string; name: string; source: ColumnSource }[] = [
  { label: 'First name', name: 'First name', source: { kind: 'firstName' } },
  { label: 'Last name', name: 'Last name', source: { kind: 'lastName' } },
  { label: 'Facebook ID', name: 'Facebook ID', source: { kind: 'userId' } },
  { label: 'Other facts on their card', name: 'Details', source: { kind: 'details' } },
  { label: 'When they asked to join', name: 'Requested', source: { kind: 'requestedAgo' } },
  { label: 'The same text for everyone', name: 'Source', source: { kind: 'fixedText', text: 'Facebook group' } }
];

function moveColumn(columns: Column[], columnId: string, by: -1 | 1): Column[] {
  const from = columns.findIndex(column => column.id === columnId);
  const to = from + by;
  const moved = columns[from];
  const isInside = from >= 0 && to >= 0 && to < columns.length;
  if (!isInside || !moved) {
    return columns;
  }
  const without = columns.filter(column => column.id !== columnId);
  return [...without.slice(0, to), moved, ...without.slice(to)];
}

function ColumnRow(props: { group: GroupSetup; column: Column; isFirst: boolean; isLast: boolean }): JSX.Element {
  const { group, column } = props;
  const change = (edit: (column: Column) => void): void =>
    void changeGroup(group.groupKey, stored => {
      const storedColumn = stored.columns.find(candidate => candidate.id === column.id);
      if (storedColumn) {
        edit(storedColumn);
      }
    });

  const isTheDuplicateCheck = group.duplicateCheckColumnId === column.id;

  /** Refused (false) when empty or another column already has the name: two columns would land in one sheet column. */
  const rename = (name: string): boolean => {
    const trimmed = name.trim();
    const otherNames = group.columns.filter(other => other.id !== column.id).map(other => other.name);
    if (trimmed.length === 0) {
      return false;
    }
    if (isNameTaken(trimmed, otherNames)) {
      window.alert(`Another column is already called "${trimmed}". Pick a different name.`);
      return false;
    }
    change(stored => (stored.name = trimmed));
    return true;
  };
  // The starting columns and the group's questions stay (switched off when unwanted); only hand-added ones go.
  const wasAddedByHand = column.id.startsWith('added-');

  return (
    <li class={column.isSaved || isTheDuplicateCheck ? 'column-row' : 'column-row is-off'}>
      <Switch
        isOn={column.isSaved || isTheDuplicateCheck}
        label=""
        isLocked={isTheDuplicateCheck}
        lockedWhy="Always saved: it is how duplicates are spotted."
        onChange={isSaved => change(stored => (stored.isSaved = isSaved))}
      />
      <div class="column-words">
        <TextBox value={column.name} label="Column name" onChange={name => rename(name)} />
        <span class="hint">{sourceWords(column.source)}</span>
        {column.source.kind === 'fixedText' ? (
          <TextBox
            value={column.source.text}
            label="The text"
            placeholder="Facebook group"
            onChange={text => change(stored => (stored.source = { kind: 'fixedText', text }))}
          />
        ) : null}
      </div>
      <div class="column-moves">
        <button
          type="button"
          class="icon-button"
          title="Move up"
          aria-label={`Move ${column.name} up`}
          disabled={props.isFirst}
          onClick={() => void changeGroup(group.groupKey, stored => (stored.columns = moveColumn(stored.columns, column.id, -1)))}
        >
          ↑
        </button>
        <button
          type="button"
          class="icon-button"
          title="Move down"
          aria-label={`Move ${column.name} down`}
          disabled={props.isLast}
          onClick={() => void changeGroup(group.groupKey, stored => (stored.columns = moveColumn(stored.columns, column.id, 1)))}
        >
          ↓
        </button>
        {wasAddedByHand ? (
          <button
            type="button"
            class="icon-button"
            title="Remove this column"
            aria-label={`Remove ${column.name}`}
            disabled={isTheDuplicateCheck}
            onClick={() => void changeGroup(group.groupKey, stored => (stored.columns = stored.columns.filter(candidate => candidate.id !== column.id)))}
          >
            ×
          </button>
        ) : null}
      </div>
    </li>
  );
}

export function ColumnsSection({ group }: { group: GroupSetup }): JSX.Element {
  const questionCount = group.columns.filter(column => column.source.kind === 'answer').length;
  const emailColumn = group.columns.find(column => column.source.kind === 'email');
  const questions = group.columns
    .map(column => column.source)
    .filter((source): source is { kind: 'answer'; question: string } => source.kind === 'answer')
    .map(source => source.question);

  const addColumn = (choice: (typeof COLUMNS_TO_ADD)[number]): void =>
    void changeGroup(group.groupKey, stored => {
      stored.columns.push({ id: newId('added'), name: choice.name, source: choice.source, isSaved: true });
    });

  return (
    <div class="section-body">
      {questionCount === 0 ? (
        <p class="notice">
          Your group's own questions show up here by themselves the first time you open its member requests page with at least one request
          waiting.
        </p>
      ) : null}

      <ul class="column-list">
        {group.columns.map((column, position) => (
          <ColumnRow key={column.id} group={group} column={column} isFirst={position === 0} isLast={position === group.columns.length - 1} />
        ))}
      </ul>

      <div class="inline-row">
        <label class="inline-label" for="add-column">
          Add a column
        </label>
        <select
          id="add-column"
          class="select"
          value=""
          onChange={event => {
            const choice = COLUMNS_TO_ADD[Number(event.currentTarget.value)];
            event.currentTarget.value = '';
            if (choice) {
              addColumn(choice);
            }
          }}
        >
          <option value="">Choose…</option>
          {COLUMNS_TO_ADD.map((choice, position) => (
            <option key={choice.label} value={position}>
              {choice.label}
            </option>
          ))}
        </select>
      </div>

      {emailColumn && questions.length > 0 ? (
        <div class="inline-row">
          <label class="inline-label" for="email-from">
            The email address comes from
          </label>
          <select
            id="email-from"
            class="select"
            value={emailColumn.source.kind === 'email' ? emailColumn.source.question ?? '' : ''}
            onChange={event => {
              const question = event.currentTarget.value;
              void changeGroup(group.groupKey, stored => {
                const storedEmail = stored.columns.find(column => column.id === emailColumn.id);
                if (storedEmail) {
                  storedEmail.source = question ? { kind: 'email', question } : { kind: 'email' };
                }
              });
            }}
          >
            <option value="">Any answer that holds one (recommended)</option>
            {questions.map(question => (
              <option key={question} value={question}>
                Only: {question}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <h3>No duplicates</h3>
      <div class="inline-row">
        <label class="inline-label" for="duplicate-check">
          Never save two people with the same
        </label>
        <select
          id="duplicate-check"
          class="select"
          value={group.duplicateCheckColumnId}
          onChange={event => {
            const columnId = event.currentTarget.value;
            void changeGroup(group.groupKey, stored => (stored.duplicateCheckColumnId = columnId));
          }}
        >
          {group.columns.map(column => (
            <option key={column.id} value={column.id}>
              {column.name}
            </option>
          ))}
          <option value="">(do not check)</option>
        </select>
      </div>

      {group.duplicateCheckColumnId ? (
        <p class="hint">
          This column is always saved, and a sheet checks it for repeats. If you rename it later, your sheet gets a new column
          under the new name, and earlier rows are no longer checked against it.
        </p>
      ) : null}

      {group.duplicateCheckColumnId ? (
        <fieldset class="choices">
          <legend>When a person left that empty</legend>
          {(
            [
              ['leavePending', 'Leave them pending', 'They are not saved and not approved. You decide by hand.'],
              ['approveWithoutSaving', 'Approve them without saving', 'They join the group, but nothing is saved about them.']
            ] as [WhenMissing, string, string][]
          ).map(([value, label, hint]) => (
            <label key={value} class="choice">
              <input
                type="radio"
                name="when-missing"
                checked={group.whenMissing === value}
                onChange={() => void changeGroup(group.groupKey, stored => (stored.whenMissing = value))}
              />
              <span>
                <span class="choice-label">{label}</span>
                <span class="hint">{hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}
