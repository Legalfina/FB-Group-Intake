// Every kind of destination the extension knows. To add one: write its file, add its setup to
// shared/types.ts (DestinationSetup), list it here, and give it a card on the options page
// (docs/adding-a-destination.md walks through it).
import type { DestinationKind, DestinationSetup } from '../shared/types';
import type { Destination } from './destination';
import { googleSheet } from './google-sheet';
import { legalfinaList } from './legalfina-list';
import { webAddress } from './web-address';

const DESTINATIONS: { [Kind in DestinationKind]: Destination<Extract<DestinationSetup, { kind: Kind }>> } = {
  legalfinaList,
  googleSheet,
  webAddress
};

/** The code that handles a setup's kind. */
export function destinationFor<TSetup extends DestinationSetup>(setup: TSetup): Destination<TSetup> {
  return DESTINATIONS[setup.kind] as unknown as Destination<TSetup>;
}
