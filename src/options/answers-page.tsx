// Which values are saved for each person, what each is called, and which one tells two people apart.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { ArrowDown, ArrowUp, KeyRound, ListChecks, Mail, MessageCircleQuestionMark, Plus, ShieldCheck, Trash, UserX, X } from 'lucide-preact';
import { isNameTaken, withColumnsForNewQuestions } from '../shared/columns';
import type { Column, ColumnSource, GroupSetup, WhenMissing } from '../shared/types';
import { Card, PageHeader, Segmented, SettingRow, Switch, TextBox } from './controls';
import { IconTile, SOURCE_ICONS } from './icons';
import { changeGroup, newId } from './use-settings';

/** In the owner's words: where a column's value comes from (the tooltip). */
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

/** The same, short enough for one line beside the column's name. */
function shortSourceWords(source: ColumnSource): string {
  switch (source.kind) {
    case 'name':
      return 'Name on Facebook';
    case 'firstName':
      return 'First word of the name';
    case 'lastName':
      return 'Rest of the name';
    case 'email':
      return source.question ? `Email in "${source.question}"` : 'Email found in any answer';
    case 'answer':
      return `"${source.question}"`;
    case 'profileUrl':
      return 'Link to their profile';
    case 'userId':
      return 'Facebook ID number';
    case 'details':
      return 'Other facts on their card';
    case 'requestedAgo':
      return 'When they asked to join';
    case 'groupName':
      return "This group's name";
    case 'savedAt':
      return 'Date and time saved';
    case 'fixedText':
      return 'Same text for everyone:';
  }
}

/** The columns an owner can add from the menu. A question's answer has its own small form. */
const COLUMNS_TO_ADD: { label: string; name: string; source: ColumnSource }[] = [
  { label: 'First name', name: 'First name', source: { kind: 'firstName' } },
  { label: 'Last name', name: 'Last name', source: { kind: 'lastName' } },
  { label: 'Facebook ID', name: 'Facebook ID', source: { kind: 'userId' } },
  { label: 'Other facts on their card', name: 'Details', source: { kind: 'details' } },
  { label: 'When they asked to join', name: 'Requested', source: { kind: 'requestedAgo' } },
  { label: 'The same text for everyone', name: 'Source', source: { kind: 'fixedText', text: 'Facebook group' } }
];

const ADD_A_QUESTION = 'question';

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

/**
 * Columns added from the menu, and question columns, can be removed. The starting columns (name, email…) are only
 * switched off. A question still asked on Facebook comes back the next time someone answers it.
 */
function canBeRemoved(column: Column): boolean {
  const wasAddedFromTheMenu = column.id.startsWith('added-');
  const isAQuestion = column.source.kind === 'answer';
  return wasAddedFromTheMenu || isAQuestion;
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
  const move = (by: -1 | 1): void => void changeGroup(group.groupKey, stored => (stored.columns = moveColumn(stored.columns, column.id, by)));
  const remove = (): void => void changeGroup(group.groupKey, stored => (stored.columns = stored.columns.filter(candidate => candidate.id !== column.id)));

  const isTheDuplicateCheck = group.duplicateCheckColumnId === column.id;
  const isSaved = column.isSaved || isTheDuplicateCheck;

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

  const SourceIcon = SOURCE_ICONS[column.source.kind];
  return (
    <li class={isSaved ? 'column-row' : 'column-row is-off'}>
      <Switch
        isOn={isSaved}
        label=""
        ariaLabel={`Save ${column.name}`}
        isLocked={isTheDuplicateCheck}
        lockedWhy="Always saved: it is how duplicates are spotted."
        onChange={isOn => change(stored => (stored.isSaved = isOn))}
      />
      <span class="column-icon" title={sourceWords(column.source)} aria-hidden="true">
        <SourceIcon size={16} strokeWidth={2} />
      </span>
      <TextBox value={column.name} label="Column name" className="column-name" onChange={name => rename(name)} />
      <span class="column-source" title={sourceWords(column.source)}>
        {shortSourceWords(column.source)}
      </span>
      {column.source.kind === 'fixedText' ? (
        <TextBox
          value={column.source.text}
          label="The text"
          placeholder="Facebook group"
          className="column-fixed"
          onChange={text => change(stored => (stored.source = { kind: 'fixedText', text }))}
        />
      ) : null}
      {isTheDuplicateCheck ? (
        <span class="column-badge" title="Nobody is saved twice with the same value here. Always saved.">
          <KeyRound size={13} strokeWidth={2.25} aria-hidden="true" />
          Unique
        </span>
      ) : null}
      <span class="column-tools">
        <button type="button" class="icon-button" title="Move up" aria-label={`Move ${column.name} up`} disabled={props.isFirst} onClick={() => move(-1)}>
          <ArrowUp size={16} strokeWidth={2} />
        </button>
        <button type="button" class="icon-button" title="Move down" aria-label={`Move ${column.name} down`} disabled={props.isLast} onClick={() => move(1)}>
          <ArrowDown size={16} strokeWidth={2} />
        </button>
        {canBeRemoved(column) ? (
          <button
            type="button"
            class="icon-button is-danger"
            title={column.source.kind === 'answer' ? 'Remove (it comes back if Facebook still asks it)' : 'Remove this column'}
            aria-label={`Remove ${column.name}`}
            disabled={isTheDuplicateCheck}
            onClick={remove}
          >
            <Trash size={15} strokeWidth={2} />
          </button>
        ) : (
          <span class="icon-button-space" aria-hidden="true" />
        )}
      </span>
    </li>
  );
}

