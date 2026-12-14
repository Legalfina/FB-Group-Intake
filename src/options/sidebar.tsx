// The sidebar: the chosen group, its pages, every place it saves to with how each is doing, then History and Help.
import type { ComponentChildren, JSX } from 'preact';
import { ChevronsUpDown, LayoutDashboard, LifeBuoy, ListChecks, Plus, ScrollText, Zap, type LucideIcon } from 'lucide-preact';
import { destinationFor } from '../destinations';
import type { GroupSetup, HistoryEntry, Settings } from '../shared/types';
import { BrandMark } from './brand-mark';
import { brandOf } from './brands';
import { groupStateOf, healthOf, type GroupState } from './destination-health';
import { HealthIcon } from './icons';
import { addressOf, goTo, groupAddress, type GroupView, type Place } from './navigation';
import { Wordmark } from './wordmark';

const GROUP_STATE_WORDS: Record<GroupState, string> = {
  off: 'Switched off',
  noPlace: 'No place to save yet',
  needsAttention: 'Needs attention',
  ready: 'Ready'
};

/** The old dot classes (shared with the popup): ready is green, off is gray, everything else is amber. */
const GROUP_STATE_DOTS: Record<GroupState, string> = {
  off: 'is-off',
  noPlace: 'is-waiting',
  needsAttention: 'is-bad',
  ready: 'is-ready'
};

