// The small building blocks the options page is made of.
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';

/** An on/off switch with its label beside it. */
export function Switch(props: { isOn: boolean; label: string; hint?: string; onChange(isOn: boolean): void }): JSX.Element {
  return (
    <label class="switch">
      <input type="checkbox" role="switch" checked={props.isOn} onChange={event => props.onChange(event.currentTarget.checked)} />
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
 * A text box that saves when the owner leaves it or stops typing for a moment, not on every key: storage is
 * written once per edit, and a half-typed address is never tested.
 */
export function TextBox(props: {
  value: string;
  placeholder?: string;
  kind?: 'text' | 'password' | 'url' | 'number';
  isWide?: boolean;
  label?: string;
  onChange(value: string): void;
}): JSX.Element {
  const [draft, setDraft] = useState(props.value);

  // When storage changes underneath (another tab, the page script), show the stored value.
  useEffect(() => setDraft(props.value), [props.value]);

  const save = (): void => {
    if (draft !== props.value) {
      props.onChange(draft);
    }
  };

  return (
    <input
      class={props.isWide ? 'text-box is-wide' : 'text-box'}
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

/** A numbered step of the group's setup. */
export function Step(props: { number: number; title: string; lead: string; children: ComponentChildren }): JSX.Element {
  return (
    <section class="step">
      <header class="step-head">
        <span class="step-number" aria-hidden="true">
          {props.number}
        </span>
        <div>
          <h2>{props.title}</h2>
          <p class="lead">{props.lead}</p>
        </div>
      </header>
      {props.children}
    </section>
  );
}

export type PillTone = 'good' | 'bad' | 'plain';

export function Pill(props: { tone: PillTone; children: ComponentChildren }): JSX.Element {
  return <span class={`pill is-${props.tone}`}>{props.children}</span>;
}

/** A button that shows a spinner and switches itself off while its work is under way. */
export function BusyButton(props: { label: string; busyLabel: string; look?: 'primary' | 'quiet'; onClick(): Promise<void> }): JSX.Element {
  const [isBusy, setIsBusy] = useState(false);

  const run = async (): Promise<void> => {
    setIsBusy(true);
    try {
      await props.onClick();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <button type="button" class={`button is-${props.look ?? 'quiet'}`} disabled={isBusy} onClick={() => void run()}>
      {isBusy ? <span class="spinner" aria-hidden="true" /> : null}
      {isBusy ? props.busyLabel : props.label}
    </button>
  );
}
