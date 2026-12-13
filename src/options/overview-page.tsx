// A group at a glance: what is saved, where it goes, how people are approved, what to do next, and who was saved last.
import type { JSX } from 'preact';
import {
  ArrowRight,
  Ban,
  Check,
  CircleCheck,
  CircleX,
  ExternalLink,
  FlaskConical,
  Hand,
  ListChecks,
  Rocket,
  ScrollText,
  Trash,
  UserCheck,
  Zap
} from 'lucide-preact';
import type { GroupSetup, HistoryEntry } from '../shared/types';
import { BrandMark } from './brand-mark';
import { brandOf } from './brands';
import { Card, Pill, Switch, TextBox } from './controls';
import { groupStateOf, healthOf, timeAgo, type GroupState } from './destination-health';
import { IconTile } from './icons';
import { memberRequestsAddress } from './links';
import { addressOf, groupAddress } from './navigation';
import { GroupAvatar } from './sidebar';
import { changeGroup, removeGroup } from './use-settings';

const STATE_LEADS: Record<GroupState, string> = {
  off: 'Switched off: the extension leaves this group\'s member requests alone.',
  noPlace: 'Add a place to save, and each person you approve is saved there first.',
  needsAttention: 'A place to save needs attention before people can be approved.',
  ready: 'Ready. Each person is saved first, then approved.'
};

const STATE_PILLS: Record<GroupState, { tone: 'good' | 'bad' | 'wait' | 'plain'; words: string }> = {
  off: { tone: 'plain', words: 'Off' },
  noPlace: { tone: 'wait', words: 'Needs a place' },
  needsAttention: { tone: 'bad', words: 'Needs attention' },
  ready: { tone: 'good', words: 'Ready' }
};

/** How people are approved, in a few words, with its picture. */
function approvingSummary(group: GroupSetup): { icon: typeof Zap; title: string; words: string } {
  if (group.isPracticeRun) {
    return { icon: FlaskConical, title: 'Practice run', words: 'Saved, never approved' };
  }
  if (group.automation.approvesByItself) {
    const conditionCount = group.automation.approveWhenAll.length;
    const words = conditionCount === 0 ? 'Everyone who can be saved' : `When ${conditionCount} ${conditionCount === 1 ? 'rule passes' : 'rules pass'}`;
    return { icon: Zap, title: 'By itself', words };
  }
  return { icon: Hand, title: 'When you press it', words: 'Save & approve on Facebook' };
}

/** The three steps a person goes through, as three linked tiles. */
function Flow({ group, history }: { group: GroupSetup; history: HistoryEntry[] }): JSX.Element {
  const savedColumns = group.columns.filter(column => column.isSaved);
  const shownColumnNames = savedColumns.slice(0, 4).map(column => column.name);
  const hiddenColumnCount = savedColumns.length - shownColumnNames.length;

  const placesInUse = group.destinations.filter(destination => destination.isOn);
  const failingCount = placesInUse.filter(destination => {
    const state = healthOf(destination, history).state;
    return state === 'failing' || state === 'unfinished';
  }).length;
  const placesWords =
    placesInUse.length === 0 ? 'None yet' : failingCount > 0 ? `${failingCount} ${failingCount === 1 ? 'needs' : 'need'} attention` : 'All set';

  const approving = approvingSummary(group);

  return (
    <div class="flow">
      <a class="flow-step" href={groupAddress(group.groupKey, { kind: 'answers' })}>
        <IconTile icon={ListChecks} size={40} />
        <span class="flow-number">{savedColumns.length}</span>
        <span class="flow-title">Answers saved</span>
        <span class="flow-chips">
          {shownColumnNames.map(name => (
            <span key={name} class="chip">
              {name}
            </span>
          ))}
          {hiddenColumnCount > 0 ? <span class="chip is-more">+{hiddenColumnCount}</span> : null}
        </span>
      </a>

      <ArrowRight size={20} strokeWidth={2} class="flow-arrow" aria-hidden="true" />

      <a
        class={failingCount > 0 ? 'flow-step is-bad' : 'flow-step'}
        href={placesInUse.length === 0 ? groupAddress(group.groupKey, { kind: 'addPlace' }) : groupAddress(group.groupKey, { kind: 'place', destinationId: placesInUse[0]!.id })}
      >
        <span class="flow-marks">
          {placesInUse.length === 0 ? <IconTile icon={Rocket} size={40} tone="wait" /> : null}
          {placesInUse.slice(0, 4).map(setup => (
            <BrandMark key={setup.id} brand={brandOf(setup)} size={40} />
          ))}
        </span>
        <span class="flow-number">{placesInUse.length}</span>
        <span class="flow-title">{placesInUse.length === 1 ? 'Place to save' : 'Places to save'}</span>
        <span class={failingCount > 0 ? 'flow-words is-bad' : 'flow-words'}>{placesWords}</span>
      </a>

      <ArrowRight size={20} strokeWidth={2} class="flow-arrow" aria-hidden="true" />

      <a class="flow-step" href={groupAddress(group.groupKey, { kind: 'approving' })}>
        <IconTile icon={approving.icon} size={40} />
        <span class="flow-title is-big">{approving.title}</span>
        <span class="flow-words">{approving.words}</span>
      </a>
    </div>
  );
}

interface NextStep {
  isDone: boolean;
  title: string;
  hint: string;
  href: string;
  opensFacebook?: boolean;
}

