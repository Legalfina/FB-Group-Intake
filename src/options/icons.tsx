// The pictures that say what each thing is at a glance, from the open Lucide icon set (ISC, lucide-preact on npm).
// Every choice is made here, so one kind of thing always gets one picture.
import type { JSX } from 'preact';
import {
  Calendar,
  CircleCheck,
  CircleDashed,
  CircleExclamationPoint,
  CirclePower,
  Clock,
  Contact,
  Hash,
  Info,
  Link,
  Mail,
  MessageCircleQuestionMark,
  MessagesSquare,
  Sheet,
  Tag,
  User,
  UserRound,
  Users,
  Workflow,
  type LucideIcon
} from 'lucide-preact';
import type { ColumnSource } from '../shared/types';
import type { OptionGroup } from './destination-options';
import type { HealthState } from './destination-health';

/** What each kind of column holds. */
export const SOURCE_ICONS: Record<ColumnSource['kind'], LucideIcon> = {
  name: User,
  firstName: UserRound,
  lastName: UserRound,
  email: Mail,
  answer: MessageCircleQuestionMark,
  profileUrl: Link,
  userId: Hash,
  details: Info,
  requestedAgo: Clock,
  groupName: Users,
  savedAt: Calendar,
  fixedText: Tag
};

/** The kinds of tools in the "Add a place" page. */
export const OPTION_GROUP_ICONS: Record<OptionGroup, LucideIcon> = {
  'Spreadsheets': Sheet,
  'Email marketing': Mail,
  'CRMs': Contact,
  'Automation': Workflow,
  'Team chat': MessagesSquare
};

const HEALTH_ICONS: Record<HealthState, LucideIcon> = {
  off: CirclePower,
  unfinished: CircleDashed,
  untested: CircleDashed,
  working: CircleCheck,
  failing: CircleExclamationPoint
};

export const HEALTH_WORDS: Record<HealthState, string> = {
  off: 'Off',
  unfinished: 'Not finished',
  untested: 'Not tested',
  working: 'Working',
  failing: 'Failed'
};

/** A place's state as a small colored icon (its words are given to screen readers and as a tooltip). */
export function HealthIcon({ state, size = 16 }: { state: HealthState; size?: number }): JSX.Element {
  const Icon = HEALTH_ICONS[state];
  return (
    <span class={`health-icon is-${state}`} title={HEALTH_WORDS[state]} role="img" aria-label={HEALTH_WORDS[state]}>
      <Icon size={size} strokeWidth={2.25} aria-hidden="true" />
    </span>
  );
}

/** An icon on a soft tile: the picture that starts a section or a row. */
export function IconTile({ icon: Icon, tone = 'purple', size = 34 }: { icon: LucideIcon; tone?: 'purple' | 'good' | 'bad' | 'wait' | 'plain'; size?: number }): JSX.Element {
  return (
    <span class={`icon-tile is-${tone}`} style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true">
      <Icon size={Math.round(size * 0.52)} strokeWidth={2} />
    </span>
  );
}
