// The history as a CSV file a spreadsheet opens.
import type { HistoryEntry } from '../shared/types';

/**
 * One CSV field. Quoted when it holds a comma, quote or line break; and a value that starts like a formula
 * (= + - @) gets a leading apostrophe, because these values were typed by strangers and a spreadsheet would
 * otherwise run them.
 */
export function csvField(value: string): string {
  const startsLikeAFormula = /^[=+\-@\t\r]/.test(value);
  const safeValue = startsLikeAFormula ? `'${value}` : value;
  const needsQuotes = /[",\r\n]/.test(safeValue);
  return needsQuotes ? `"${safeValue.replace(/"/g, '""')}"` : safeValue;
}

/** Every entry as a row: the bookkeeping columns first, then every column name any entry has, in first-seen order. */
export function historyAsCsv(entries: HistoryEntry[]): string {
  const columnNames: string[] = [];
  for (const entry of entries) {
    for (const value of entry.row) {
      if (!columnNames.includes(value.name)) {
        columnNames.push(value.name);
      }
    }
  }

  const headings = ['Saved at', 'Group', 'Saved everywhere', 'Approved', ...columnNames];
  const rows = entries.map(entry => {
    const valueByName = new Map(entry.row.map(value => [value.name, value.value]));
    return [
      entry.savedAt,
      entry.groupName,
      entry.wasSaved ? 'yes' : 'no',
      entry.wasApproved ? 'yes' : 'no',
      ...columnNames.map(name => valueByName.get(name) ?? '')
    ];
  });

  // The leading mark (BOM) tells Excel the file is UTF-8, so accented names open correctly.
  const byteOrderMark = '﻿';
  return byteOrderMark + [headings, ...rows].map(row => row.map(csvField).join(',')).join('\r\n') + '\r\n';
}