/** A group's picture: its own picture from Facebook once the page script has copied it, until then the first letter of its name. */
export function GroupAvatar({ group, size = 36 }: { group: GroupSetup; size?: number }): JSX.Element {
  const hasPicture = group.picture?.startsWith('data:image/') ?? false;
  if (hasPicture) {
    return <img class="group-avatar is-picture" src={group.picture} width={size} height={size} alt="" />;
  }

  const firstLetter = Array.from(group.groupName.trim())[0]?.toUpperCase() ?? '?';
  return (
    <span class="group-avatar" style={{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.45)}px` }} aria-hidden="true">
      {firstLetter}
    </span>
  );
}

function NavLink(props: { href: string; isCurrent: boolean; icon?: LucideIcon; picture?: ComponentChildren; title?: string; end?: ComponentChildren; children: ComponentChildren }): JSX.Element {
  const Icon = props.icon;
  return (
    <a class={props.isCurrent ? 'nav-link is-current' : 'nav-link'} href={props.href} title={props.title} aria-current={props.isCurrent ? 'page' : undefined}>
      {Icon ? <Icon size={18} strokeWidth={2} class="nav-icon" aria-hidden="true" /> : props.picture}
      <span class="nav-words">{props.children}</span>
      {props.end}
    </a>
  );
}

/** The chosen group, with a way to switch to another when there are several. */
function GroupSwitcher({ settings, group, history }: { settings: Settings; group: GroupSetup; history: HistoryEntry[] }): JSX.Element {
  const state = groupStateOf(group, history);
  const hasOtherGroups = settings.groups.length > 1;
  return (
    <div class={hasOtherGroups ? 'group-switcher can-switch' : 'group-switcher'}>
      <GroupAvatar group={group} />
      <span class="group-switcher-words">
        <span class="group-switcher-name">{group.groupName}</span>
        <span class="group-switcher-state">
          <span class={`state-dot ${GROUP_STATE_DOTS[state]}`} aria-hidden="true" />
          {GROUP_STATE_WORDS[state]}
        </span>
      </span>
      {hasOtherGroups ? (
        <>
          <ChevronsUpDown size={16} strokeWidth={2} class="group-switcher-chevron" aria-hidden="true" />
          {/* An invisible list over the whole box: the browser's own menu, which works with a keyboard and a screen reader. */}
          <select class="group-switcher-select" aria-label="Switch group" value={group.groupKey} onChange={event => goTo(groupAddress(event.currentTarget.value))}>
            {settings.groups.map(candidate => (
              <option key={candidate.groupKey} value={candidate.groupKey}>
                {candidate.groupName}
              </option>
            ))}
          </select>
        </>
      ) : null}
    </div>
  );
}

function approvingBadge(group: GroupSetup): string | null {
  if (group.isPracticeRun) return 'Practice';
  if (group.automation.approvesByItself) return 'Auto';
  return null;
}

function GroupNav({ group, view, history }: { group: GroupSetup; view: GroupView | null; history: HistoryEntry[] }): JSX.Element {
  const savedColumnCount = group.columns.filter(column => column.isSaved).length;
  const badge = approvingBadge(group);
  const isAddingPlace = view?.kind === 'addPlace';

  return (
    <>
      <div class="nav-list">
        <NavLink href={groupAddress(group.groupKey)} isCurrent={view?.kind === 'overview'} icon={LayoutDashboard}>
          Overview
        </NavLink>
        <NavLink
          href={groupAddress(group.groupKey, { kind: 'answers' })}
          isCurrent={view?.kind === 'answers'}
          icon={ListChecks}
          end={<span class="nav-count">{savedColumnCount}</span>}
        >
          Answers to save
        </NavLink>
        <NavLink
          href={groupAddress(group.groupKey, { kind: 'approving' })}
          isCurrent={view?.kind === 'approving'}
          icon={Zap}
          end={badge ? <span class="nav-count is-accent">{badge}</span> : null}
        >
          Approving
        </NavLink>
      </div>

      <div class="nav-heading">
        <span>Places to save</span>
        <a class="nav-heading-add" href={groupAddress(group.groupKey, { kind: 'addPlace' })} title="Add a place to save" aria-label="Add a place to save">
          <Plus size={16} strokeWidth={2.25} aria-hidden="true" />
        </a>
      </div>
      <div class="nav-list">
        {group.destinations.map(setup => {
          const health = healthOf(setup, history);
          const name = destinationFor(setup).nameOf(setup);
          const isCurrent = view?.kind === 'place' && view.destinationId === setup.id;
          return (
            <NavLink
              key={setup.id}
              href={groupAddress(group.groupKey, { kind: 'place', destinationId: setup.id })}
              isCurrent={isCurrent}
              picture={<BrandMark brand={brandOf(setup)} size={22} />}
              title={`${name}: ${health.message}`}
              end={<HealthIcon state={health.state} />}
            >
              {name}
            </NavLink>
          );
        })}
        <a class={isAddingPlace ? 'nav-link is-add is-current' : 'nav-link is-add'} href={groupAddress(group.groupKey, { kind: 'addPlace' })}>
          <span class="nav-add-icon" aria-hidden="true">
            <Plus size={14} strokeWidth={2.5} />
          </span>
          <span class="nav-words">{group.destinations.length === 0 ? 'Add your first place' : 'Add a place'}</span>
        </a>
      </div>
    </>
  );
}

export function Sidebar({ settings, history, place, group }: { settings: Settings; history: HistoryEntry[]; place: Place; group: GroupSetup | undefined }): JSX.Element {
  const view = place.kind === 'group' ? place.view : null;
  const failedSaves = history.filter(entry => !entry.wasSaved).length;

  return (
    <nav class="sidebar" aria-label="Sections">
      <a class="brand" href="#">
        <img src="icons/icon-128.png" alt="" />
        <span>
          <Wordmark />
          <span class="brand-by">Free, by Legalfina</span>
        </span>
      </a>

      {group ? (
        <>
          <GroupSwitcher settings={settings} group={group} history={history} />
          <GroupNav group={group} view={view} history={history} />
        </>
      ) : (
        <p class="nav-empty">Your groups show up here once you open their member requests on Facebook.</p>
      )}

      <div class="nav-list nav-bottom">
        <NavLink
          href={addressOf({ kind: 'history' })}
          isCurrent={place.kind === 'history'}
          icon={ScrollText}
          title={failedSaves > 0 ? `${failedSaves} not saved everywhere` : undefined}
          end={
            failedSaves > 0 ? (
              <span class="nav-count is-bad">{failedSaves} failed</span>
            ) : history.length > 0 ? (
              <span class="nav-count">{history.length}</span>
            ) : null
          }
        >
          History
        </NavLink>
        <NavLink href={addressOf({ kind: 'help' })} isCurrent={place.kind === 'help'} icon={LifeBuoy}>
          Help
        </NavLink>
      </div>
    </nav>
  );
}