/** A question nobody has answered yet: typed in by hand, so it has a column before the first answer comes in. */
function AddQuestionForm({ group, onDone }: { group: GroupSetup; onDone(): void }): JSX.Element {
  const [question, setQuestion] = useState('');
  const isEmpty = question.trim().length === 0;

  const add = (): void => {
    if (isEmpty) {
      return;
    }
    void changeGroup(group.groupKey, stored => (stored.columns = withColumnsForNewQuestions(stored.columns, [question.trim()])));
    onDone();
  };

  return (
    <form
      class="add-question"
      onSubmit={event => {
        event.preventDefault();
        add();
      }}
    >
      <IconTile icon={MessageCircleQuestionMark} size={34} />
      <div class="add-question-words">
        <input
          class="text-box is-wide"
          type="text"
          value={question}
          placeholder="What is your phone number?"
          aria-label="The question, as Facebook shows it"
          autoFocus
          onInput={event => setQuestion(event.currentTarget.value)}
        />
        <span class="hint">Type it as Facebook shows it: capitals and the final question mark don't matter.</span>
      </div>
      <button type="submit" class="button is-primary" disabled={isEmpty}>
        Add
      </button>
      <button type="button" class="icon-button" title="Cancel" aria-label="Cancel" onClick={onDone}>
        <X size={16} strokeWidth={2} />
      </button>
    </form>
  );
}

/** "+ Add a column" as a button that opens the browser's own menu (keyboard and screen reader friendly). */
function AddColumnMenu({ onPick }: { onPick(choice: string): void }): JSX.Element {
  return (
    <label class="button is-quiet menu-button">
      <Plus size={16} strokeWidth={2.25} aria-hidden="true" />
      Add a column
      <select
        aria-label="Add a column"
        value=""
        onChange={event => {
          const choice = event.currentTarget.value;
          event.currentTarget.value = '';
          onPick(choice);
        }}
      >
        <option value="">Add a column…</option>
        <option value={ADD_A_QUESTION}>A question's answer…</option>
        {COLUMNS_TO_ADD.map((choice, position) => (
          <option key={choice.label} value={String(position)}>
            {choice.label}
          </option>
        ))}
      </select>
    </label>
  );
}

const WHEN_MISSING_CHOICES: { value: WhenMissing; label: string; hint: string }[] = [
  { value: 'leavePending', label: 'Leave pending', hint: 'Not saved and not approved: you decide by hand.' },
  { value: 'approveWithoutSaving', label: 'Approve, save nothing', hint: 'They join the group, but nothing is saved about them.' }
];

