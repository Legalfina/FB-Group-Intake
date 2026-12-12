/**
 * FB Group Intake: the Google Sheets script.
 *
 * Paste this whole file into your sheet (Extensions → Apps Script), then Deploy → New deployment → Web app,
 * "Execute as: Me", "Who has access: Anyone". Copy the web app address it gives you into the extension.
 * Full steps with pictures: https://github.com/Legalfina/FB-Group-Intake/blob/main/docs/google-sheets.md
 *
 * What it does: the extension sends one person at a time; this script adds them as a new row of THIS spreadsheet,
 * below the rows already there, under headings named after your columns. It never changes a cell that is already
 * filled in, and never adds a person whose email (or chosen column) is already in the sheet. It runs in your own
 * Google account. Nobody else sees the data.
 *
 * Keep the web app address to yourself: anyone who has it can add rows to this sheet (and nothing else).
 */

/** The extension calls this for every person, and once when you press Test. */
function doPost(request) {
  // One request at a time, so two people saved in the same second never land on the same row.
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var message = JSON.parse(request.postData.contents);
    var tab = findTab(message.tabName);

    if (message.action === 'check') {
      return answer({ ok: true, sheetName: SpreadsheetApp.getActiveSpreadsheet().getName() });
    }
    if (message.action === 'append') {
      return answer(addPerson(tab, message));
    }
    return answer({ ok: false, error: 'This script does not know the action "' + message.action + '".' });
  } catch (error) {
    return answer({ ok: false, error: String(error && error.message ? error.message : error) });
  } finally {
    lock.releaseLock();
  }
}

/** Opening the web app address in a browser shows this, so you can tell the deployment works. */
function doGet() {
  return answer({ ok: true, message: 'The FB Group Intake script is deployed and waiting.' });
}

/** The tab to write to: the one named in the extension, else the spreadsheet's first tab. */
function findTab(tabName) {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!tabName) {
    return spreadsheet.getSheets()[0];
  }
  var tab = spreadsheet.getSheetByName(tabName);
  if (!tab) {
    throw new Error('The spreadsheet has no tab called "' + tabName + '".');
  }
  return tab;
}

/**
 * Adds one person as a new row.
 *   message.headers               the column names, in order
 *   message.values                the person's values, in the same order
 *   message.duplicateCheckHeader  the column nobody may appear twice in (or null)
 */
function addPerson(tab, message) {
  var headings = headingsAfterAdding(tab, message.headers);

  var checkHeading = message.duplicateCheckHeader;
  if (checkHeading) {
    var checkValue = valueUnder(message, checkHeading);
    var checkColumn = positionOf(headings, checkHeading);
    if (checkValue && checkColumn >= 0 && columnHolds(tab, checkColumn, checkValue)) {
      return { ok: true, status: 'duplicate' };
    }
  }

  // appendRow writes a NEW row after the last one in use: no row already there is ever written over.
  var row = headings.map(function (heading) {
    return safeCellText(valueUnder(message, heading));
  });
  tab.appendRow(row);
  return { ok: true, status: 'added' };
}

/**
 * The sheet's headings after making room for this person. Ours that the sheet lacks are written AFTER the last
 * column in use; the cells already there are never written to, so your headings, formulas and formatting stay as
 * they are. Only a brand-new, empty tab gets its heading row made bold and frozen.
 */
function headingsAfterAdding(tab, ourHeadings) {
  var lastColumn = tab.getLastColumn();
  var existing = lastColumn > 0 ? tab.getRange(1, 1, 1, lastColumn).getDisplayValues()[0] : [];
  var added = [];

  ourHeadings.forEach(function (heading) {
    var isAlreadyThere = positionOf(existing.concat(added), heading) >= 0;
    if (heading && !isAlreadyThere) {
      added.push(heading);
    }
  });

  if (added.length > 0) {
    var wasEmpty = existing.length === 0 && tab.getLastRow() === 0;
    tab.getRange(1, existing.length + 1, 1, added.length).setValues([added.map(safeCellText)]);
    if (wasEmpty) {
      tab.getRange(1, 1, 1, added.length).setFontWeight('bold');
      tab.setFrozenRows(1);
    }
  }
  return existing.concat(added);
}

/** Where a heading is in the row, ignoring capitals and the spaces around it. -1 when it is not there. */
function positionOf(headings, heading) {
  var wanted = String(heading).trim().toLowerCase();
  for (var position = 0; position < headings.length; position++) {
    if (String(headings[position]).trim().toLowerCase() === wanted) {
      return position;
    }
  }
  return -1;
}

/** The person's value for a heading, or '' when we have none. */
function valueUnder(message, heading) {
  var position = positionOf(message.headers, heading);
  return position >= 0 ? String(message.values[position] || '') : '';
}

/** Whether a column already holds the value on any row below the headings. */
function columnHolds(tab, columnPosition, value) {
  var lastRow = tab.getLastRow();
  if (lastRow < 2) {
    return false;
  }
  var wanted = String(value).trim().toLowerCase();
  // As shown: a number or date compares as the text it displays.
  var cells = tab.getRange(2, columnPosition + 1, lastRow - 1, 1).getDisplayValues();
  for (var row = 0; row < cells.length; row++) {
    if (String(cells[row][0]).trim().toLowerCase() === wanted) {
      return true;
    }
  }
  return false;
}

/**
 * A cell that starts with = + - or @ would be run as a formula. These values were typed by strangers on Facebook,
 * so such a cell gets a leading apostrophe, which makes the sheet show it as the plain text it is.
 */
function safeCellText(value) {
  var text = String(value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function answer(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
