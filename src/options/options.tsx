// The options page: a sidebar of the owner's groups, and the chosen group's setup beside it.
import { render, type JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { isReadyToSave } from '../destinations/readiness';
import type { GroupSetup } from '../shared/types';
import { AboutPage } from './about-page';
import { GroupPage } from './group-page';
import { HistoryPage } from './history-page';
import { useStoredData } from './use-settings';

/** What the main area shows. Kept in the address (after #) so a reload or a link lands on the same place. */
type Place = { kind: 'group'; groupKey: string } | { kind: 'history' } | { kind: 'about' } | { kind: 'start' };

function placeFromAddress(): Place {
  const fragment = new URLSearchParams(location.hash.replace(/^#/, ''));
  const groupKey = fragment.get('group');
  if (groupKey) {
    return { kind: 'group', groupKey };
  }
  if (fragment.has('history')) {
    return { kind: 'history' };
  }
  if (fragment.has('about')) {
    return { kind: 'about' };
  }
  return { kind: 'start' };
}

function addressOf(place: Place): string {
  switch (place.kind) {
    case 'group':
      return `#group=${encodeURIComponent(place.groupKey)}`;
    case 'history':
      return '#history';
    case 'about':
      return '#about';
    case 'start':
      return '#';
  }
}

function usePlace(): Place {
  const [place, setPlace] = useState<Place>(placeFromAddress());
  useEffect(() => {
    const follow = (): void => setPlace(placeFromAddress());
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  return place;
}

function GroupLink({ group, isCurrent }: { group: GroupSetup; isCurrent: boolean }): JSX.Element {
  const stateClass = !group.isOn ? 'is-off' : isReadyToSave(group) ? 'is-ready' : 'is-waiting';
  return (
    <a class={isCurrent ? 'nav-link is-current' : 'nav-link'} href={addressOf({ kind: 'group', groupKey: group.groupKey })}>
      <span class={`state-dot ${stateClass}`} aria-hidden="true" />
      <span class="nav-words">{group.groupName}</span>
    </a>
  );
}

function Welcome(): JSX.Element {
  return (
    <div class="page">
      <section class="welcome">
        <img class="welcome-picture" src="images/welcome.svg" alt="" />
        <h1>Open your group's member requests to begin</h1>
        <p class="lead">
          Go to your Facebook group, open <strong>Member requests</strong>, and come back. The group appears here with its questions already
          listed, ready for you to choose where the answers go.
        </p>
        <a class="button is-primary is-large" href="https://www.facebook.com/groups/feed/" target="_blank" rel="noreferrer">
          Open my Facebook groups
        </a>
        <p class="hint">You need to be an admin or moderator of the group to see its member requests.</p>
      </section>
    </div>
  );
}

function App(): JSX.Element | null {
  const { settings, history, isLoaded } = useStoredData();
  const place = usePlace();
  if (!isLoaded) {
    return null;
  }

  // With nothing chosen, the first group is shown; with no groups yet, the welcome.
  const firstGroup = settings.groups[0];
  const shownPlace: Place = place.kind === 'start' && firstGroup ? { kind: 'group', groupKey: firstGroup.groupKey } : place;
  const shownGroup = shownPlace.kind === 'group' ? settings.groups.find(group => group.groupKey === shownPlace.groupKey) : undefined;

  return (
    <div class="layout">
      <nav class="sidebar" aria-label="Sections">
        <a class="brand" href="#">
          <img src="icons/icon-128.png" alt="" />
          <span>
            <span class="brand-name">Facebook Group Intake Tool</span>
            <span class="brand-by">Free, by Legalfina</span>
          </span>
        </a>

        <div class="nav-heading">Your groups</div>
        {settings.groups.length === 0 ? <p class="nav-empty">None yet</p> : null}
        {settings.groups.map(group => (
          <GroupLink key={group.groupKey} group={group} isCurrent={shownGroup?.groupKey === group.groupKey} />
        ))}

        <div class="nav-heading">More</div>
        <a class={shownPlace.kind === 'history' ? 'nav-link is-current' : 'nav-link'} href={addressOf({ kind: 'history' })}>
          <span class="nav-words">History</span>
          {history.length > 0 ? <span class="nav-count">{history.length}</span> : null}
        </a>
        <a class={shownPlace.kind === 'about' ? 'nav-link is-current' : 'nav-link'} href={addressOf({ kind: 'about' })}>
          <span class="nav-words">Help and open source</span>
        </a>
      </nav>

      <main class="main">
        {shownPlace.kind === 'history' ? <HistoryPage history={history} settings={settings} /> : null}
        {shownPlace.kind === 'about' ? <AboutPage settings={settings} /> : null}
        {shownPlace.kind === 'group' && shownGroup ? <GroupPage key={shownGroup.groupKey} group={shownGroup} settings={settings} /> : null}
        {(shownPlace.kind === 'group' && !shownGroup) || shownPlace.kind === 'start' ? <Welcome /> : null}
      </main>
    </div>
  );
}

const root = document.getElementById('app');
if (root) {
  render(<App />, root);
}
