// Small helpers for reading text out of Facebook's markup. Nothing here looks at class names or styles: Facebook
// renames its classes with every release, and they differ between light mode, dark mode and screen sizes.

/** Text with every run of spaces and line breaks folded to one space. */
export function tidyText(text: string | null | undefined): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

/** What a button or link is called: its accessible label when it has one, else the words on it. */
export function labelOf(element: Element): string {
  const ariaLabel = tidyText(element.getAttribute('aria-label'));
  return ariaLabel.length > 0 ? ariaLabel : tidyText(element.textContent);
}

const BUTTON_SELECTOR = '[role="button"], button, input[type="submit"], input[type="button"]';

export function buttonsIn(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(BUTTON_SELECTOR));
}

/**
 * The separate pieces of text inside an element, in reading order: one entry per element that directly holds text.
 * "Requested <abbr>3 weeks ago</abbr>" is one piece; a question and its answer in sibling elements are two.
 */
export function textPiecesIn(root: Element): string[] {
  const pieces: string[] = [];
  collectTextPieces(root, pieces);
  return pieces;
}

function collectTextPieces(element: Element, pieces: string[]): void {
  const isHiddenFromReaders = element.getAttribute('aria-hidden') === 'true';
  const isNotContent = ['SCRIPT', 'STYLE', 'SVG', 'svg'].includes(element.tagName);
  if (isHiddenFromReaders || isNotContent) {
    return;
  }

  const holdsTextItself = Array.from(element.childNodes).some(
    node => node.nodeType === Node.TEXT_NODE && tidyText(node.textContent).length > 0
  );
  if (holdsTextItself) {
    // Inline children (an <abbr>, a nested <span>) belong to the same sentence, so the whole element is one piece.
    pieces.push(tidyText(element.textContent));
    return;
  }

  for (const child of Array.from(element.children)) {
    collectTextPieces(child, pieces);
  }
}