function nextStepsFor(group: GroupSetup, history: HistoryEntry[]): NextStep[] {
  const hasQuestions = group.columns.some(column => column.source.kind === 'answer');
  const placesInUse = group.destinations.filter(destination => destination.isOn);
  const firstPlaceNotWorking = placesInUse.find(destination => healthOf(destination, history).state !== 'working');
  const hasSavedSomeone = history.some(entry => entry.groupKey === group.groupKey);

  return [
    {
      isDone: hasQuestions,
      title: 'Find your questions',
      hint: 'Open member requests with someone waiting: their questions show up here.',
      href: memberRequestsAddress(group.groupKey),
      opensFacebook: true
    },
    {
      isDone: placesInUse.length > 0,
      title: 'Add a place to save',
      hint: 'A Google Sheet, an email list, a CRM, a chat…',
      href: groupAddress(group.groupKey, { kind: 'addPlace' })
    },
    {
      isDone: placesInUse.length > 0 && firstPlaceNotWorking == null,
      title: 'Test it',
      hint: 'Press Test on each place, before anyone is approved.',
      href: firstPlaceNotWorking ? groupAddress(group.groupKey, { kind: 'place', destinationId: firstPlaceNotWorking.id }) : groupAddress(group.groupKey, { kind: 'addPlace' })
    },
    {
      isDone: hasSavedSomeone,
      title: 'Save & approve on Facebook',
      hint: 'One person, or everyone at once from the banner.',
      href: memberRequestsAddress(group.groupKey),
      opensFacebook: true
    }
  ];
}

function NextSteps({ steps }: { steps: NextStep[] }): JSX.Element {
  return (
    <ol class="next-steps">
      {steps.map((step, position) => (
        <li key={step.title} class={step.isDone ? 'next-step is-done' : 'next-step'}>
          <span class="next-step-mark" aria-hidden="true">
            {step.isDone ? <Check size={15} strokeWidth={3} /> : position + 1}
          </span>
          <a href={step.href} target={step.opensFacebook ? '_blank' : undefined} rel={step.opensFacebook ? 'noreferrer' : undefined} class="next-step-words">
            <span class="next-step-title">{step.title}</span>
            <span class="hint">{step.hint}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

function RecentPeople({ entries }: { entries: HistoryEntry[] }): JSX.Element {
  return (
    <ul class="recent">
      {entries.map(entry => {
        const name = entry.personName || entry.duplicateCheckValue || 'Someone';
        const failure = entry.results.find(result => result.outcome.status === 'failed');
        const failureMessage = failure && failure.outcome.status === 'failed' ? `${failure.destinationName}: ${failure.outcome.message}` : '';
        return (
          <li key={entry.id} class="recent-row">
            <span class="recent-avatar" aria-hidden="true">
              {Array.from(name)[0]?.toUpperCase()}
            </span>
            <span class="recent-words">
              <span class="recent-name">{name}</span>
              <span class="hint">{entry.personName ? entry.duplicateCheckValue : ''}</span>
            </span>
            <span class="recent-when">{timeAgo(entry.savedAt)}</span>
            {!entry.wasSaved ? (
              <span class="recent-state is-bad" title={failureMessage}>
                <CircleX size={16} strokeWidth={2.25} aria-hidden="true" /> Not saved
              </span>
            ) : entry.wasApproved ? (
              <span class="recent-state is-good">
                <UserCheck size={16} strokeWidth={2.25} aria-hidden="true" /> Approved
              </span>
            ) : (
              <span class="recent-state">
                <CircleCheck size={16} strokeWidth={2.25} aria-hidden="true" /> Saved
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function OverviewPage({ group, history }: { group: GroupSetup; history: HistoryEntry[] }): JSX.Element {
  const state = groupStateOf(group, history);
  const pill = STATE_PILLS[state];
  const steps = nextStepsFor(group, history);
  const isAllDone = steps.every(step => step.isDone);
  const recentEntries = history.filter(entry => entry.groupKey === group.groupKey).slice(0, 5);

  const rename = (groupName: string): void => void changeGroup(group.groupKey, stored => (stored.groupName = groupName.trim() || stored.groupName));
  const forget = (): void => {
    const isSure = window.confirm(`Forget the setup for "${group.groupName}"? Saved people and your Facebook group are not touched.`);
    if (isSure) {
      void removeGroup(group.groupKey);
    }
  };

  return (
    <div class="page">
      <header class="page-head">
        <div class="page-picture">
          <GroupAvatar group={group} size={48} />
        </div>
        <div class="page-title">
          <div class="title-line">
            <TextBox value={group.groupName} label="Group name" className="title-box" onChange={rename} />
            <Pill tone={pill.tone}>{pill.words}</Pill>
          </div>
          <p class="lead">{STATE_LEADS[state]}</p>
        </div>
        <div class="page-actions">
          <Switch isOn={group.isOn} label="On" onChange={isOn => void changeGroup(group.groupKey, stored => (stored.isOn = isOn))} />
          <a class="button is-primary" href={memberRequestsAddress(group.groupKey)} target="_blank" rel="noreferrer">
            Member requests
            <ExternalLink size={15} strokeWidth={2.25} aria-hidden="true" />
          </a>
        </div>
      </header>

      <Flow group={group} history={history} />

      {isAllDone ? null : (
        <Card title="Next steps" icon={Rocket}>
          <NextSteps steps={steps} />
        </Card>
      )}

      <Card
        title="Latest people"
        icon={ScrollText}
        actions={
          <a class="link-button" href={addressOf({ kind: 'history' })}>
            All history
          </a>
        }
      >
        {recentEntries.length === 0 ? (
          <div class="empty">
            <Ban size={18} strokeWidth={2} aria-hidden="true" />
            Nobody saved yet. People show up here as you approve them.
          </div>
        ) : (
          <RecentPeople entries={recentEntries} />
        )}
      </Card>

      <footer class="page-foot">
        <button type="button" class="link-button is-danger" onClick={forget}>
          <Trash size={15} strokeWidth={2} aria-hidden="true" />
          Forget this group's setup
        </button>
      </footer>
    </div>
  );
}
