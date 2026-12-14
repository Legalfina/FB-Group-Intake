// The small building blocks the options page is made of.
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { BookOpen, ChevronDown, Info, ShieldCheck, type LucideIcon } from 'lucide-preact';
import { IconTile } from './icons';

/** An on/off switch with its label beside it. A locked one shows its state and can't be changed (its title says why). */
export function Switch(props: {
  isOn: boolean;
  label: string;
  /** What a screen reader says when the visible label is empty (the row around the switch shows its name). */
  ariaLabel?: string;
  hint?: string;
  isLocked?: boolean;
  lockedWhy?: string;
  onChange(isOn: boolean): void;
}): JSX.Element {
  return (
    <label class={props.isLocked ? 'switch is-locked' : 'switch'} title={props.isLocked ? props.lockedWhy : undefined}>
      <input
        type="checkbox"
        role="switch"
        checked={props.isOn}
        disabled={props.isLocked}
        aria-label={props.ariaLabel ?? (props.label || props.lockedWhy)}
        onChange={event => props.onChange(event.currentTarget.checked)}
      />
      <span class="switch-track" aria-hidden="true" />
      <span class="switch-words">
        <span class="switch-label">{props.label}</span>
        {props.hint ? <span class="hint">{props.hint}</span> : null}
      </span>
    </label>
  );
}

/** A labeled field. The hint under it says what to type, in a sentence. */
export function Field(props: { label: string; hint?: ComponentChildren; children: ComponentChildren }): JSX.Element {
  return (
    <label class="field">
      <span class="field-label">{props.label}</span>
      {props.children}
      {props.hint ? <span class="hint">{props.hint}</span> : null}
    </label>
  );
}

/**
 * What a box holds while the owner types, saved once when they leave it. `onChange` may answer false to refuse the
 * value: the box then shows the stored value again.
 */
function useDraft(value: string, onChange: (value: string) => void | boolean): { draft: string; setDraft(draft: string): void; save(): void } {
  const [draft, setDraft] = useState(value);

  // When storage changes underneath (another tab, the page script), show the stored value.
  useEffect(() => setDraft(value), [value]);

  const save = (): void => {
    if (draft === value) {
      return;
    }
    const wasRefused = onChange(draft) === false;
    if (wasRefused) {
      setDraft(value);
    }
  };
  return { draft, setDraft, save };
}

/**
 * A text box that saves when the owner leaves it (or presses Enter), not on every key: storage is written once per
 * edit, and a half-typed address is never tested.
 */
export function TextBox(props: {
  value: string;
  placeholder?: string;
  kind?: 'text' | 'password' | 'url' | 'number';
  isWide?: boolean;
  label?: string;
  className?: string;
  onChange(value: string): void | boolean;
}): JSX.Element {
  const { draft, setDraft, save } = useDraft(props.value, props.onChange);

  const classes = ['text-box', props.isWide ? 'is-wide' : '', props.className ?? ''].filter(Boolean).join(' ');
  return (
    <input
      class={classes}
      type={props.kind ?? 'text'}
      value={draft}
      placeholder={props.placeholder}
      aria-label={props.label}
      spellcheck={false}
      onInput={event => setDraft(event.currentTarget.value)}
      onBlur={save}
      onKeyDown={event => {
        if (event.key === 'Enter') {
          event.currentTarget.blur();
        }
      }}
    />
  );
}

/**
 * A page's title that can be renamed in place: it reads as a heading until pointed at. A long name wraps onto a
 * second line instead of being cut off, so it is a one-line text area, not a text box. Enter saves it.
 */
