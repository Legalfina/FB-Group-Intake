// The parts of writing a row to a sheet that need no network: reading a sheet's address, lining a person's values
// up under the sheet's headings, and spotting a duplicate. Used by every way of reaching a sheet.
import type { PersonToSave } from '../destination';

/** What a sheet needs to take one person: the headings, their values in the same order, and the duplicate check. */
export interface SheetRow {
  headers: string[];
  values: string[];
  /** The heading whose column must not hold this person's value already, or null for no check. */
  duplicateCheckHeader: string | null;
}

export function sheetRowOf(person: PersonToSave): SheetRow {
  return {
    headers: person.row.map(value => value.name),
    values: person.row.map(value => value.value),
    duplicateCheckHeader: person.duplicateCheckColumnName
  };
}

/** The spreadsheet's id from its address: docs.google.com/spreadsheets/d/<id>/edit. Null when it is no sheet address. */
export function spreadsheetIdIn(sheetAddress: string): string | null {
  const match = /\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/.exec(sheetAddress);
  return match?.[1] ?? null;
}

/** Headings are compared without caring about capitals or the spaces around them. */
export function sameHeading(one: string, other: string): boolean {
  return one.trim().toLowerCase() === other.trim().toLowerCase();
}

/**
 * The headings to add to the sheet's first row for this person: ours that the sheet lacks, in our order. They go
 * AFTER the sheet's last heading; the headings already there are never rewritten, moved or reformatted.
 */
export function headingsToAdd(existingHeadings: string[], ourHeadings: string[]): string[] {
  const toAdd: string[] = [];
  for (const heading of ourHeadings) {
    const isAlreadyThere = [...existingHeadings, ...toAdd].some(existing => sameHeading(existing, heading));
    if (!isAlreadyThere && heading.trim().length > 0) {
      toAdd.push(heading);
    }
  }
  return toAdd;
}

/** The person's values placed under the sheet's headings: '' under a heading we have nothing for. */
export function valuesUnderHeadings(sheetHeadings: string[], row: SheetRow): string[] {
  return sheetHeadings.map(sheetHeading => {
    const position = row.headers.findIndex(ourHeading => sameHeading(ourHeading, sheetHeading));
    return position >= 0 ? row.values[position] ?? '' : '';
  });
}

/** A column's letters in a sheet: 0 → A, 25 → Z, 26 → AA. */
export function columnLetters(columnIndex: number): string {
  let letters = '';
  let remaining = columnIndex + 1;
  while (remaining > 0) {
    const letterIndex = (remaining - 1) % 26;
    letters = String.fromCharCode(65 + letterIndex) + letters;
    remaining = Math.floor((remaining - 1) / 26);
  }
  return letters;
}

/** A tab's name as a range needs it: wrapped in single quotes, its own quotes doubled ('Bob''s tab'). */
export function quotedTabName(tabName: string): string {
  return `'${tabName.replace(/'/g, "''")}'`;
}

/** Whether a column's cells already hold the value (ignoring capitals and surrounding spaces). */
export function columnHolds(columnCells: string[], value: string): boolean {
  const wanted = value.trim().toLowerCase();
  if (wanted.length === 0) {
    return false;
  }
  return columnCells.some(cell => cell.trim().toLowerCase() === wanted);
}

/** The value this person has under the duplicate check's heading, or '' when there is no check. */
export function duplicateCheckValueOf(row: SheetRow): string {
  if (row.duplicateCheckHeader == null) {
    return '';
  }
  const heading = row.duplicateCheckHeader;
  const position = row.headers.findIndex(ourHeading => sameHeading(ourHeading, heading));
  return position >= 0 ? row.values[position] ?? '' : '';
}
