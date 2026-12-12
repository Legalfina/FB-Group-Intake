// People type their email address into a free text box, so it arrives with capitals, spaces around it, a sentence
// wrapped around it or a period after it. This pulls the address out and writes it one way.

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/i;

/** The first email address in the text, lower-cased, or '' when there is none. */
export function findEmail(text: string): string {
  const match = EMAIL_PATTERN.exec(text);
  if (!match) {
    return '';
  }
  // A period right before the @ or doubled periods are typos no mailbox has; such an address is not offered.
  const address = match[0].toLowerCase();
  const hasBrokenDots = address.includes('..') || address.includes('.@') || address.startsWith('.');
  return hasBrokenDots ? '' : address;
}

/** Whether the whole text is one well-formed email address. */
export function isEmail(text: string): boolean {
  const trimmed = text.trim();
  return trimmed.length > 0 && findEmail(trimmed) === trimmed.toLowerCase();
}
