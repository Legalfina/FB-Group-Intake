// Every kind of destination the extension knows. To add one: write its file, add its setup to
// shared/types.ts (DestinationSetup), list it here, and give it a card on the options page
// (docs/adding-a-destination.md walks through it).
import type { DestinationKind, DestinationSetup } from '../shared/types';
import type { Destination } from './destination';
import { chatDestination } from './chat';
import { googleSheet } from './google-sheet';
import { serviceDestination } from './service-destination';
import { webAddress } from './web-address';

const DESTINATIONS: { [Kind in DestinationKind]: Destination<Extract<DestinationSetup, { kind: Kind }>> } = {
  googleSheet,
  webAddress,
  service: serviceDestination,
  chat: chatDestination
};

/** The code that handles a setup's kind. */
export function destinationFor<TSetup extends DestinationSetup>(setup: TSetup): Destination<TSetup> {
  return DESTINATIONS[setup.kind] as unknown as Destination<TSetup>;
}
