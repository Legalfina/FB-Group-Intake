// A Google Sheet: one row per person, under headings named after the group's columns, always added below the rows
// already there. There are two ways to reach a sheet (see the files in google-sheet/); the owner picks one per sheet.
import type { GoogleSheetSetup } from '../shared/types';
import type { Destination } from './destination';
import { APPS_SCRIPT_SITES, isScriptAddress, saveThroughAppsScript, testAppsScript } from './google-sheet/apps-script';
import { GOOGLE_SIGN_IN_SITES, signInAvailability, whySignInIsMissing } from './google-sheet/google-account';
import { sheetRowOf, spreadsheetIdIn } from './google-sheet/sheet-row';
import { saveSignedIn, testSignedIn } from './google-sheet/signed-in';

export const googleSheet: Destination<GoogleSheetSetup> = {
  kind: 'googleSheet',

  nameOf() {
    return 'Google Sheet';
  },

  whatIsMissing(setup) {
    if (setup.method === 'appsScript') {
      return isScriptAddress(setup.scriptAddress)
        ? null
        : 'Paste the web app address of your script. It starts with https://script.google.com/macros/s/ and ends with /exec.';
    }
    const availability = signInAvailability();
    if (availability !== 'ready') {
      return whySignInIsMissing(availability);
    }
    if (spreadsheetIdIn(setup.sheetAddress) == null) {
      return 'Sign in with Google and make a new sheet.';
    }
    return null;
  },

  sitesNeeded(setup) {
    switch (setup.method) {
      case 'appsScript':
        return APPS_SCRIPT_SITES;
      case 'signIn':
        return GOOGLE_SIGN_IN_SITES;
    }
  },

  save(setup, person) {
    const row = sheetRowOf(person);
    switch (setup.method) {
      case 'appsScript':
        return saveThroughAppsScript(setup, row);
      case 'signIn':
        return saveSignedIn(setup, row);
    }
  },

  test(setup) {
    switch (setup.method) {
      case 'appsScript':
        return testAppsScript(setup);
      case 'signIn':
        return testSignedIn(setup);
    }
  }
};
