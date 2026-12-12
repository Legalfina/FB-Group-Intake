// Turns a member request into the person a destination receives.
import { buildRow, valueOf, type SavingContext } from '../shared/columns';
import type { GroupSetup, MemberRequest } from '../shared/types';
import type { PersonToSave } from './destination';

export function personToSave(group: GroupSetup, request: MemberRequest, context: SavingContext): PersonToSave {
  // The email is read from the group's Email column even when that column is not saved: an email list needs it.
  const emailColumn = group.columns.find(column => column.source.kind === 'email');
  const email = valueOf(emailColumn?.source ?? { kind: 'email' }, request, context);
  const duplicateCheckColumn = group.columns.find(column => column.id === group.duplicateCheckColumnId);

  return {
    row: buildRow(group, request, context),
    email,
    name: request.name,
    groupName: group.groupName,
    duplicateCheckColumnName: duplicateCheckColumn?.name ?? null
  };
}

/** A made-up person shaped like this group's real ones, for the Test buttons. Never a real member. */
export function samplePerson(group: GroupSetup): PersonToSave {
  const questions = group.columns
    .map(column => column.source)
    .filter((source): source is { kind: 'answer'; question: string } => source.kind === 'answer')
    .map(source => source.question);

  const madeUpRequest: MemberRequest = {
    name: 'Test Person',
    userId: '0',
    profileUrl: 'https://www.facebook.com/',
    // Every answer holds the test address, so the Email column finds it whichever question it reads.
    answers: questions.length > 0 ? questions.map(question => ({ question, answer: 'test@example.com' })) : [{ question: 'Email?', answer: 'test@example.com' }],
    details: ['Test entry'],
    requestedAgo: 'just now'
  };
  return personToSave(group, madeUpRequest, { groupName: group.groupName, savedAt: new Date() });
}
