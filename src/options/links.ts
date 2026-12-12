// Every outside address the options page links to, in one place.

export const TOOL_PAGE_ADDRESS = 'https://www.legalfina.com/en/tools/facebook-group-intake';

/** The tool page's "Suggest an integration" form. */
export const SUGGEST_INTEGRATION_ADDRESS = `${TOOL_PAGE_ADDRESS}#suggest`;

export const SOURCE_CODE_ADDRESS = 'https://github.com/Legalfina/FB-Group-Intake';
export const REPORT_PROBLEM_ADDRESS = `${SOURCE_CODE_ADDRESS}/issues/new/choose`;
export const PRIVACY_ADDRESS = `${SOURCE_CODE_ADDRESS}/blob/main/PRIVACY.md`;
export const SHEETS_GUIDE_ADDRESS = `${SOURCE_CODE_ADDRESS}/blob/main/docs/google-sheets.md`;
export const ADD_DESTINATION_GUIDE_ADDRESS = `${SOURCE_CODE_ADDRESS}/blob/main/docs/adding-a-destination.md`;

/** Where a Legalfina list's connection key is made. */
export const LEGALFINA_LISTS_GUIDE_ADDRESS = `${TOOL_PAGE_ADDRESS}#legalfina-list`;

export function memberRequestsAddress(groupKey: string): string {
  return `https://www.facebook.com/groups/${encodeURIComponent(groupKey)}/member-requests`;
}
