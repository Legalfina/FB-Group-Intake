// The overview's "Next steps": a step is crossed off only when it is really done.
import { describe, expect, it } from 'vitest';
import { connectionFingerprint } from '../../src/options/destination-health';
import { groupAddress } from '../../src/options/navigation';
import { nextStepsFor, type NextStep } from '../../src/options/next-steps';
import { newGroupSetup } from '../../src/shared/storage';
import type { GroupSetup, WebAddressSetup } from '../../src/shared/types';

const webAddress: WebAddressSetup = {
  kind: 'webAddress',
  id: 'web-1',
  isOn: true,
  preset: 'other',
  label: '',
  address: '',
  method: 'POST',
  format: 'json',
  headers: ''
};

function groupWith(...places: WebAddressSetup[]): GroupSetup {
  const group = newGroupSetup('1234567890', 'Sample Group');
  group.destinations = places;
  return group;
}

/** The two steps about places to save: adding one (step 2) and testing it (step 3). */
function stepsOf(group: GroupSetup): { addPlace: NextStep; test: NextStep } {
  const [, addPlace, test] = nextStepsFor(group, []);
  return { addPlace: addPlace!, test: test! };
}

describe('next steps', () => {
  it('asks for a place to save while there is none', () => {
    const { addPlace, test } = stepsOf(groupWith());
    expect(addPlace).toMatchObject({ isDone: false, title: 'Add a place to save', href: groupAddress('1234567890', { kind: 'addPlace' }) });
    expect(test.isDone).toBe(false);
  });

  it('does not cross off a place that was added but not filled in, and says what is missing', () => {
    const { addPlace, test } = stepsOf(groupWith(webAddress));
    expect(addPlace.isDone).toBe(false);
    expect(addPlace.title).toBe('Finish setting up Web address');
    expect(addPlace.hint).toContain('Enter the web address');
    expect(addPlace.href).toBe(groupAddress('1234567890', { kind: 'place', destinationId: 'web-1' }));
    expect(test.isDone).toBe(false);
  });

  it('crosses off the place once it is filled in, and then asks for a test of it', () => {
    const filledIn = { ...webAddress, address: 'https://hooks.example.com/catch' };
    const { addPlace, test } = stepsOf(groupWith(filledIn));
    expect(addPlace).toMatchObject({ isDone: true, title: 'Add a place to save' });
    expect(test).toMatchObject({ isDone: false, href: groupAddress('1234567890', { kind: 'place', destinationId: 'web-1' }) });
  });

  it('crosses off the test once every place has worked', () => {
    const filledIn = { ...webAddress, address: 'https://hooks.example.com/catch' };
    const tested: WebAddressSetup = {
      ...filledIn,
      lastTest: { works: true, message: 'It answered.', testedAt: new Date().toISOString(), connection: connectionFingerprint(filledIn) }
    };
    expect(stepsOf(groupWith(tested)).test.isDone).toBe(true);
  });
});