export function TitleBox(props: { value: string; label: string; onChange(value: string): void | boolean }): JSX.Element {
  const { draft, setDraft, save } = useDraft(props.value, props.onChange);
  return (
    <textarea
      class="text-box title-box"
      rows={1}
      value={draft}
      aria-label={props.label}
      spellcheck={false}
      // A name is one line: a line break pasted into it becomes a space.
      onInput={event => setDraft(event.currentTarget.value.replace(/\s*\n\s*/g, ' '))}
      onBlur={save}
      onKeyDown={event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
    />
  );
}

/** The top of every page: its picture, its title, one short line, and the page's main buttons on the right. */
export function PageHeader(props: { picture: ComponentChildren; title: ComponentChildren; lead?: ComponentChildren; actions?: ComponentChildren }): JSX.Element {
  return (
    <header class="page-head">
      <div class="page-picture">{props.picture}</div>
      <div class="page-title">
        <h1>{props.title}</h1>
        {props.lead ? <p class="lead">{props.lead}</p> : null}
      </div>
      {props.actions ? <div class="page-actions">{props.actions}</div> : null}
    </header>
  );
}

/** A white card that holds one part of a page. */
export function Card(props: { title?: string; icon?: LucideIcon; actions?: ComponentChildren; className?: string; children: ComponentChildren }): JSX.Element {
  const hasHead = props.title != null || props.actions != null;
  return (
    <section class={props.className ? `card ${props.className}` : 'card'}>
      {hasHead ? (
        <header class="card-head">
          {props.icon ? <props.icon size={17} strokeWidth={2} aria-hidden="true" class="card-head-icon" /> : null}
          {props.title ? <h2>{props.title}</h2> : null}
          {props.actions ? <div class="card-actions">{props.actions}</div> : null}
        </header>
      ) : null}
      {props.children}
    </section>
  );
}

/**
 * One setting on one line: a picture, a name, a short hint, and its control on the right. What the setting opens up
 * (conditions, a number) goes underneath as children.
 */
export function SettingRow(props: { icon: LucideIcon; title: string; hint?: string; tip?: string; control: ComponentChildren; children?: ComponentChildren }): JSX.Element {
  return (
    <div class="setting">
      <div class="setting-line">
        <IconTile icon={props.icon} size={34} />
        <div class="setting-words">
          <span class="setting-title">
            {props.title}
            {props.tip ? <InfoTip text={props.tip} /> : null}
          </span>
          {props.hint ? <span class="hint">{props.hint}</span> : null}
        </div>
        <div class="setting-control">{props.control}</div>
      </div>
      {props.children ? <div class="setting-more">{props.children}</div> : null}
    </div>
  );
}

export interface SegmentedChoice<TValue extends string> {
  value: TValue;
  label: string;
  /** Said as a tooltip. */
  hint?: string;
}

/** A row of joined buttons, exactly one of them chosen: for two or three short choices. */
export function Segmented<TValue extends string>(props: { label: string; value: TValue; choices: SegmentedChoice<TValue>[]; onChange(value: TValue): void }): JSX.Element {
  return (
    <div class="segmented" role="radiogroup" aria-label={props.label}>
      {props.choices.map(choice => {
        const isChosen = choice.value === props.value;
        return (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={isChosen}
            title={choice.hint}
            class={isChosen ? 'segment is-chosen' : 'segment'}
            onClick={() => props.onChange(choice.value)}
          >
            {choice.label}
          </button>
        );
      })}
    </div>
  );
}

/** Numbered setup steps, folded away once the owner no longer needs them. */
export function HowTo(props: { title: string; isOpenAtFirst: boolean; children: ComponentChildren }): JSX.Element {
  return (
    <details class="how-to" open={props.isOpenAtFirst}>
      <summary>
        <BookOpen size={16} strokeWidth={2} aria-hidden="true" />
        <span>{props.title}</span>
        <ChevronDown size={16} strokeWidth={2} class="how-to-chevron" aria-hidden="true" />
      </summary>
      <div class="how-to-body">{props.children}</div>
    </details>
  );
}

/** A small (i) that explains more when pointed at, for what most people never need to read. */
export function InfoTip({ text }: { text: string }): JSX.Element {
  return (
    <span class="info-tip" title={text} aria-label={text} role="img">
      <Info size={15} strokeWidth={2} aria-hidden="true" />
    </span>
  );
}

export type PillTone = 'good' | 'bad' | 'wait' | 'plain';

export function Pill(props: { tone: PillTone; children: ComponentChildren }): JSX.Element {
  return <span class={`pill is-${props.tone}`}>{props.children}</span>;
}

/**
 * A button that shows a spinner and switches itself off while its work is under way. One that can't be used yet
 * (`isUnavailable`) is still shown, switched off, and its `title` says why.
 */
export function BusyButton(props: {
  label: string;
  busyLabel: string;
  look?: 'primary' | 'quiet';
  icon?: LucideIcon;
  isUnavailable?: boolean;
  title?: string;
  onClick(): Promise<void>;
}): JSX.Element {
  const [isBusy, setIsBusy] = useState(false);

  const run = async (): Promise<void> => {
    setIsBusy(true);
    try {
      await props.onClick();
    } finally {
      setIsBusy(false);
    }
  };

  const Icon = props.icon;
  return (
    <button type="button" class={`button is-${props.look ?? 'quiet'}`} disabled={isBusy || props.isUnavailable} title={props.title} onClick={() => void run()}>
      {isBusy ? <span class="spinner" aria-hidden="true" /> : Icon ? <Icon size={16} strokeWidth={2.25} aria-hidden="true" /> : null}
      {isBusy ? props.busyLabel : props.label}
    </button>
  );
}

/** A quiet promise at the bottom of a card ("Nothing is overwritten"), with a shield before it. */
export function Footnote({ children }: { children: ComponentChildren }): JSX.Element {
  return (
    <p class="footnote">
      <ShieldCheck size={15} strokeWidth={2} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
