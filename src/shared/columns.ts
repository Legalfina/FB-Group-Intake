import { findEmail } from './email';
import type { Column, ColumnSource, GroupSetup, MemberRequest, Row } from './types';

/** Facts that have nothing to do with the page: who is saving, and when. */
export interface SavingContext {
  groupName: string;
  savedAt: Date;
}

/** The columns every new group starts with. The group's own questions are added as they are first seen. */
export function startingColumns(): Column[] {
  return [
    { id: 'name', name: 'Name', source: { kind: 'name' }, isSaved: true },
    { id: 'email', name: 'Email', source: { kind: 'email' }, isSaved: true },
    { id: 'profile', name: 'Facebook profile', source: { kind: 'profileUrl' }, isSaved: true },
    { id: 'group', name: 'Group', source: { kind: 'groupName' }, isSaved: true },
    { id: 'saved-at', name: 'Date added', source: { kind: 'savedAt' }, isSaved: true }
  ];
}

/** The id of the starting Email column, which new groups check for duplicates. */
export const EMAIL_COLUMN_ID = 'email';

/** One person's value for one column. */
export function valueOf(source: ColumnSource, request: MemberRequest, context: SavingContext): string {
  switch (source.kind) {
    case 'name':
      return request.name;
    case 'firstName':
      return splitName(request.name).firstName;
    case 'lastName':
      return splitName(request.name).lastName;
    case 'email':
      return emailOf(request, source.question);
    case 'answer':
      return answerTo(request, source.question);
    case 'profileUrl':
      return request.profileUrl;
    case 'userId':
      return request.userId;
    case 'details':
      return request.details.join('; ');
    case 'requestedAgo':
      return request.requestedAgo;
    case 'groupName':
      return context.groupName;
    case 'savedAt':
      return context.savedAt.toISOString();
    case 'fixedText':
      return source.text;
  }
}

/**
 * The whole row a destination receives: every saved column, in the group's order. The duplicate check's column is
 * always in it, switched on or not: a sheet can only spot a duplicate in a column it was sent.
 */
export function buildRow(group: GroupSetup, request: MemberRequest, context: SavingContext): Row {
  const savedColumns = group.columns.filter(column => column.isSaved || column.id === group.duplicateCheckColumnId);
  return savedColumns.map(column => ({
    columnId: column.id,
    name: column.name,
    value: valueOf(column.source, request, context),
    sourceKind: column.source.kind
  }));
}

/** A column's value for a person, whether or not the column is saved (rules may test a column that is switched off). */
export function columnValue(group: GroupSetup, columnId: string, request: MemberRequest, context: SavingContext): string {
  const column = group.columns.find(candidate => candidate.id === columnId);
  return column ? valueOf(column.source, request, context) : '';
}

function answerTo(request: MemberRequest, question: string): string {
  const wanted = sameQuestionKey(question);
  const match = request.answers.find(answer => sameQuestionKey(answer.question) === wanted);
  return match?.answer ?? '';
}

/**
 * The email address: from the chosen question's answer, or from whichever answer holds one. People often put their
 * address in the wrong box, so with no question chosen every answer is searched.
 */
function emailOf(request: MemberRequest, question: string | undefined): string {
  if (question) {
    return findEmail(answerTo(request, question));
  }
  for (const answer of request.answers) {
    const email = findEmail(answer.answer);
    if (email.length > 0) {
      return email;
    }
  }
  return '';
}

/** Questions are matched without caring about capitals, spacing or the final punctuation an admin may edit. */
export function sameQuestionKey(question: string): string {
  return question.toLowerCase().replace(/[\s?؟;？.:!]+/g, ' ').trim();
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] ?? '';
  const lastName = parts.slice(1).join(' ');
  return { firstName, lastName };
}

/**
 * Adds a column for every question on the page the group has no column for yet. Returns the new list, or the same
 * list when nothing was added (so callers can tell whether to save).
 */
export function withColumnsForNewQuestions(columns: Column[], questions: string[]): Column[] {
  const knownQuestions = new Set(
    columns
      .map(column => column.source)
      .filter((source): source is { kind: 'answer'; question: string } => source.kind === 'answer')
      .map(source => sameQuestionKey(source.question))
  );

  const added: Column[] = [];
  for (const question of questions) {
    const key = sameQuestionKey(question);
    const isKnown = knownQuestions.has(key);
    const asksForTheEmail = /e-?mail|correo/i.test(question);
    if (isKnown || key.length === 0) {
      continue;
    }
    knownQuestions.add(key);
    const takenNames = [...columns, ...added].map(column => column.name);
    added.push({
      id: `answer-${shortHash(key)}`,
      name: nameNotTaken(question, takenNames),
      source: { kind: 'answer', question },
      // The Email column already carries the address, cleaned up: the raw answer to "What is your email?" would
      // only repeat it, so that question's own column starts switched off.
      isSaved: !asksForTheEmail
    });
  }

  if (added.length === 0) {
    return columns;
  }
  // New questions go right after the last question column (or after Email), before the bookkeeping columns.
  const lastQuestionAt = columns.map(column => column.source.kind).lastIndexOf('answer');
  const emailAt = columns.findIndex(column => column.source.kind === 'email');
  const insertAfter = lastQuestionAt >= 0 ? lastQuestionAt : emailAt >= 0 ? emailAt : columns.length - 1;
  return [...columns.slice(0, insertAfter + 1), ...added, ...columns.slice(insertAfter + 1)];
}

/** Whether a column name is already used (names are compared without capitals or outer spaces). */
export function isNameTaken(name: string, takenNames: string[]): boolean {
  const wanted = name.trim().toLowerCase();
  return takenNames.some(taken => taken.trim().toLowerCase() === wanted);
}

/**
 * A column name nobody else has: two columns with one name would land in one column of a sheet, the second one's
 * values lost. A question asked as just "Email" becomes "Email (answer)".
 */
function nameNotTaken(name: string, takenNames: string[]): string {
  if (!isNameTaken(name, takenNames)) {
    return name;
  }
  let candidate = `${name} (answer)`;
  for (let number = 2; isNameTaken(candidate, takenNames); number++) {
    candidate = `${name} (answer ${number})`;
  }
  return candidate;
}

/** A short, stable id made from text (djb2), so the same question always gets the same column id. */
export function shortHash(text: string): string {
  let hash = 5381;
  for (let position = 0; position < text.length; position++) {
    hash = ((hash << 5) + hash + text.charCodeAt(position)) >>> 0;
  }
  return hash.toString(36);
}
