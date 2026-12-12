// The look of everything the extension draws on Facebook. It lives inside shadow roots, so Facebook's styles cannot
// reach in and ours cannot leak out: a Facebook redesign, dark mode or a narrow window cannot break it.
//
// Colors are Legalfina's: its purple on white (or on a deep purple-gray when Facebook is dark). Flat fills, one
// level of boxes, no gradients.

export const PAGE_STYLES = `
:host {
  all: initial;
  --surface: #ffffff;
  --surface-soft: #f6f3fd;
  --ink: #1f1a2e;
  --muted: #625b72;
  --rule: #e2dcf2;
  --purple: #5b3be0;
  --purple-strong: #4926c0;
  --on-purple: #ffffff;
  --good: #1d7a4f;
  --good-soft: #e3f4ec;
  --bad: #b3261e;
  --bad-soft: #fbe9e7;
  --shadow: 0 10px 30px rgba(31, 26, 46, 0.22);
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
  font-size: 14px;
  line-height: 1.4;
  color: var(--ink);
}

:host([data-dark]) {
  --surface: #262233;
  --surface-soft: #322c45;
  --ink: #f3f0fc;
  --muted: #b9b1cd;
  --rule: #423a5a;
  --purple: #8f76ff;
  --purple-strong: #a590ff;
  --on-purple: #14101f;
  --good: #6fd3a2;
  --good-soft: #1d3a2e;
  --bad: #ff8a80;
  --bad-soft: #46211f;
  --shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
}

* {
  box-sizing: border-box;
}

button {
  font: inherit;
  cursor: pointer;
  border: 0;
  border-radius: 999px;
  padding: 9px 16px;
  font-weight: 650;
  white-space: nowrap;
}

button:focus-visible {
  outline: 3px solid var(--purple);
  outline-offset: 2px;
}

button:disabled {
  opacity: 0.55;
  cursor: default;
}

.primary {
  background: var(--purple);
  color: var(--on-purple);
}

.primary:hover:not(:disabled) {
  background: var(--purple-strong);
}

.quiet {
  background: var(--surface-soft);
  color: var(--ink);
}

.quiet:hover:not(:disabled) {
  background: var(--rule);
}

/* ---- The banner, docked at the bottom of the window ---- */

.banner {
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  z-index: 2147483000;
  width: min(780px, calc(100vw - 24px));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 14px;
  padding: 12px 14px 12px 12px;
  background: var(--surface);
  border: 1px solid var(--rule);
  border-radius: 18px;
  box-shadow: var(--shadow);
}

.banner.is-stopped {
  border-color: var(--bad);
}

/* The icon's dark outlines need a light tile under them, whatever Facebook's mode is. */
.mark {
  width: 40px;
  height: 40px;
  padding: 4px;
  border-radius: 11px;
  background: #ffffff;
  border: 1px solid var(--rule);
  flex: none;
}

.words {
  flex: 1 1 240px;
  min-width: 0;
}

.title {
  font-weight: 700;
  font-size: 15px;
  overflow-wrap: anywhere;
}

.detail {
  color: var(--muted);
  font-size: 13px;
  overflow-wrap: anywhere;
}

.is-stopped .title {
  color: var(--bad);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.chip {
  display: inline-block;
  margin-left: 8px;
  padding: 1px 9px;
  border-radius: 999px;
  background: var(--surface-soft);
  color: var(--purple-strong);
  font-size: 12px;
  font-weight: 650;
  vertical-align: 1px;
}

.spinner {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 2.5px solid var(--rule);
  border-top-color: var(--purple);
  animation: turn 0.8s linear infinite;
  flex: none;
}

@keyframes turn {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .spinner {
    animation-duration: 2.4s;
  }
}

.icon-button {
  width: 36px;
  height: 36px;
  padding: 0;
  display: inline-grid;
  place-items: center;
  background: var(--surface-soft);
  color: var(--ink);
}

.icon-button svg {
  width: 18px;
  height: 18px;
}

/* ---- The row added to each person's card ---- */

.card-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin: 10px 0 2px;
}

.card-row button {
  padding: 7px 14px;
  font-size: 13px;
}

.note {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.note.is-good {
  color: var(--good);
  font-weight: 650;
}

.note.is-bad {
  color: var(--bad);
  font-weight: 650;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}
`;
