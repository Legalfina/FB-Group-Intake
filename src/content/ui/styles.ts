// The look of everything the extension draws on Facebook. It lives inside shadow roots, so Facebook's styles cannot
// reach in and ours cannot leak out: a Facebook redesign, dark mode or a narrow window cannot break it.
//
// Colors are Legalfina's: its purple on white (or on a deep purple-gray when Facebook is dark). Flat fills, one
// level of boxes, no gradients. The Save & approve button on each card is the exception: it borrows the font, text
// color, height and corners of Facebook's own buttons (page-look.ts hands them in as --page-button-* properties),
// so it looks at home beside Approve and Decline.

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
  /* The filled buttons: white words on our purple, in light and dark alike (Facebook's own buttons do the same). */
  --primary: #5b3be0;
  --primary-hover: #4926c0;
  --on-primary: #ffffff;
  --good: #1d7a4f;
  --good-soft: #e3f4ec;
  --bad: #b3261e;
  --bad-soft: #fbe9e7;
  --shadow: 0 14px 40px rgba(31, 26, 46, 0.24);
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
  --primary: #6d50f0;
  --primary-hover: #7c62ff;
  --good: #6fd3a2;
  --good-soft: #1d3a2e;
  --bad: #ff8a80;
  --bad-soft: #46211f;
  --shadow: 0 14px 40px rgba(0, 0, 0, 0.6);
}

/* Our button's place in Facebook's action bar: first, centered on the row, a gap before Approve. */
:host(fb-group-intake-button) {
  display: inline-flex;
  align-items: center;
  align-self: center;
  flex: 0 0 auto;
  margin-inline-end: 8px;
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
  background: var(--primary);
  color: var(--on-primary);
}

.primary:hover:not(:disabled) {
  background: var(--primary-hover);
}

.quiet {
  background: var(--surface-soft);
  color: var(--ink);
}

.quiet:hover:not(:disabled) {
  background: var(--rule);
}

/* ---- Each card's Save & approve, dressed like Facebook's own buttons ---- */

.save-button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: var(--page-button-height, 36px);
  padding: 0 14px 0 7px;
  border-radius: var(--page-button-radius, 6px);
  font-family: var(--page-button-font-family, 'Segoe UI Historic', 'Segoe UI', Helvetica, Arial, sans-serif);
  font-size: var(--page-button-font-size, 15px);
  font-weight: var(--page-button-font-weight, 600);
  line-height: var(--page-button-line-height, 20px);
  color: var(--page-button-text, var(--on-primary));
  /* Our purple: Facebook's button text (white) reads on it in light and dark alike. */
  background: var(--primary);
}

.save-button:hover:not(:disabled) {
  background: var(--primary-hover);
}

.save-button:focus-visible {
  outline: 3px solid #8f76ff;
}

/* The icon's dark outlines need a light tile under it. */
.button-mark {
  width: 22px;
  height: 22px;
  padding: 2px;
  border-radius: 6px;
  background: #ffffff;
  flex: none;
}

/* ---- The banner, docked at the bottom of the window ---- */

.banner {
  position: fixed;
  left: 50%;
  bottom: 20px;
  transform: translateX(-50%);
  z-index: 2147483000;
  width: min(1040px, calc(100vw - 32px));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px 20px;
  /* Room on the right for the close button in the corner. */
  padding: 20px 64px 20px 20px;
  background: var(--surface);
  border: 1px solid var(--rule);
  border-radius: 22px;
  box-shadow: var(--shadow);
  font-size: 15px;
}

.banner.is-stopped {
  border: 2px solid var(--bad);
}

/* The icon's dark outlines need a light tile under them, whatever Facebook's mode is. */
.mark {
  width: 56px;
  height: 56px;
  padding: 6px;
  border-radius: 15px;
  background: #ffffff;
  border: 1px solid var(--rule);
  flex: none;
}

.words {
  flex: 1 1 300px;
  min-width: 0;
}

.title {
  font-weight: 750;
  font-size: 20px;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.detail {
  margin-top: 3px;
  color: var(--muted);
  font-size: 15px;
  overflow-wrap: anywhere;
}

.is-stopped .title {
  color: var(--bad);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.banner .actions button:not(.icon-button) {
  padding: 13px 24px;
  font-size: 16px;
}

.chip {
  display: inline-block;
  margin-left: 10px;
  padding: 2px 11px;
  border-radius: 999px;
  background: var(--surface-soft);
  color: var(--purple-strong);
  font-size: 13px;
  font-weight: 650;
  vertical-align: 2px;
}

.spinner {
  width: 18px;
  height: 18px;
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
  width: 46px;
  height: 46px;
  padding: 0;
  display: inline-grid;
  place-items: center;
  background: var(--surface-soft);
  color: var(--ink);
}

.icon-button:hover {
  background: var(--rule);
}

.icon-button svg {
  width: 20px;
  height: 20px;
}

.close-button {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 36px;
  height: 36px;
  padding: 0;
  display: grid;
  place-items: center;
  background: transparent;
  color: var(--muted);
}

.close-button:hover {
  background: var(--surface-soft);
  color: var(--ink);
}

.close-button svg {
  width: 18px;
  height: 18px;
}

/* ---- The banner once closed: a small button at the bottom right ---- */

.collapsed {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2147483000;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 7px 16px 7px 7px;
  background: var(--surface);
  color: var(--ink);
  border: 1px solid var(--rule);
  box-shadow: var(--shadow);
  font-size: 14px;
}

.collapsed:hover {
  background: var(--surface-soft);
}

.collapsed-mark {
  width: 32px;
  height: 32px;
  padding: 3px;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid var(--rule);
  flex: none;
}

/* ---- The row at the end of each person's card: what became of them ---- */

.card-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin: 10px 0 2px;
}

.note {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 14px;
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

@media (max-width: 640px) {
  .banner {
    padding: 16px 52px 16px 16px;
  }

  .mark {
    width: 44px;
    height: 44px;
  }

  .title {
    font-size: 17px;
  }
}
`;
