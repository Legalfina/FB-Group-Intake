import { describe, expect, it } from 'vitest';
import { buildRow, withColumnsForNewQuestions } from '../../src/shared/columns';
import { findEmail, isEmail } from '../../src/shared/email';
import { conditionHolds, verdictFor } from '../../src/shared/rules';
import { newGroupSetup } from '../../src/shared/storage';
import type { Condition, GroupSetup, MemberRequest } from '../../src/shared/types';

const Q_CASE = 'What kind of case do you have?';
const Q_EMAIL = 'What is your email address?';

function person(answers: Record<string, string>): MemberRequest {
  return {
    name: 'Jordan Sample',
    userId: '100000000000001',
    profileUrl: 'https://www.facebook.com/groups/1/user/100000000000001/',
    answers: Object.entries(answers).map(([question, answer]) => ({ question, answer })),
    details: ['12 groups'],
    requestedAgo: '2 days ago'
  };
}

function groupWithQuestions(): GroupSetup {
  const group = newGroupSetup('1', 'Sample Group');
  group.columns = withColumnsForNewQuestions(group.columns, [Q_CASE, Q_EMAIL]);
  return group;
}

const context = { groupName: 'Sample Group', savedAt: new Date('2026-12-01T10:00:00Z') };

describe('finding an email address in what people type', () => {
  it('pulls the address out of a sentence and lower-cases it', () => {
    expect(findEmail('It is Riley.Tester+groups@Example.ORG.')).toBe('riley.tester+groups@example.org');
    expect(findEmail('  jordan@example.com  ')).toBe('jordan@example.com');
  });

  it('offers nothing when there is no usable address', () => {
    expect(findEmail('I do not have one')).toBe('');
    expect(findEmail('jordan@gmail')).toBe('');
    expect(findEmail('jordan..sample@example.com')).toBe('');
  });

  it('tells a clean address from text that only contains one', () => {
    expect(isEmail('Jordan@Example.com')).toBe(true);
    expect(isEmail('mine is jordan@example.com')).toBe(false);
  });
});

describe('columns', () => {
  it("adds a column for each new question, once, with the email question's own column off", () => {
    const group = groupWithQuestions();
    const caseColumn = group.columns.find(column => column.name === Q_CASE);
    const emailQuestionColumn = group.columns.find(column => column.name === Q_EMAIL);
    expect(caseColumn?.isSaved).toBe(true);
    // The Email column already carries the cleaned address: the raw answer would only repeat it.
    expect(emailQuestionColumn?.isSaved).toBe(false);

    // Seeing the same questions again (even with different punctuation) adds nothing and returns the same list.
    const again = withColumnsForNewQuestions(group.columns, [Q_CASE, 'what is your email address']);
    expect(again).toBe(group.columns);
  });

  it('builds a row in column order, finding the email in whichever answer holds it', () => {
    const group = groupWithQuestions();
    // The address was typed into the wrong box.
    const row = buildRow(group, person({ [Q_CASE]: 'custody, write me at Jordan@Example.com', [Q_EMAIL]: 'yes' }), context);

    expect(row.map(value => [value.name, value.value])).toEqual([
      ['Name', 'Jordan Sample'],
      ['Email', 'jordan@example.com'],
      [Q_CASE, 'custody, write me at Jordan@Example.com'],
      ['Facebook profile', 'https://www.facebook.com/groups/1/user/100000000000001/'],
      ['Group', 'Sample Group'],
      ['Date added', '2026-12-01T10:00:00.000Z']
    ]);
  });

  it('never gives a question the name of a column that exists', () => {
    const group = newGroupSetup('1', 'Sample Group');
    const columns = withColumnsForNewQuestions(group.columns, ['Email', 'email?']);
    const names = columns.map(column => column.name);
    // "Email" and "email?" are the same question; it gets a name of its own beside the Email column.
    expect(names.filter(name => name.toLowerCase().startsWith('email'))).toEqual(['Email', 'Email (answer)']);
  });

  it('leaves out columns that are switched off', () => {
    const group = groupWithQuestions();
    group.columns.find(column => column.id === 'profile')!.isSaved = false;
    const row = buildRow(group, person({ [Q_EMAIL]: 'jordan@example.com' }), context);
    expect(row.some(value => value.name === 'Facebook profile')).toBe(false);
  });
});

describe('approving by itself', () => {
  const condition = (columnId: string, test: Condition['test'], text = ''): Condition => ({ id: `${columnId}-${test}`, columnId, test, text });

  it('leaves everyone for the owner while it is off', () => {
    const group = groupWithQuestions();
    expect(verdictFor(group, person({ [Q_EMAIL]: 'jordan@example.com' }), context)).toBe('leaveForMe');
  });

  it('approves only people who pass every condition', () => {
    const group = groupWithQuestions();
    const caseColumnId = group.columns.find(column => column.name === Q_CASE)!.id;
    group.automation.approvesByItself = true;
    group.automation.approveWhenAll = [condition('email', 'isFilledIn'), condition(caseColumnId, 'contains', 'custody')];

    expect(verdictFor(group, person({ [Q_CASE]: 'Child Custody', [Q_EMAIL]: 'jordan@example.com' }), context)).toBe('approve');
    expect(verdictFor(group, person({ [Q_CASE]: 'Child Custody' }), context)).toBe('leaveForMe');
    expect(verdictFor(group, person({ [Q_CASE]: 'Divorce', [Q_EMAIL]: 'jordan@example.com' }), context)).toBe('leaveForMe');
  });

  it('declines before it approves, and never declines without a condition', () => {
    const group = groupWithQuestions();
    const caseColumnId = group.columns.find(column => column.name === Q_CASE)!.id;
    group.automation.approvesByItself = true;
    group.automation.declinesByItself = true;

    // Declining is on but has no conditions: nobody is declined.
    expect(verdictFor(group, person({ [Q_CASE]: 'spam' }), context)).toBe('approve');

    group.automation.declineWhenAny = [condition(caseColumnId, 'contains', 'spam')];
    expect(verdictFor(group, person({ [Q_CASE]: 'SPAM offer' }), context)).toBe('decline');
  });

  it('compares without caring about capitals or outer spaces', () => {
    expect(conditionHolds(condition('x', 'is', ' Yes '), 'yes')).toBe(true);
    expect(conditionHolds(condition('x', 'isNot', 'yes'), 'No')).toBe(true);
    expect(conditionHolds(condition('x', 'isEmpty'), '   ')).toBe(true);
    expect(conditionHolds(condition('x', 'doesNotContain', 'spam'), 'hello')).toBe(true);
    // An empty "contains" matches nobody, so a half-written condition never approves or declines everyone.
    expect(conditionHolds(condition('x', 'contains', ''), 'anything')).toBe(false);
  });
});
