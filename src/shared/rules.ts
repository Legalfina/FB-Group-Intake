import { columnValue, type SavingContext } from './columns';
import type { Condition, GroupSetup, MemberRequest } from './types';

/** What the group's own rules say to do with a person, before anything is saved. */
export type Verdict = 'approve' | 'decline' | 'leaveForMe';

/**
 * Decides what approving-by-itself does with one person:
 *   - declined when declining by itself is on and they match ANY decline condition;
 *   - approved when approving by itself is on and they pass EVERY approve condition;
 *   - otherwise left for the owner to decide by hand.
 * Declining is checked first: a person the owner never wants in is not let in by a looser approve rule.
 */
export function verdictFor(group: GroupSetup, request: MemberRequest, context: SavingContext): Verdict {
  const { automation } = group;
  const holds = (condition: Condition): boolean => conditionHolds(condition, columnValue(group, condition.columnId, request, context));

  const hasDeclineConditions = automation.declineWhenAny.length > 0;
  if (automation.declinesByItself && hasDeclineConditions && automation.declineWhenAny.some(holds)) {
    return 'decline';
  }
  if (automation.approvesByItself && automation.approveWhenAll.every(holds)) {
    return 'approve';
  }
  return 'leaveForMe';
}

/** Whether a value passes one condition. Comparisons ignore capitals and the spaces around the text. */
export function conditionHolds(condition: Condition, value: string): boolean {
  const actual = value.trim().toLowerCase();
  const expected = condition.text.trim().toLowerCase();

  switch (condition.test) {
    case 'isFilledIn':
      return actual.length > 0;
    case 'isEmpty':
      return actual.length === 0;
    case 'contains':
      return expected.length > 0 && actual.includes(expected);
    case 'doesNotContain':
      return expected.length === 0 || !actual.includes(expected);
    case 'is':
      return actual === expected;
    case 'isNot':
      return actual !== expected;
  }
}
