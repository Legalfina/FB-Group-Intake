// The options page: a sidebar with the chosen group's pages and places to save, and the chosen page beside it.
import { render, type JSX } from 'preact';
import { ExternalLink } from 'lucide-preact';
import { AboutPage } from './about-page';
import { GroupPage } from './group-page';
import { HistoryPage } from './history-page';
import { usePlace, type Place } from './navigation';
import { Sidebar } from './sidebar';
import { useStoredData } from './use-settings';

function Welcome(): JSX.Element {
  return (
    <div class="page">
      <section class="welcome">
        <img class="welcome-picture" src="images/welcome.svg" alt="" />
        <h1>Open your group's member requests to begin</h1>
        <p class="lead">
          Open <strong>Member requests</strong> in your Facebook group. The group shows up here with its questions, ready for you to choose
          where the answers go.
        </p>
        <a class="button is-primary is-large" href="https://www.facebook.com/groups/feed/" target="_blank" rel="noreferrer">
          Open my Facebook groups
          <ExternalLink size={16} strokeWidth={2.25} aria-hidden="true" />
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

  // With nothing chosen, the first group's overview is shown; with no groups yet, the welcome.
  const firstGroup = settings.groups[0];
  const isStartWithAGroup = place.kind === 'start' && firstGroup != null;
  const shownPlace: Place = isStartWithAGroup ? { kind: 'group', groupKey: firstGroup.groupKey, view: { kind: 'overview' } } : place;
  const shownGroup = shownPlace.kind === 'group' ? settings.groups.find(group => group.groupKey === shownPlace.groupKey) : undefined;
  // History and Help keep the first group in the sidebar, so its places stay one click away.
  const sidebarGroup = shownGroup ?? (shownPlace.kind === 'group' ? undefined : firstGroup);

  return (
    <div class="layout">
      <Sidebar settings={settings} history={history} place={shownPlace} group={sidebarGroup} />
      <main class="main">
        {shownPlace.kind === 'history' ? <HistoryPage history={history} settings={settings} /> : null}
        {shownPlace.kind === 'help' ? <AboutPage /> : null}
        {shownPlace.kind === 'group' && shownGroup ? (
          <GroupPage key={shownGroup.groupKey} group={shownGroup} settings={settings} history={history} view={shownPlace.view} />
        ) : null}
        {(shownPlace.kind === 'group' && !shownGroup) || shownPlace.kind === 'start' ? <Welcome /> : null}
      </main>
    </div>
  );
}

const root = document.getElementById('app');
if (root) {
  render(<App />, root);
}
