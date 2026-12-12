import type { GroupSetup } from '../shared/types';
import { destinationFor } from './index';

/** Whether the group has somewhere to save people: at least one destination switched on, and none half set up. */
export function isReadyToSave(group: GroupSetup): boolean {
  const destinationsInUse = group.destinations.filter(destination => destination.isOn);
  const everyOneIsComplete = destinationsInUse.every(destination => destinationFor(destination).whatIsMissing(destination) == null);
  return destinationsInUse.length > 0 && everyOneIsComplete;
}
