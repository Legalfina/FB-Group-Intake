// A Google Sheet: one row per person, under headings named after the group's columns. There are three ways to
// reach a sheet (see the files in google-sheet/); the owner picks one per sheet.
import type { GoogleSheetSetup } from '../shared/types';
import type { Destination } from './destination';
import { APPS_SCRIPT_SITES, isScriptAddress, saveThroughAppsScript, testAppsScript } from './google-sheet/apps-script';
import { googleSignInSites } from './google-sheet/google-account';
import { saveThroughShareLink, shareLinkSites, testShareLink } from './google-sheet/share-link';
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
    if (spreadsheetIdIn(setup.sheetAddress) == null) {
      return setup.method === 'signIn' ? 'Sign in with Google and make a new sheet.' : 'Paste the link of your Google Sheet.';
    }
    return null;
  },

  sitesNeeded(setup, settings) {
    switch (setup.method) {
      case 'appsScript':
        return APPS_SCRIPT_SITES;
      case 'shareLink':
        return shareLinkSites(settings);
      case 'signIn':
        return googleSignInSites(settings);
    }
  },

  save(setup, person, settings) {
    const row = sheetRowOf(person);
    switch (setup.method) {
      case 'appsScript':
        return saveThroughAppsScript(setup, row);
      case 'shareLink':
        return saveThroughShareLink(setup, row, settings);
      case 'signIn':
        return saveSignedIn(setup, row, settings);
    }
  },

  test(setup, settings) {
    switch (setup.method) {
      case 'appsScript':
        return testAppsScript(setup);
      case 'shareLink':
        return testShareLink(setup, settings);
      case 'signIn':
        return testSignedIn(setup, settings);
    }
  }
};