function RulesCard({ group }: { group: GroupSetup }): JSX.Element {
  const emailColumn = group.columns.find(column => column.source.kind === 'email');
  const questions = group.columns
    .map(column => column.source)
    .filter((source): source is { kind: 'answer'; question: string } => source.kind === 'answer')
    .map(source => source.question);
  const duplicateCheckColumn = group.columns.find(column => column.id === group.duplicateCheckColumnId);

  const chooseEmailQuestion = (question: string): void =>
    void changeGroup(group.groupKey, stored => {
      const storedEmail = stored.columns.find(column => column.id === emailColumn?.id);
      if (storedEmail) {
        storedEmail.source = question ? { kind: 'email', question } : { kind: 'email' };
      }
    });

  return (
    <Card title="Rules" icon={ShieldCheck} className="is-tight">
      {emailColumn && questions.length > 0 ? (
        <SettingRow
          icon={Mail}
          title="Email address"
          hint="Where the Email column finds it."
          control={
            <select
              class="select"
              aria-label="The email address comes from"
              value={emailColumn.source.kind === 'email' ? emailColumn.source.question ?? '' : ''}
              onChange={event => chooseEmailQuestion(event.currentTarget.value)}
            >
              <option value="">Any answer (recommended)</option>
              {questions.map(question => (
                <option key={question} value={question}>
                  Only: {question}
                </option>
              ))}
            </select>
          }
        />
      ) : null}

      <SettingRow
        icon={KeyRound}
        title="No duplicates"
        hint="Nobody is saved twice with the same value."
        tip="This column is always saved, and a sheet checks it for repeats. If you rename it later, your sheet gets a new column under the new name, and earlier rows are no longer checked against it."
        control={
          <select
            class="select"
            aria-label="Never save two people with the same"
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
            <option value="">(don't check)</option>
          </select>
        }
      />

      {duplicateCheckColumn ? (
        <SettingRow
          icon={UserX}
          title={`No ${duplicateCheckColumn.name.toLowerCase()} given`}
          hint="What to do with that person."
          control={
            <Segmented
              label={`When a person gave no ${duplicateCheckColumn.name.toLowerCase()}`}
              value={group.whenMissing}
              choices={WHEN_MISSING_CHOICES}
              onChange={value => void changeGroup(group.groupKey, stored => (stored.whenMissing = value))}
            />
          }
        />
      ) : null}
    </Card>
  );
}

export function AnswersPage({ group }: { group: GroupSetup }): JSX.Element {
  const [isAddingQuestion, setIsAddingQuestion] = useState(false);
  const questionCount = group.columns.filter(column => column.source.kind === 'answer').length;

  const addFromMenu = (choice: string): void => {
    if (choice === ADD_A_QUESTION) {
      setIsAddingQuestion(true);
      return;
    }
    const picked = COLUMNS_TO_ADD[Number(choice)];
    if (picked) {
      void changeGroup(group.groupKey, stored => void stored.columns.push({ id: newId('added'), name: picked.name, source: picked.source, isSaved: true }));
    }
  };

  return (
    <div class="page">
      <PageHeader
        picture={<IconTile icon={ListChecks} size={48} />}
        title="Answers to save"
        lead="One column per value, in this order. Name them the way your sheet or list does."
        actions={<AddColumnMenu onPick={addFromMenu} />}
      />

      <div class="tip-strip">
        <MessageCircleQuestionMark size={17} strokeWidth={2} aria-hidden="true" />
        <span>
          {questionCount === 0
            ? 'Your questions show up here once you open member requests with someone waiting.'
            : `${questionCount} ${questionCount === 1 ? 'question' : 'questions'} found so far. Facebook only shows the questions a person answered, so the rest show up as people answer them.`}{' '}
          <button type="button" class="link-button" onClick={() => setIsAddingQuestion(true)}>
            Add one by hand
          </button>
        </span>
      </div>

      {isAddingQuestion ? <AddQuestionForm group={group} onDone={() => setIsAddingQuestion(false)} /> : null}

      <Card className="is-flush">
        <ul class="column-list">
          {group.columns.map((column, position) => (
            <ColumnRow key={column.id} group={group} column={column} isFirst={position === 0} isLast={position === group.columns.length - 1} />
          ))}
        </ul>
      </Card>

      <RulesCard group={group} />
    </div>
  );
}
