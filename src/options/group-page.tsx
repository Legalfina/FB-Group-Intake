// One group's setup: whichever of its pages the sidebar chose.
import type { JSX } from 'preact';
import type { GroupSetup, HistoryEntry, Settings } from '../shared/types';
import { AddPlacePage } from './add-place-page';
import { AnswersPage } from './answers-page';
import { ApprovingPage } from './approving-page';
import { groupAddress, type GroupView } from './navigation';
import { OverviewPage } from './overview-page';
import { PlacePage } from './place-page';

export function GroupPage(props: { group: GroupSetup; settings: Settings; history: HistoryEntry[]; view: GroupView }): JSX.Element {
  const { group, settings, history, view } = props;

  switch (view.kind) {
    case 'overview':
      return <OverviewPage group={group} history={history} />;
    case 'answers':
      return <AnswersPage group={group} />;
    case 'approving':
      return <ApprovingPage group={group} />;
    case 'addPlace':
      return <AddPlacePage group={group} />;
    case 'place': {
      const setup = group.destinations.find(destination => destination.id === view.destinationId);
      if (!setup) {
        return (
          <div class="page">
            <p class="notice">
              That place is no longer in this group's setup. <a href={groupAddress(group.groupKey)}>Back to the overview</a>
            </p>
          </div>
        );
      }
      // Keyed by the place, so moving from one place to another starts each one's page afresh.
      return <PlacePage key={setup.id} group={group} settings={settings} history={history} setup={setup} />;
    }
  }
}
