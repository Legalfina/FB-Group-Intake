// Our Save & approve button sits beside Facebook's Approve and Decline, so it borrows their look: the same font,
// text color, height and corners, read from Facebook's own Approve button as the page draws it right now. Only the
// background is ours. Whatever can't be read (a test page has no layout) falls back to Facebook-like defaults in
// styles.ts.

/** Facebook's button look, as CSS values. An empty string means it couldn't be read. */
export interface PageButtonLook {
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
  textColor: string;
  height: string;
  cornerRadius: string;
}

/** The custom property each value is handed to our button under (styles.ts reads them, with fallbacks). */
const PROPERTY_NAMES: Record<keyof PageButtonLook, string> = {
  fontFamily: '--page-button-font-family',
  fontSize: '--page-button-font-size',
  fontWeight: '--page-button-font-weight',
  lineHeight: '--page-button-line-height',
  textColor: '--page-button-text',
  height: '--page-button-height',
  cornerRadius: '--page-button-radius'
};

/** Reads how Facebook draws a button: its words' font and color, and the painted box's height and corners. */
export function readButtonLook(button: HTMLElement): PageButtonLook {
  const wordsStyle = getComputedStyle(elementHoldingTheWords(button));
  const paintedBox = boxWithABackground(button);
  const paintedHeight = paintedBox.getBoundingClientRect().height;

  return {
    fontFamily: wordsStyle.fontFamily,
    fontSize: wordsStyle.fontSize,
    fontWeight: wordsStyle.fontWeight,
    lineHeight: wordsStyle.lineHeight,
    textColor: wordsStyle.color,
    height: paintedHeight > 0 ? `${Math.round(paintedHeight)}px` : '',
    cornerRadius: roundedCornerOf([paintedBox, button])
  };
}

/** Hands the look to one of our shadow hosts. Custom properties pass into a shadow root; nothing else does. */
export function applyButtonLook(host: HTMLElement, look: PageButtonLook): void {
  for (const [key, propertyName] of Object.entries(PROPERTY_NAMES) as [keyof PageButtonLook, string][]) {
    const value = look[key].trim();
    if (value.length === 0) {
      host.style.removeProperty(propertyName);
    } else if (host.style.getPropertyValue(propertyName) !== value) {
      host.style.setProperty(propertyName, value);
    }
  }
}

/** The innermost element that holds the button's visible words ("Approve"), where Facebook sets the font. */
function elementHoldingTheWords(button: HTMLElement): Element {
  const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const hasWords = (node.textContent ?? '').trim().length > 0;
    if (hasWords && node.parentElement) {
      return node.parentElement;
    }
  }
  return button;
}

/** The box that paints the button's color: the button itself, or the first box inside it with a background. */
function boxWithABackground(button: HTMLElement): HTMLElement {
  const candidates = [button, ...Array.from(button.querySelectorAll<HTMLElement>('*'))];
  return candidates.find(hasABackground) ?? button;
}

function hasABackground(element: Element): boolean {
  const color = getComputedStyle(element).backgroundColor.replace(/\s+/g, '');
  const isSeeThrough = color === '' || color === 'transparent' || color === 'rgba(0,0,0,0)';
  return !isSeeThrough;
}

function roundedCornerOf(elements: Element[]): string {
  for (const element of elements) {
    const radius = getComputedStyle(element).borderTopLeftRadius;
    const isRounded = radius !== '' && radius !== '0px' && radius !== '0';
    if (isRounded) {
      return radius;
    }
  }
  return '';
}
