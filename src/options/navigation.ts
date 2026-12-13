// Where the options page is: kept in the address (after #), so a reload, the back button or a link lands on the same
// page. The background worker opens "#group=<key>" from Facebook's banner, so that address must keep working.
import { useEffect, useState } from 'preact/hooks';

/** The pages of one group's setup. */
export type GroupView =
  | { kind: 'overview' }
  | { kind: 'answers' }
  | { kind: 'approving' }
  | { kind: 'place'; destinationId: string }
  | { kind: 'addPlace' };

export type Place =
  | { kind: 'start' }
  | { kind: 'group'; groupKey: string; view: GroupView }
  | { kind: 'history' }
  | { kind: 'help' };

function groupViewFrom(fragment: URLSearchParams): GroupView {
  const destinationId = fragment.get('place');
  if (destinationId) {
    return { kind: 'place', destinationId };
  }
  switch (fragment.get('view')) {
    case 'answers':
      return { kind: 'answers' };
    case 'approving':
      return { kind: 'approving' };
    case 'add':
      return { kind: 'addPlace' };
    default:
      return { kind: 'overview' };
  }
}

export function placeFromAddress(hash: string): Place {
  const fragment = new URLSearchParams(hash.replace(/^#/, ''));
  const groupKey = fragment.get('group');
  if (groupKey) {
    return { kind: 'group', groupKey, view: groupViewFrom(fragment) };
  }
  if (fragment.has('history')) {
    return { kind: 'history' };
  }
  // "#about" is what version 1.3 called the help page.
  if (fragment.has('help') || fragment.has('about')) {
    return { kind: 'help' };
  }
  return { kind: 'start' };
}

function groupViewPart(view: GroupView): string {
  switch (view.kind) {
    case 'overview':
      return '';
    case 'answers':
      return '&view=answers';
    case 'approving':
      return '&view=approving';
    case 'addPlace':
      return '&view=add';
    case 'place':
      return `&place=${encodeURIComponent(view.destinationId)}`;
  }
}

export function addressOf(place: Place): string {
  switch (place.kind) {
    case 'group':
      return `#group=${encodeURIComponent(place.groupKey)}${groupViewPart(place.view)}`;
    case 'history':
      return '#history';
    case 'help':
      return '#help';
    case 'start':
      return '#';
  }
}

/** The address of one page of a group's setup. */
export function groupAddress(groupKey: string, view: GroupView = { kind: 'overview' }): string {
  return addressOf({ kind: 'group', groupKey, view });
}

export function goTo(address: string): void {
  location.hash = address;
}

/** The page the address names, followed as it changes. */
export function usePlace(): Place {
  const [place, setPlace] = useState<Place>(placeFromAddress(location.hash));
  useEffect(() => {
    const follow = (): void => {
      setPlace(placeFromAddress(location.hash));
      // A new page starts at its top, like a link to another page would.
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  return place;
}
